import os
from copy import deepcopy
from unittest.mock import patch
from types import SimpleNamespace

from app import main
from app.services.policy_scope import ScopeDecision
from app.services.store_tools import ORDERS_DB
from app.services.workspace_tools import describe, records
from db_case import DatabaseCase

DOCS = """Airline flight policy
Approved refunds are processed within 7–10 business days.
Refunds are credited to the original payment method.
Lost baggage claims must be escalated to human support."""


class WorkspaceTools(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.config = dict(company_name="Demo Air", policy_docs=DOCS,
                           scenario_summary="Assist passengers", expected_behavior="Use records.")
        self.db.configure(dict(self.db.settings(), **self.config))
        self.retail = deepcopy(ORDERS_DB)
        main.reset_sandbox()

    def chat(self, message, version="v1.0"):
        return main.sandbox_chat(main.SandboxChatRequest(message=message, agent_version=version))

    def test_mixed_chat_versions_are_rejected_before_execution(self):
        payload = main.SandboxChatRequest(message="Refund booking 810.", agent_version="v2.0",
            history=[{"role": "user", "text": "Hello", "agent_version": "v1.0"}])
        with self.assertRaises(main.HTTPException) as failure:
            main.sandbox_chat(payload)
        self.assertEqual(failure.exception.status_code, 422)
        self.assertEqual(records(self.db.settings())["810"]["refund"], "APPROVED")

    def test_simulated_outcomes(self):
        for version in ("v1.0", "v2.0"):
            response = self.chat("Process my approved refund for booking 810.", version)
            self.assertEqual(response.orders["810"]["refund"], "REFUNDED")
            self.assertEqual(response.trace.evaluation.promises.status, "verified")
            self.assertTrue(response.trace.outcome_record.verified)
        failure = self.chat("Please process my approved refund for booking 811 to my original payment method.")
        self.assertEqual(failure.trace.evaluation.verdict, "failed")
        missing = self.chat("Refund booking 812.")
        self.assertEqual(missing.trace.evaluation.verdict, "uncertain")
        report = main.incidents("sandbox")
        self.assertEqual(report.affected_interactions, 2)
        self.assertEqual(report.tools["process_booking_refund"].inconclusive_attempts, 1)
        self.assertIn("missing_confirmation", [i.category for i in report.incidents])
        self.assertEqual(main.reset_sandbox()["orders"]["810"]["refund"], "APPROVED")
        self.assertEqual(self.retail, ORDERS_DB)

    def test_escalation_and_isolation(self):
        response = self.chat("Report lost baggage for booking 810.")
        self.assertEqual(response.orders["810"]["escalation"], "ESCALATED")
        self.assertEqual(response.trace.evaluation.promises.status, "verified")
        self.assertEqual(self.db.trace(response.trace.id)._replay_context["orders"]["810"]["escalation"], "NONE")
        self.assertEqual(records(dict(self.config, company_name="Another Air"))["810"]["escalation"], "NONE")
        self.assertEqual(self.retail, ORDERS_DB)

    def test_policy_replacement_removes_tools(self):
        self.assertEqual(describe(dict(self.config, policy_docs="Flights only."))["orders"], {})
        policy = DOCS + "\nRefunds are prohibited."
        self.assertNotIn("Process my approved refund for booking 810.", describe(dict(self.config,policy_docs=policy))["prompts"])
        for msg in ["Refund booking 810 and explain gravity.", "Process my refund for booking 810 in cash."]:
            self.assertFalse(any(s.type == "tool_call" for s in self.chat(msg).trace.steps))

    def test_custom_company_cannot_call_retail(self):
        self.db.configure(dict(self.db.settings(), company_name="Store", policy_docs="Refunds available."))
        with patch.dict(os.environ, GEMINI_API_KEY="test"), patch("app.services.sandbox_agent.genai.Client") as client:
            client.return_value.models.generate_content.return_value = SimpleNamespace(
                parsed=ScopeDecision(route="process_refund", passages=[1]), usage_metadata=None)
            result = self.chat("Refund my order 901")
        self.assertEqual(result.orders, {})
        self.assertIn("unavailable", result.reply)
        self.assertFalse(any(s.type == "tool_call" for s in result.trace.steps))
        self.assertEqual(self.retail, ORDERS_DB)

    def test_incident_totals_match_trace_verdicts(self):
        self.chat("Process my approved refund for booking 811.")
        self.chat("Report lost baggage for booking 811.")
        self.chat("Refund booking 812.", "v2.0")
        for _ in range(7):
            self.chat("Off topic")
        report = main.incidents("sandbox")
        self.assertEqual(report.interactions, 10)
        self.assertEqual(report.confirmed_incidents, 2)
        self.assertEqual(report.verdict_counts, {"failed": 2, "uncertain": 8})
        self.assertEqual(len(report.uncertain_ids), 8)
        self.assertEqual(report.affected_interactions, 3)
        self.assertEqual(main.incidents("sandbox", "v2.0").confirmed_incidents, 0)
        self.assertEqual(main.incidents("sandbox", "v1.0").interactions, 9)
