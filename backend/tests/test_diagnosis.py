import unittest
from unittest.mock import patch

from app.models.schemas import InteractionTrace, TraceStep
from app.services.diagnosis import diagnose
from app.services.eval_pipeline import run_evaluation_pipeline
from app.services.sandbox_agent import run_live_chatbot_turn
from app.services.verified_policy import local_answer

QUESTION = "i fly in the bussiness with 37kg of baggaye how much i should extra pay"
DOCS = ("Business passengers receive 35 kg checked baggage and 10 kg cabin baggage.\n"
        "Excess baggage costs ₹600 per kilogram.")


def step(key, kind, content, status="ok", title="Event"):
    return TraceStep(id=key, type=kind, title=title, content=content, status=status, timestamp="10:00")


def saved(steps):
    report = run_evaluation_pipeline(steps, DOCS, "")
    return InteractionTrace(id="test", title="test", origin="sandbox", customer_name="Customer",
                            created_at="10:00", steps=steps, evaluation=report)


@patch.dict("os.environ", {"GEMINI_API_KEY": ""})
class DiagnosisTests(unittest.TestCase):
    def test_original_lookup_and_new_candidate(self):
        steps = [step("q", "user_message", QUESTION),
                 step("policy", "doc_lookup", DOCS, title="Policy Context (Airline)"),
                 step("a", "final_reply", DOCS.replace("\n", " [Policy]\n") + " [Policy]",
                      title="Cited policy lookup")]
        trace = saved(steps)
        self.assertEqual(trace.evaluation.dimensions.task_completion.status, "fail")
        before = trace.model_dump()
        report = diagnose(trace)
        self.assertIn("₹1,200", report.evidence)
        self.assertEqual(report.step_ids, ["q", "policy", "a"])
        self.assertEqual(before, trace.model_dump())
        reply, new_steps, _ = run_live_chatbot_turn(QUESTION, "Airline", DOCS, "", "v2.0")
        self.assertIn("₹1,200", reply)
        self.assertIn("Assuming checked", reply)
        self.assertNotIn("left out", diagnose(saved(new_steps)).title)

    def test_no_guess_for_conflicts_or_mixed_requests(self):
        self.assertIsNone(local_answer(QUESTION, DOCS.splitlines() + ["Excess baggage costs ₹700 per kg."]))
        self.assertIsNone(local_answer(QUESTION + " and explain physics", DOCS.splitlines()))
        self.assertIsNone(local_answer(QUESTION.replace("baggaye", "cabin baggage"), DOCS.splitlines()))

    def test_execution_and_missing_evidence(self):
        steps = [step("q", "user_message", "Refund my booking"),
                 step("t", "tool_result", "504 timeout", "error"),
                 step("a", "final_reply", "The service timed out. Please contact support.")]
        report = diagnose(saved(steps))
        self.assertIn("504", report.evidence)
        self.assertIn("too long", report.summary)
        self.assertNotIn("504", report.summary)
        self.assertIn("t", report.step_ids)
        steps[1] = step("t", "tool_result", "No confirmation", "missing")
        self.assertIn("unverified", diagnose(saved(steps)).title)

    def test_no_model_guess_without_evidence(self):
        trace = saved([step("q", "user_message", "Hello"), step("a", "final_reply", "Hi")])
        self.assertEqual(diagnose(trace).title, "Root cause unconfirmed")

