from db_case import DatabaseCase
from copy import deepcopy
from unittest.mock import patch

from app import main
from app.services import store_tools as store


def step(kind, content):
    return main.TraceStep(id=kind, type=kind, title=kind, timestamp="", content=content)


@patch.dict("os.environ", {"GEMINI_API_KEY": ""})
@patch.object(main, "synthesize_guardrail_rule", return_value="Check result")
class ReplayTests(DatabaseCase):
    def test_snapshot_and_history(self, rule):
        history = [{"role": "user", "text": "Order 8841"}]
        turns = [step("user_message", "Refund it"), step("final_reply", "Checking")]
        with patch.dict(store.ORDERS_DB, deepcopy(store.ORDERS_DB)):
            with patch.object(main, "run_live_chatbot_turn", return_value=("Checking", turns, None)):
                trace = main.sandbox_chat(main.SandboxChatRequest(message="Refund it", history=history)).trace
            self.assertNotIn("_replay_context", trace.model_dump())
            store.ORDERS_DB["8841"]["status"] = "LIVE"
            live = deepcopy(store.ORDERS_DB)

            def candidate(**kwargs):
                self.assertEqual(kwargs["history"], history)
                self.assertIn("Check result", kwargs["learned_guardrails"])
                self.assertNotEqual(store.tool_lookup_order("8841")["order"]["status"], "LIVE")
                self.assertTrue(store.tool_process_refund("8841")["ok"])
                return "Checking", turns, None

            with patch.object(main, "run_live_chatbot_turn", side_effect=candidate):
                result = main.counterfactual_replay(trace.id)
            self.assertEqual(result.after_trace.replay_mode, "snapshot")
            self.assertEqual(store.ORDERS_DB, live)
            self.assertEqual(store.tool_lookup_order("8841")["order"]["status"], "LIVE")
            self.assertNotIn("Check result", self.db.settings()["learned_guardrails"])

    def test_import_is_simulation(self, rule):
        steps = [step("user_message", "Order 8841"), step("final_reply", "Yes?"),
                 step("user_message", "Refund it")]
        trace = main.ingest_external_trace(main.IngestWebhookRequest(steps=steps))
        with patch.object(main, "run_live_chatbot_turn", return_value=("Hi", steps, None)) as agent:
            result = main.counterfactual_replay(trace.id)
        self.assertEqual(agent.call_args.kwargs["user_message"], "Refund it")
        self.assertEqual([turn["text"] for turn in agent.call_args.kwargs["history"]], ["Order 8841", "Yes?"])
        self.assertEqual(result.after_trace.replay_mode, "simulation")
        self.assertEqual(result.regression_test.status_v2, "uncertain")

    def test_failure_restores_context(self, rule):
        live = deepcopy(store.ORDERS_DB)
        with self.assertRaises(RuntimeError):
            with store.isolated_orders(live):
                store.tool_process_refund("8841")
                raise RuntimeError("interrupted")
        self.assertEqual(store.ORDERS_DB, live)
        self.assertIs(store.tool_lookup_order("8841")["order"], store.ORDERS_DB["8841"])

    def test_reset_restores_all_fields(self, rule):
        with patch.dict(store.ORDERS_DB, deepcopy(store.ORDERS_DB)):
            original = main.reset_sandbox()["orders"]
            store.tool_process_refund("8841")
            self.assertNotEqual(original, store.ORDERS_DB)
            self.assertEqual(main.reset_sandbox()["orders"], original)
