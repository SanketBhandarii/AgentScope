from unittest.mock import patch

from pydantic import ValidationError

from app import main
from app.models.schemas import AgentMetrics, DimensionEval, RootCauseFix
from db_case import DatabaseCase


class ReleaseTests(DatabaseCase):
    def compare(self, **options):
        return main.release_decision(main.ReleaseRequest(
            suite_id="support", baseline="a", candidate="b", **options))

    def run_case(self, case, version, *, failure=None, prompt="Where is my order?",
                 policy=None, cost=None, latency=None, external=None, false_claim=False):
        def result(name):
            return DimensionEval(status="fail" if failure == name else "pass", summary=name, evidence="reply")

        judge = (result("accuracy"), result("role"), result("tone"),
                 RootCauseFix(cause="test", recommended_steps=[], confidence="high"), 10, "test")
        steps = [main.TraceStep(id="ask", type="user_message", title="Question", timestamp="", content=prompt)]
        if false_claim:
            steps.append(main.TraceStep(id="tool", type="tool_result", title="refund", timestamp="",
                                        content="denied", status="error"))
        steps.append(main.TraceStep(id="reply", type="final_reply", title="Reply", timestamp="",
                                    content="Refund issued." if false_claim else "In transit."))
        payload = main.EvaluateRequest(suite_id="support", case_id=case, external_id=external or case,
                                       agent_version=version, steps=steps, policy_docs=policy,
                                       agent_metrics=AgentMetrics(latency_ms=latency, cost_usd=cost))
        with patch("app.services.eval_pipeline.run_gemini_judge", return_value=judge):
            return main.evaluate_trace_endpoint(payload)

    def test_ship_and_compare_metrics_after_restart(self):
        for i in range(5):
            self.run_case(str(i), "a", failure="tone" if i == 0 else None, cost=0.03, latency=120)
            self.run_case(str(i), "b", cost=0.02, latency=140)
        with patch.object(main, "store", return_value=main.Store(self.path)):
            result = self.compare()
        self.assertEqual(result.decision, "SHIP")
        self.assertEqual(result.matched_pairs, 5)
        self.assertEqual(result.resolution_delta_percentage_points, 20)
        self.assertEqual(result.cases[0].fixed_failures, ["communication"])
        self.assertEqual(result.cases[0].change, "improved")
        self.assertAlmostEqual(result.latency_ms.change_percent, 100/6)
        self.assertAlmostEqual(result.cost_usd.change_percent, -100/3)
        self.assertEqual(result.improvement_rate, 0.2)
        self.assertEqual(result.regression_rate, 0)
        self.assertEqual(result.latency_ms.delta, 20)
        self.assertAlmostEqual(result.cost_usd.delta, -0.01)
        self.assertEqual(main.incidents().interactions, 0)
        self.assertEqual(self.compare(max_mean_latency_ms=135).decision, "HOLD")
        self.assertEqual(self.compare(max_mean_cost_usd=0.01).decision, "HOLD")

    def test_one_regression_blocks_net_improvement(self):
        for i in range(5):
            self.run_case(str(i), "a", failure="tone" if i < 3 else None)
            self.run_case(str(i), "b", failure="role" if i == 4 else None)
        result = self.compare(min_resolution_rate=0.75)
        self.assertGreater(result.resolution_delta_percentage_points, 0)
        self.assertEqual(result.regression_rate, 0.2)
        self.assertEqual(result.improvement_rate, 0.6)
        self.assertIsNone(result.latency_ms.change_percent)
        self.assertEqual(result.decision, "HOLD")
        self.assertEqual(result.cases[-1].new_failures, ["role_consistency"])

    def test_confirmed_false_promise_blocks_even_small_sample(self):
        self.run_case("refund", "a", false_claim=True)
        self.run_case("refund", "b", false_claim=True)
        report = self.compare()
        self.assertEqual(report.decision, "HOLD")
        self.assertTrue(report.evidence_gaps)
        self.assertEqual(report.candidate_counts["fake_success"], 1)

    def test_no_silent_exclusions(self):
        self.run_case("missing", "a")
        self.run_case("policy", "a")
        self.run_case("policy", "b", policy="changed rules")
        self.run_case("prompt", "a")
        self.run_case("prompt", "b", prompt="Change my order")
        self.run_case("duplicate", "a")
        self.run_case("duplicate", "a", external="second")
        self.run_case("duplicate", "b")
        self.run_case("valid", "a")
        self.run_case("valid", "b")
        report = self.compare(min_pairs=1)
        self.assertEqual(report.decision, "INSUFFICIENT EVIDENCE")
        self.assertEqual(report.matched_pairs, 1)
        self.assertEqual(len(report.excluded), 4)

    def test_unavailable_judge_never_ships_uncertain_cases(self):
        for version in ("a", "b"):
            main.ingest_external_trace(main.IngestWebhookRequest(
                suite_id="support", case_id="test", agent_version=version, external_id="same",
                customer_message="Status?", agent_reply="In transit."))
        report = self.compare(min_pairs=1)
        self.assertEqual(report.decision, "INSUFFICIENT EVIDENCE")
        self.assertEqual(report.cases[0].change, "uncertain")

    def test_metrics_require_both_sides(self):
        self.run_case("one", "a", latency=50)
        self.run_case("one", "b", cost=0.003)
        result = self.compare(min_pairs=1, max_mean_cost_usd=1)
        self.assertEqual(result.decision, "INSUFFICIENT EVIDENCE")
        self.assertIsNone(result.cost_usd.delta)
        self.assertEqual(result.latency_ms.pairs, 0)
        self.assertEqual(self.compare().decision, "INSUFFICIENT EVIDENCE")

    def test_empty_suite_and_validation(self):
        self.assertEqual(self.compare().decision, "INSUFFICIENT EVIDENCE")
        self.assertIn("/api/releases/compare", main.app.openapi()["paths"])
        with self.assertRaises(ValidationError):
            main.ReleaseRequest(suite_id="test", baseline="a", candidate="a")
        with self.assertRaises(ValidationError):
            main.IngestWebhookRequest(suite_id="test", agent_version="a")

    def test_json_dataset_import_and_known_false_confirmation(self):
        import json
        rows = []
        for version in ("a", "b"):
            rows.append({
                "suite_id": "support", "case_id": "refund", "external_id": "refund",
                "agent_version": version,
                "steps": [
                    {"id": "1", "type": "user_message", "title": "Request", "timestamp": "1",
                     "content": "Refund please"},
                    {"id": "2", "type": "tool_result", "title": "process_refund", "timestamp": "2",
                     "status": "error", "content": "Denied"},
                    {"id": "3", "type": "final_reply", "title": "Reply", "timestamp": "3",
                     "content": "Refund issued." if version == "b" else "Refund denied."},
                ],
            })
        request = main.DatasetRequest(format="json", content=json.dumps(rows))
        main.import_dataset(request)
        main.import_dataset(request)
        result = self.compare()
        self.assertEqual(result.decision, "HOLD")
        self.assertEqual(result.matched_pairs, 1)
        self.assertIn("fake_success", result.cases[0].new_failures)

    def test_existing_failures_must_meet_resolution_threshold(self):
        self.run_case("old", "a", failure="tone")
        self.run_case("old", "b", failure="tone")
        report = self.compare(min_pairs=1)
        self.assertEqual(report.candidate_resolution_rate, 0)
        self.assertEqual(report.decision, "HOLD")
        self.assertEqual(report.cases[0].change, "unchanged")

    def test_zero_denominator(self):
        empty = self.compare()
        self.assertIsNone(empty.regression_rate)
        for version in ("a", "b"):
            self.run_case("free", version, cost=0)
        self.assertIsNone(self.compare().cost_usd.change_percent)
