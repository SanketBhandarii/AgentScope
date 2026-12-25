from copy import deepcopy
from unittest.mock import patch

from fastapi import HTTPException

from app import main
from app.services import store_tools
from db_case import DatabaseCase


class RunnerTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.enterContext(patch.dict("os.environ", {"GEMINI_API_KEY": "mock"}))
        self.sources = []
        for i in range(5):
            trace = self.db.trace("TRC-1042")
            trace.id = f"snapshot-{i}"
            trace.origin = "sandbox"
            trace._replay_context = dict(orders=deepcopy(store_tools.ORDERS_DB), history=[], workspace=self.db.settings())
            self.db.save(trace)
            self.sources.append(trace.id)
        self.payload = main.RunRequest(trace_ids=self.sources, proposed_rule="Check status first.")
        self.report = self.db.trace("TRC-1042").evaluation
        self.report.verdict = "solved"
        for _, dim in self.report.dimensions:
            dim.status = "pass"
        self.enterContext(patch("app.services.runner.run_evaluation_pipeline", return_value=self.report))

    def execute(self, **kwargs):
        order = store_tools.tool_lookup_order("8841")["order"]
        self.assertNotEqual(order["status"], "REFUNDED")
        store_tools.tool_process_refund("8841")
        self.assertEqual(kwargs["learned_guardrails"],
                         [] if kwargs["agent_version"] == "v1.0" else [self.payload.proposed_rule])
        return "test", self.db.trace("TRC-1042").steps, None

    def test_paired_runs_and_explicit_approval(self):
        live = deepcopy(store_tools.ORDERS_DB)
        with patch("app.services.runner.run_live_chatbot_turn", side_effect=self.execute) as agent:
            report = main.run_regressions(self.payload)
        self.assertEqual(agent.call_count, 10)
        self.assertEqual(live, store_tools.ORDERS_DB)
        self.assertEqual(report.decision, "SHIP")
        self.assertEqual(self.db.settings()["learned_guardrails"], [])
        self.assertEqual(main.release_decision(report.rules), report)
        self.assertEqual(len([t for t in self.db.history()[1] if t.last_suite == report.rules.suite_id]), 5)
        approval = main.Approval(suite_id=report.rules.suite_id, proposed_rule="Different")
        with self.assertRaises(HTTPException):
            main.activate_guardrail(approval)
        approval.proposed_rule = self.payload.proposed_rule
        main.activate_guardrail(approval)
        self.assertEqual(self.db.settings()["learned_guardrails"], [self.payload.proposed_rule])

    def test_aborted_run_writes_nothing(self):
        counts = self.db.counts()
        with patch("app.services.runner.run_live_chatbot_turn", side_effect=[
                ("ok", self.db.trace("TRC-1042").steps, None), RuntimeError("offline")]):
            with self.assertRaises(HTTPException) as err:
                main.run_regressions(self.payload)
        self.assertEqual(err.exception.status_code, 502)
        self.assertEqual(counts, self.db.counts())

    def test_reject_simulated_cases(self):
        with self.assertRaises(HTTPException):
            main.run_regressions(main.RunRequest(trace_ids=["TRC-1042"]))

    def test_small_suite_cannot_approve(self):
        self.payload.trace_ids = self.sources[:1]
        with patch("app.services.runner.run_live_chatbot_turn", side_effect=self.execute):
            result = main.run_regressions(self.payload)
        with self.assertRaises(HTTPException):
            main.activate_guardrail(main.Approval(suite_id=result.rules.suite_id, proposed_rule=self.payload.proposed_rule))

    def test_job_polling(self):
        tasks = main.BackgroundTasks()
        job = main.start_job(self.payload, tasks)["job_id"]
        self.assertEqual(main.job_result(job)["status"], "running")
        with self.assertRaises(HTTPException):
            main.start_job(self.payload, tasks)
        with patch("app.services.runner.run_live_chatbot_turn", side_effect=self.execute):
            task = tasks.tasks[0]
            task.func(*task.args)
        self.assertEqual(main.job_result(job)["report"].decision, "SHIP")
