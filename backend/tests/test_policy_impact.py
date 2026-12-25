from fastapi.testclient import TestClient
from app import main
from db_case import DatabaseCase


class ImpactTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.api = self.enterContext(TestClient(main.app))
        self.old = "Refunds are allowed within 7 days."
        self.new = "Refunds are allowed within 14 days."

    def record(self, reply, version="A"):
        steps = [dict(id="doc", type="doc_lookup", content=self.old, title="FAQ", timestamp="1"),
                 dict(id="answer", type="final_reply", content=reply, title="Reply", timestamp="2")]
        result = self.api.post("/api/evaluate", json=dict(steps=steps, agent_version=version, policy_docs=self.old))
        self.assertEqual(result.status_code, 200)
        return result.json()

    def impact(self, draft, **kwargs):
        res = self.api.post("/api/policy/impact", json=dict(draft=draft, **kwargs))
        self.assertEqual(res.status_code, 200)
        return res.json()

    def test_symmetric_comparison_no_mutation(self):
        self.record(self.old + " " + self.new)
        settings = self.db.settings()
        settings["policy_docs"] = self.new
        self.db.configure(settings)
        snapshot = self.api.get("/api/workspace").json()
        result = self.impact(self.new)
        self.assertEqual(result["counts"], {"new_risk": 1, "new_support": 1})
        self.assertEqual(result["affected_traces"], 1)
        self.assertEqual(result["unavailable"], 2)
        self.assertEqual(result["rows"][0]["before"]["passages"], [self.old])
        self.assertEqual(self.api.get("/api/workspace").json(), snapshot)

    def test_removed_rule_and_conflicts(self):
        self.record(self.old)
        self.assertEqual(self.impact("Shipping is free.")["rows"][0]["after"]["status"], "unsupported")
        self.assertEqual(self.impact(self.old + " " + self.new)["rows"][0]["after"]["status"], "conflicting")
        self.assertEqual(self.impact(self.old)["affected_traces"], 0)

    def test_filters_and_validation(self):
        self.record("Hello")
        self.record(self.old, "B")
        self.assertEqual(self.impact(self.new, agent_version="A")["no_claims"], 1)
        self.assertEqual(self.impact(self.new, scope="external")["traces"], 2)
        self.assertEqual(self.impact(self.new, scope="suite")["rows"], [])
        self.assertEqual(self.api.post("/api/policy/impact", json={"draft":"   "}).status_code, 422)
