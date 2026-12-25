from unittest.mock import patch

from fastapi.testclient import TestClient
from app import main
from app.services.grounding import audit
from db_case import DatabaseCase

POLICY = "Refunds are only permitted within 7 days of purchase."
CLAIM = "Refunds are allowed within 30 days [faq]."


def step(content, kind="final_reply", **meta):
    return main.TraceStep(id=kind, title=kind, type=kind, timestamp="12:00", content=content, metadata=meta)


class GroundingTests(DatabaseCase):
    def test_expired_source_cannot_override_policy(self):
        doc = step("Refunds are permitted within 30 days.", "doc_lookup", source="faq", valid_until="2020-01-01")
        check = audit([doc, step(CLAIM)], POLICY).claims[0]
        self.assertEqual(check.status, "contradicted")
        self.assertEqual(check.citations["faq"], "expired")
        self.assertEqual(check.passages[0].text, POLICY)
        self.assertEqual(audit([doc, step(CLAIM)]).claims[0].status, "unsupported")

    def test_time_order_and_relevance(self):
        other = step("Shipping is free.", "doc_lookup", source="faq")
        right = step(CLAIM.split(" [")[0], "doc_lookup", source="faq")
        checks = audit([step(CLAIM), other, step(CLAIM), right, step(CLAIM)]).claims
        self.assertEqual([c.citations["faq"] for c in checks], ["missing", "unsupported", "verified"])
        self.assertEqual(checks[1].passages[0].relation, "unrelated")
        self.assertEqual(checks[2].status, "supported")

    def test_scope_and_conflict(self):
        report = audit([step(CLAIM)], POLICY + "\nRefunds are permitted within 30 days.")
        self.assertEqual(report.claims[0].status, "conflicting")
        for sentence in ("Refunds are allowed within 7 days with free pickup.", "VIP refunds are allowed within 30 days.", "Refunds are processed within 30 days.",
                         "Refunds are not permitted within 30 days.", "Returns are allowed within 30 days."):
            self.assertEqual(audit([step(sentence)], POLICY).claims[0].status, "unsupported")
        self.assertFalse(audit([step("Can I get a refund?")], POLICY).claims)

    def test_http_persistence_and_analytics(self):
        with TestClient(main.app) as api:
            trace = api.post("/api/evaluate", json={"policy_docs": POLICY,
                "steps": [step(CLAIM).model_dump()]}).json()
            self.assertEqual(trace["evaluation"]["verdict"], "failed")
            self.assertEqual(trace["evaluation"]["dimensions"]["answer_accuracy"]["status"], "fail")
            groups = api.get("/api/incidents").json()["incidents"]
            self.assertIn("answer_accuracy", [g["category"] for g in groups])
            settings = self.db.settings()
            settings["policy_docs"] = "Refunds are permitted within 30 days."
            self.db.configure(settings)
            with patch.object(main, "store", return_value=main.Store(self.path)):
                saved = api.get("/api/traces/"+trace["id"]+"/grounding").json()
                self.assertEqual(saved, trace["evaluation"]["grounding"])
                self.assertFalse(api.get("/api/traces/TRC-1042/grounding").json()["policy_available"])
