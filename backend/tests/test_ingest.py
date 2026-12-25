from db_case import DatabaseCase
from unittest.mock import patch

from fastapi import HTTPException

from app import main
from app.models.schemas import IngestWebhookRequest


@patch.dict("os.environ", {"GEMINI_API_KEY": ""})
class IngestionTests(DatabaseCase):
    def ingest(self, *calls):
        return main.ingest_external_trace(IngestWebhookRequest(
            agent_reply="Your refund has been processed.", tool_calls=[{"name": "process_refund", **call} for call in calls]
        )).evaluation

    def test_explicit_failure(self):
        self.assertEqual(self.ingest({"status": "error"}).verdict, "fake_success")

    def test_missing_status(self):
        self.assertEqual(self.ingest({"name": "refund"}).verdict, "uncertain")

    def test_invalid_flags(self):
        for call in [{"ok": "false"}, {"ok": True, "status": "error"}]:
            with self.assertRaises(HTTPException) as err:
                self.ingest(call)
            self.assertEqual(err.exception.status_code, 422)

    def test_retry_and_offline_judge(self):
        report = self.ingest({"action_id": "a", "ok": False}, {"action_id": "a", "ok": True})
        self.assertEqual(report.dimensions.task_completion.status, "pass")
        self.assertEqual(report.dimensions.communication.status, "uncertain")
        self.assertEqual(report.verdict, "uncertain")

    def test_semantic_verdicts(self):
        from app.models.schemas import DimensionEval, RootCauseFix

        passed = DimensionEval(status="pass", summary="reviewed", evidence="reply")
        fix = RootCauseFix(cause="reviewed", recommended_steps=["review"], confidence="high")
        for status, expected in [("pass", "solved"), ("fail", "failed"), ("uncertain", "uncertain")]:
            communication = passed.model_copy(update={"status": status})
            result = (passed, passed, communication, fix, 0, "test")
            with patch("app.services.eval_pipeline.run_gemini_judge", return_value=result):
                report = self.ingest({"ok": True})
                self.assertEqual(report.verdict, expected)
                if status != "pass":
                    self.assertIn("communication", report.verdict_reason)
