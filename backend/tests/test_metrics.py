from db_case import DatabaseCase
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException
from app import main
from app.models.schemas import AgentMetrics, IngestWebhookRequest
from app.services.policy_scope import ScopeDecision
from app.services.sandbox_agent import run_live_chatbot_turn


@patch.dict("os.environ", {"GEMINI_API_KEY": ""})
class MetricsTests(DatabaseCase):
    def test_no_invented_measurements(self):
        trace = main.ingest_external_trace(IngestWebhookRequest(agent_reply="Hello"))
        metrics = trace.evaluation.metrics
        self.assertIsNone(trace.steps[0].duration_ms)
        self.assertIsNone(metrics.latency_ms)
        self.assertIsNone(metrics.cost_usd)
        self.assertIsNone(metrics.tokens_used)

    def test_agent_and_judge_are_independent(self):
        payload = IngestWebhookRequest(agent_reply="Hello", tool_calls=[{"duration_ms": 5}],
                                       agent_metrics=AgentMetrics(latency_ms=12, tokens_used=43, cost_usd=0.001))
        with patch("app.services.eval_pipeline.time.perf_counter", side_effect=[1, 1.5]):
            metrics = main.ingest_external_trace(payload).evaluation.metrics
        self.assertEqual(metrics.latency_ms, 12)
        self.assertEqual(metrics.evaluation_latency_ms, 500)
        self.assertEqual(metrics.cost_usd, 0.001)
        self.assertEqual(metrics.tokens_used, 43)
        self.assertIsNone(metrics.evaluation_cost_usd)

    def test_bad_duration(self):
        with self.assertRaises(HTTPException) as error:
            main.ingest_external_trace(IngestWebhookRequest(tool_calls=[{"duration_ms": -1}]))
        self.assertEqual(error.exception.status_code, 422)

    @patch.dict("os.environ", {"GEMINI_API_KEY": "test"})
    @patch("app.services.sandbox_agent.genai.Client")
    def test_live_usage(self, client):
        client.return_value.models.generate_content.return_value = SimpleNamespace(
            usage_metadata=SimpleNamespace(total_token_count=17), parsed=ScopeDecision(route="policy", passages=[1]))
        metrics = AgentMetrics()
        with patch("app.services.sandbox_agent.time.perf_counter", side_effect=[1, 1.001, 1.006, 1.009]):
            reply, steps, _ = run_live_chatbot_turn("When do you open?", "Store", "We open at noon.", "", metrics=metrics)
        self.assertEqual(reply, "We open at noon.")
        self.assertEqual(steps[-1].duration_ms, 5)
        self.assertEqual(metrics.tokens_used, 17)
        self.assertEqual(metrics.latency_ms, 9)
