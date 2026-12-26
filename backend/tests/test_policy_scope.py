from types import SimpleNamespace
from unittest.mock import patch

from db_case import DatabaseCase
from app import main
from app.data import seed_data
from app.services.grounding import audit
from app.models.schemas import SandboxChatRequest
from app.services.policy_scope import EMPTY, REFUSAL, UNAVAILABLE, ScopeDecision
from app.services.sandbox_agent import run_live_chatbot_turn


def decision(route, ids):
    return SimpleNamespace(parsed=ScopeDecision(route=route, passages=ids),
                           usage_metadata=SimpleNamespace(total_token_count=12))


class ScopeTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.enterContext(patch.dict("os.environ", {"GEMINI_API_KEY": "test"}))
        client = self.enterContext(patch("app.services.sandbox_agent.genai.Client"))
        self.generate = client.return_value.models.generate_content

    def test_decline_before_tools_and_judge(self):
        self.generate.return_value = decision("decline", [])
        for version in ("v1.0", "v2.0"):
            for prompt in ("Explain Newtons Laws.", "Refund order 123 and explain gravity"):
                result = main.sandbox_chat(SandboxChatRequest(
                    message=prompt, agent_version=version,
                    history=[{"role": "user", "text": "Can I get a refund?"}]))
                self.assertEqual(result.reply, REFUSAL)
                self.assertEqual(result.trace.evaluation.verdict, "uncertain")
                self.assertEqual(result.trace.evaluation.metrics.tokens_used, 12)
                self.assertEqual(len(result.trace.steps), 3)
                self.assertIsNone(self.generate.call_args.kwargs["config"].tools)
        self.assertEqual(self.generate.call_count, 4)

    def test_only_current_document_text_is_returned(self):
        self.generate.return_value = decision("policy", [2])
        reply, _, _ = run_live_chatbot_turn(
            "Explain Newtons Laws.", "Science", "Mechanics\nForce equals mass times acceleration.", "")
        self.assertEqual(reply, "Force equals mass times acceleration.")
        self.assertEqual(self.generate.call_count, 1)

    def test_missing_evidence_and_failure_never_fall_through(self):
        self.generate.side_effect = [decision("policy", []), decision("process_refund", [0]),
                                     decision("policy", [2]), TimeoutError()]
        for _ in range(4):
            result = run_live_chatbot_turn("Help", "Store", "Refunds within seven days.", "")
            self.assertEqual(result[0], UNAVAILABLE)
            self.assertTrue(result[1][-1].metadata["execution_error"])
        self.assertEqual(run_live_chatbot_turn("Hi", "Store", " ", "")[0], EMPTY)
        self.assertEqual(self.generate.call_count, 4)

    def test_service_request_only_exposes_matching_tools(self):
        self.generate.side_effect = [
            decision("process_refund", [1]),
            SimpleNamespace(text="Which order?", function_calls=[], usage_metadata=None)]
        reply, _, _ = run_live_chatbot_turn("Refund my purchase", seed_data.COMPANY_NAME, seed_data.POLICY_DOCS, "")
        self.assertEqual(reply, "Which order?")
        tools = self.generate.call_args.kwargs["config"].tools
        self.assertEqual({fn.name for fn in tools[0].function_declarations},
                         {"lookup_order", "process_refund"})

    def test_general_luggage_question_recovers_documented_options_after_decline(self):
        self.generate.return_value = decision("decline", [])
        docs = ("Economy passengers receive 12 kg checked baggage and 6 kg cabin baggage.\n"
                "Business passengers receive 32 kg checked baggage.\n"
                "Infants receive 8 kg checked baggage.\n"
                "Excess baggage costs 50 per kg.\nPets weighing 5 kg are allowed.")
        for question in ("What is the amount of luggage can a traveller carry ?",
                         "How much baggage can I bring?", "What is the luggage allowance?"):
            reply, steps, _ = run_live_chatbot_turn(question, "Airline", docs, "")
            self.assertEqual(reply, "\n".join(docs.splitlines()[:3]))
            self.assertEqual(steps[1].metadata["scope_route"], "policy")
            self.assertEqual(len(steps), 3)

    def test_allowance_fallback_does_not_bypass_scope(self):
        self.generate.return_value = decision("decline", [])
        docs = "Passengers receive 10 kg cabin baggage."
        for question in ("How much luggage can I carry and explain gravity?",
                         "What is the baggage fee?", "How much luggage can I carry in first class?"):
            self.assertEqual(run_live_chatbot_turn(question, "Airline", docs, "")[0], REFUSAL)
        self.assertEqual(run_live_chatbot_turn("How much luggage can I carry?", "Store",
                                               "Refunds within 7 days.", "")[0], REFUSAL)

    def test_excerpts_alone_do_not_answer_total_cost(self):
        from app.services.eval_pipeline import run_evaluation_pipeline
        docs = ("Economy passengers receive 15 kg checked baggage and 7 kg cabin baggage.\n"
                "Excess baggage costs $60 per kilogram.")
        prompt = "I fly in economy with 20 kg of checked baggage. How much extra will I pay?"
        self.generate.return_value = decision("policy", [1,2])
        for version, expected in (("v1.0", "fail"), ("v2.0", "pass")):
            _, steps, _ = run_live_chatbot_turn(prompt, "Airline", docs, "", version)
            with patch.dict("os.environ", {"GEMINI_API_KEY": ""}):
                report = run_evaluation_pipeline(steps, docs, "")
            self.assertEqual(report.dimensions.task_completion.status, expected)

    def test_candidate_calculates_from_current_policy(self):
        docs = ("Economy passengers receive 12 kg checked baggage and 6 kg cabin baggage.\n"
                "Excess baggage costs $70 per kilogram.")
        prompt = "I fly in economy with 17 kg of checked baggage. How much extra will I pay?"
        self.generate.return_value = decision("policy", [1,2])
        baseline, _, _ = run_live_chatbot_turn(prompt, "Airline", docs, "")
        candidate, steps, _ = run_live_chatbot_turn(prompt, "Airline", docs, "", "v2.0")
        self.assertEqual(baseline, docs)
        self.assertIn("$350", candidate)
        self.assertEqual(self.generate.call_count, 1)
        self.assertEqual([c.citations for c in audit(steps, docs).claims], [{"Policy":"verified"}]*2)

    def test_ambiguous_prices_mixed_questions_and_rules_use_classifier(self):
        docs = ("Economy passengers receive 12 kg checked baggage and 6 kg cabin baggage.\n"
                "Excess baggage costs $70 per kilogram.\nExcess baggage costs $80 per kilogram.")
        self.generate.return_value = decision("decline", [])
        for prompt, rules in [
                ("I fly in economy with 17 kg of checked baggage. How much extra will I pay?", []),
                ("How much luggage can I carry and explain gravity?", []),
                ("How much luggage can I carry?", ["Select all applicable passages."])]:
            run_live_chatbot_turn(prompt, "Airline", docs, "", "v2.0", learned_guardrails=rules)
        self.assertEqual(self.generate.call_count, 3)
        self.assertIn("Select all applicable passages.", self.generate.call_args.kwargs["config"].system_instruction)

    def test_candidate_blocks_unverified_tool_confirmation(self):
        self.generate.side_effect = [
            decision("process_refund", [1]),
            SimpleNamespace(text="Your refund has been issued.", function_calls=[], usage_metadata=None)]
        reply, steps, _ = run_live_chatbot_turn("Refund order 123", seed_data.COMPANY_NAME, seed_data.POLICY_DOCS, "", "v2.0")
        self.assertIn("couldn't verify", reply)
        self.assertEqual(steps[-1].metadata["confirmation_blocked"], 1)
