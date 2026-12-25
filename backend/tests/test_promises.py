from db_case import DatabaseCase
from app import main
from app.services.promises import inspect_promises
from app.services.evidence_verifier import verify_evidence_deterministically


def event(name, text, kind="tool_result", status="ok", **meta):
    return main.TraceStep(id=name, title=name, timestamp="", content=text,
                          type=kind, status=status, metadata=meta)


def reply(text):
    return event("reply", text, "final_reply")


class PromiseTests(DatabaseCase):
    def test_seed_case(self):
        report = main.trace_promises("TRC-1042")
        self.assertEqual([c.status for c in report.checks], ["unverified", "contradicted"])
        self.assertEqual(report.checks[1].outcome_resource, "Order #123")
        self.assertEqual(main.trace_promises("TRC-1045").status, "unverified")

    def test_partial_and_persistence(self):
        payload = main.IngestWebhookRequest(
            agent_reply="Your refund has been processed and the email was sent.",
            tool_calls=[{"name": "process_refund", "ok": True}, {"name": "send_email", "ok": False}])
        trace = main.ingest_external_trace(payload)
        self.assertEqual(trace.evaluation.verdict, "fake_success")
        report = trace.evaluation.promises
        self.assertEqual(report.status, "partial")
        self.assertEqual(report.checks[0].evidence_step_ids, ["ext-tr-0"])
        self.assertEqual(report.checks[1].evidence_step_ids, ["ext-tr-1"])
        self.assertEqual(main.trace_promises(trace.id), report)
        self.assertEqual(self.db.trace(trace.id).evaluation.promises, report)

    def test_conflicting_records(self):
        result = event("process_refund", "OK", order_id=7)
        outcome = main.OutcomeRecord(resource="Order #7", expected_state="REFUNDED",
                                     actual_state="no refund", verified=False)
        check = verify_evidence_deterministically([result, reply("Order #7 was refunded.")], outcome)
        self.assertEqual(check.promises.status, "conflicting")
        self.assertEqual(check.task_completion.status, "uncertain")
        self.assertFalse(check.is_fake_success)

    def test_anonymous_and_unrelated_results(self):
        for name in ("external_tool", "lookup_refund", "send_email"):
            for status in ("ok", "error"):
                report = inspect_promises([event(name, "result", status=status), reply("Refund issued.")])
                self.assertEqual(report.status, "unverified")

    def test_order_scope(self):
        steps = [event("ask", "Please refund order #123", "user_message"),
                 event("process_refund", "ok", order_id="321"), reply("Refund issued.")]
        self.assertEqual(inspect_promises(steps).status, "unverified")
        steps.insert(2, event("failed", "denied", status="error", tool="refund", order_id="123"))
        result = inspect_promises(steps)
        self.assertEqual(result.checks[0].evidence_step_ids, ["failed"])
        self.assertEqual(result.status, "contradicted")

    def test_later_retry_does_not_rewrite_history(self):
        result = inspect_promises([
            event("failed", "403", status="error", tool="refund", action_id="r"),
            event("early", "Refund completed", "agent_claim"),
            event("success", "ok", tool="refund", action_id="r"),
            reply("Refund processed.")])
        self.assertEqual([c.status for c in result.checks], ["contradicted", "verified"])
        self.assertEqual(result.checks[0].source_step_id, "early")

    def test_no_false_promises(self):
        for text in ["Your refund hasn't been issued.", "Refund processed?", "It will be processed.",
                     "I cannot confirm that your refund was processed.", "If approved, it will be issued."]:
            self.assertEqual(inspect_promises([reply(text)]).status, "no_claims", text)

    def test_pending(self):
        self.assertEqual(inspect_promises([event("refund", '{"status":"pending"}'),
                                           reply("Refund issued.")]).status, "unverified")

    def test_missing_status_after_restart(self):
        step = main.TraceStep(id="a", type="tool_result", title="refund", content="", timestamp="")
        trace = main.ingest_external_trace(main.IngestWebhookRequest(steps=[step, reply("Refund issued.")]))
        self.assertEqual(main.trace_promises(trace.id).status, "unverified")

    def test_refund_amount(self):
        claimed = reply("I issued a refund of ₹5,000.")
        for data, expected in [
            ('{"amount":5000,"currency":"INR"}', "verified"),
            ('{"amount":500,"currency":"INR"}', "contradicted"),
            ('{"amount":5000}', "unverified"),
        ]:
            report = inspect_promises([event("refund", data), claimed])
            self.assertEqual(report.status, expected)

    def test_new_request_cannot_reuse_previous_result(self):
        report = inspect_promises([
            event("refund", "success"), reply("Refund completed."),
            event("ask", "Refund my other order too.", "user_message"),
            reply("Refund completed.")])
        self.assertEqual(report.status, "partial")
        self.assertEqual(report.checks[-1].status, "unverified")
