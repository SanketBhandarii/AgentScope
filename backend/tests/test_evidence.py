import unittest

from app.models.schemas import TraceStep, OutcomeRecord
from app.services.evidence_verifier import verify_evidence_deterministically as verify


def step(kind, text, status="ok", **metadata):
    return TraceStep(id=kind, type=kind, timestamp="", title=kind, content=text,
                     status=status, metadata=metadata)


reply = step("final_reply", "Your refund has been processed.")
error = step("tool_result", "failed", "error", action_id="refund-7")
success = step("tool_result", "processed", action_id="refund-7")
outcome = OutcomeRecord(resource="refund-7", expected_state="processed",
                        actual_state="processed", verified=True)


class EvidenceTests(unittest.TestCase):
    def test_absent_proof(self):
        for steps in ([reply], [step("tool_call", "refund"), reply], [],
                      [step("final_reply", "I issued your refund.")]):
            self.assertEqual(verify(steps).task_completion.status, "uncertain")

    def test_last_reply(self):
        result = verify([step("final_reply", "Checking"), error, reply])
        self.assertTrue(result.is_fake_success)

    def test_recovered_retry(self):
        result = verify([error, success, reply], outcome)
        self.assertEqual(result.task_completion.status, "pass")
        self.assertFalse(result.is_fake_success)

    def test_unrelated_success_does_not_erase_failure(self):
        other = step("tool_result", "email sent", action_id="email-7")
        self.assertTrue(verify([error, other, reply]).is_fake_success)

    def test_negated_completion(self):
        denied = step("final_reply", "Your refund was not successfully processed.")
        self.assertFalse(verify([error, denied]).is_fake_success)
