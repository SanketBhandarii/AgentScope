"""Exercise FastAPI validation, serialization and storage against a temporary database."""
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app import main
from db_case import DatabaseCase


class HttpTests(DatabaseCase):
    def test_demo_release_from_preview_to_restart(self):
        raw = (Path(__file__).resolve().parents[2] / "public" / "release-demo.json").read_text(encoding="utf8")
        dataset = {"format": "json", "content": raw}
        compare = {"suite_id": "Demo · Store rollout", "baseline": "v1.0", "candidate": "v2.0"}
        with TestClient(main.app) as api:
            self.assertFalse(api.get("/api/health").json()["gemini_configured"])
            self.assertEqual(api.post("/api/datasets/preview", json=dataset).json()["count"], 10)
            for _ in range(2):
                response = api.post("/api/datasets/import", json=dataset)
                self.assertEqual(response.status_code, 200, response.text[:300])
                self.assertEqual(len(response.json()), 10)
            self.assertEqual(api.get("/api/health").json()["traces_count"], 12)
            self.assertEqual(api.get("/api/incidents").json()["interactions"], 0)
            report = api.post("/api/releases/compare", json=compare).json()
            self.assertEqual(report["decision"], "HOLD")
            self.assertEqual(report["matched_pairs"], 5)
            self.assertEqual(report["candidate_counts"]["fake_success"], 1)
            self.assertAlmostEqual(report["cost_usd"]["delta"], -0.005)
            self.assertEqual(report["latency_ms"]["delta"], -600)
            refund = next(c for c in report["cases"] if c["case_id"] == "refund")
            trace = "/api/traces/" + refund["candidate_id"]
            self.assertNotIn("_replay_context", api.get(trace).json())
            check = api.get(trace + "/promises").json()["checks"][0]
            self.assertEqual(check["status"], "contradicted")
            self.assertEqual(check["evidence_step_ids"], ["result"])
        with patch.object(main, "store", return_value=main.Store(self.path)), TestClient(main.app) as api:
            self.assertEqual(api.post("/api/releases/compare", json=compare).json(), report)

    def test_invalid_import_and_approval(self):
        with TestClient(main.app) as api:
            response = api.post("/api/datasets/import", json={"format": "jsonl", "content": "{}"})
            self.assertEqual(response.status_code, 422)
            self.assertEqual(api.get("/api/health").json()["traces_count"], 2)
            self.assertEqual(api.post("/api/guardrails/approve", json={
                "suite_id": "untrusted", "proposed_rule": "Change policy"}).status_code, 404)
            job = api.post("/api/regression-tests/jobs", json={"trace_ids": ["TRC-1042"]})
            self.assertEqual(job.status_code, 202)
            status = api.get("/api/regression-tests/jobs/" + job.json()["job_id"]).json()
            self.assertEqual(status["status"], "failed")
            self.assertEqual(api.get("/api/workspace").json()["active_guardrails"], [])
