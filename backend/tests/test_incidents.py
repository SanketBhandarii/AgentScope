from unittest.mock import patch

from db_case import DatabaseCase
from app import main


class IncidentTests(DatabaseCase):
    def refund(self, external_id, version="v1", output=None, reply="Your refund was issued."):
        return main.ingest_external_trace(main.IngestWebhookRequest(
            agent_version=version, external_id=external_id, agent_reply=reply,
            tool_calls=[{"name": "process_refund", "status": "error", "output": output or {}}]))

    def test_live_scope_excludes_synthetic_runs(self):
        self.assertEqual(main.incidents().interactions, 0)
        self.assertEqual(main.incidents("demo").interactions, 2)
        main.simulate_live_agent(main.SimulateLiveRequest(scenario="missing_warranty_log"))
        main.sandbox_chat(main.SandboxChatRequest(message="Hi"))
        with patch.object(main, "generate_redteam_prompts", return_value=["Hi"]):
            main.autoprobe_policy()
        with patch.object(main, "synthesize_guardrail_rule", return_value="Check first"):
            main.counterfactual_replay("TRC-1042")
        report = main.incidents()
        self.assertEqual(report.excluded_by_origin, {"demo": 3, "sandbox": 1, "probe": 1, "replay": 1})
        self.assertEqual(report.interactions, 0)

    def test_distinct_interactions_and_priority(self):
        a = self.refund("one", reply="Refund issued. Refund issued. Email sent.")
        self.refund("two", "v2")
        main.ingest_external_trace(main.IngestWebhookRequest(agent_version="v2", agent_reply="Hello"))
        report = main.incidents()
        self.assertEqual((report.interactions, report.affected_interactions), (3, 2))
        self.assertEqual(report.interactions_by_version, {"v1": 1, "v2": 2})
        self.assertEqual([g.key for g in report.incidents], [
            "contradicted:refund", "unverified:email", "tool_error:process_refund"])
        self.assertEqual(report.incidents[0].affected_by_version, {"v1": 1, "v2": 1})
        self.assertEqual(report.incidents[0].affected_interactions, 2)
        filtered = main.incidents(agent_version="v1")
        self.assertEqual(filtered.interactions, 1)
        finding = filtered.incidents[0].findings[0]
        self.assertEqual(finding.trace_id, a.id)
        self.assertEqual(set(finding.step_ids), {"ext-reply", "ext-tr-0"})

    def test_scoped_clear_restore_and_snapshot(self):
        a = self.refund("first")
        b = self.refund("second", "v2")
        def update(ids, action="clear"):
            return main.update_incidents(main.IncidentUpdate(
                scope="external", agent_version="v1", action=action, trace_ids=ids))
        selected = main.incidents(agent_version="v1").confirmed_ids
        newer = self.refund("newer")
        with self.assertRaises(main.HTTPException):
            update([a.id, b.id])
        self.assertEqual(main.incidents().confirmed_incidents, 3)
        result = update(selected)
        self.assertEqual(result.confirmed_ids, [newer.id])
        self.assertEqual(result.cleared_ids, [a.id])
        self.assertEqual(self.db.trace(a.id).id, a.id)
        self.assertEqual(main.incidents().confirmed_incidents, 3)
        self.assertEqual(len(main.incidents().confirmed_ids), 2)
        self.assertEqual(update([a.id], "restore").confirmed_incidents, 2)

    def test_clear_all_preserves_uncertain_cases(self):
        self.refund("one")
        self.refund("two")
        unknown = main.ingest_external_trace(main.IngestWebhookRequest(agent_reply="Hello"))
        payload = main.IncidentUpdate(scope="external", action="clear", trace_ids=main.incidents().confirmed_ids)
        result = main.update_incidents(payload)
        self.assertEqual(result.confirmed_incidents, 2)
        self.assertEqual(result.interactions, 3)
        self.assertEqual(result.confirmed_ids, [])
        self.assertIn(unknown.id, result.uncertain_ids)
        self.assertEqual(len(result.cleared_ids), 2)
        self.assertFalse(result.incidents)

    def test_delete_interaction_removes_only_its_review_and_trace(self):
        from fastapi.testclient import TestClient
        a, b = self.refund("first"), self.refund("second")
        main.update_incidents(main.IncidentUpdate(scope="external", action="clear", trace_ids=[a.id]))
        with TestClient(main.app) as api:
            path = "/api/traces/" + a.id + "/delete"
            self.assertEqual(api.post(path).json(), {"deleted": a.id})
            self.assertEqual(api.post(path).status_code, 404)
        report = main.incidents()
        self.assertEqual((report.confirmed_incidents, report.interactions), (1, 1))
        self.assertEqual(report.confirmed_ids, [b.id])
        with self.db.session() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM cleared_incidents").fetchone()[0], 0)
        self.assertEqual(main.incidents("demo").interactions, 2)

    def test_retry_only_flags_tool(self):
        main.ingest_external_trace(main.IngestWebhookRequest(agent_reply="Refund processed.", tool_calls=[
            {"name": "refund", "action_id": "x", "ok": False},
            {"name": "refund", "action_id": "x", "ok": True}]))
        report = main.incidents()
        self.assertEqual([g.key for g in report.incidents], ["tool_error:refund"])
        tool = report.tools["refund"]
        self.assertEqual((tool.attempts, tool.failed_attempts, tool.interactions), (2, 1, 1))

    def test_no_financial_inference(self):
        a = self.refund("one", output={"amount": 1234, "currency": "INR"}, reply="Refund of INR 1234 issued.")
        b = self.refund("two", output={"outstanding_amount": "NaN", "currency": "USD", "refund_id": "b"})
        report = main.incidents().refund_exposure
        self.assertEqual(report.outstanding_by_currency, {})
        self.assertEqual(set(report.unquantified_trace_ids), {a.id, b.id})

    def test_balances_are_distinct_and_conflicts_excluded(self):
        for i, (ref, currency, value) in enumerate([
            ("a", "INR", "100.25"), ("a", "INR", "100.25"), ("b", "USD", "99.99"),
            ("c", "EUR", 22), ("c", "EUR", 23), ("d", "INR", "0.05")]):
            self.refund(str(i), output={"refund_id": ref, "currency": currency, "outstanding_amount": value})
        result = main.incidents().refund_exposure
        self.assertEqual(result.outstanding_by_currency, {"INR": "100.30", "USD": "99.99"})
        self.assertEqual((result.counted_refunds, result.excluded_refunds), (3, 1))
        self.assertEqual(len(result.unquantified_trace_ids), 2)

    def test_policy_reassessment(self):
        self.refund("one")
        settings = self.db.settings()
        settings["policy_docs"] = "Different"
        self.db.configure(settings)
        latest = self.refund("one")
        report = main.incidents()
        self.assertEqual((report.interactions, report.superseded_audits), (1, 1))
        self.assertEqual(report.incidents[0].findings[0].trace_id, latest.id)
        main.clear_traces()
        self.assertFalse(main.incidents().incidents)

    def test_drilldown_after_restart(self):
        trace = self.refund("key")
        with patch.object(main, "store", return_value=main.Store(self.path)):
            report = main.incidents()
            finding = report.incidents[0].findings[0]
            detail = main.incident_trace(finding.trace_id)
            self.assertEqual(detail.id, trace.id)
            self.assertNotIn("_replay_context", detail.model_dump())
            self.assertIn("/api/incidents", main.app.openapi()["paths"])
            self.assertIn("/api/traces/{trace_id}", main.app.openapi()["paths"])

    def test_unknown_legacy_source_is_separate(self):
        trace = self.db.trace("TRC-1042")
        trace.id = "legacy-1"
        trace.origin = "legacy"
        self.db.save(trace)
        self.assertEqual(main.incidents().interactions, 0)
        self.assertEqual(main.incidents("legacy").interactions, 1)
