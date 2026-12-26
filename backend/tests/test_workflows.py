from unittest.mock import patch
from fastapi.testclient import TestClient
from db_case import DatabaseCase
from app import main


class Workflows(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.api = self.enterContext(TestClient(main.app))
        self.graph = {"name":"Check", "nodes":[dict(id=k,kind=k,x=i*100,y=100)
            for i,k in enumerate(["manual","load","promises","quality","summary"])],
            "edges":[dict(source=a,target=b) for a,b in [
                ("manual","load"),("load","quality"),("load","promises"),
                ("quality","summary"),("promises","summary")]]}

    def save(self):
        res = self.api.post("/api/workflows", json=self.graph)
        self.assertEqual(res.status_code, 200, res.text)
        return "/api/workflows/" + res.json()["id"]

    def ingest(self, text):
        response = self.api.post("/api/ingest",json={"customer_message":text,"agent_reply":"Hello"})
        self.assertEqual(response.status_code, 200)
        return response.json()["id"]

    def test_excludes_generated_records(self):
        for source in ("external", "all"):
            self.graph["nodes"][1]["source"] = source
            run = self.api.post(self.save()+"/run?revision=1").json()
            self.assertEqual(run["processed"], 0)
            self.assertEqual(run["status"], "warning")
            self.assertIn("Import", run["steps"][1]["message"])
        self.graph["nodes"][1]["source"] = "demo"
        self.assertEqual(self.api.post(self.save()+"/run?revision=1").status_code,422)

    def test_disconnected_summary(self):
        self.graph["nodes"].append(dict(id="extra",kind="summary",x=0,y=0))
        result = self.api.post("/api/workflows/validate",json=self.graph).json()
        self.assertIn("remove",result["errors"]["extra"])
        self.graph["nodes"].pop()
        self.assertEqual(self.api.post("/api/workflows/validate",json=self.graph).json()["errors"],{})

    def test_snapshot(self):
        self.ingest("First")
        self.ingest("Second")
        base = self.save()
        self.assertEqual(self.api.post(base+"/run?revision=1&test=true").json()["processed"],1)
        run = self.api.post(base+"/run?revision=1").json()
        self.assertEqual(run["processed"],2)
        self.assertEqual(sum(run["verdicts"].values()),2)
        self.assertEqual(run["steps"][-1]["status"],"completed")
        key = base.split("/")[-1]
        self.graph["name"]="New title"
        self.assertEqual(self.api.post("/api/workflows?key="+key+"&revision=1",json=self.graph).json()["revision"],2)
        self.assertEqual(self.api.post(base+"/run?revision=1").status_code,409)
        self.assertEqual(self.api.post(base+"/delete?revision=2").status_code,200)
        with patch.object(main,"store",return_value=main.Store(self.path)):
            self.assertEqual(self.api.get("/api/workflows").json(),[])
            self.assertEqual(self.api.get("/api/workflow-runs").json()[0],run)

    def test_invalid(self):
        self.graph["edges"].append(dict(source="quality",target="load"))
        self.assertIn("cycle",self.api.post("/api/workflows/validate",json=self.graph).text)
        self.assertEqual(self.api.post(self.save()+"/run?revision=1").status_code,422)
        self.graph["nodes"][0]["kind"]="script"
        self.assertEqual(self.api.post("/api/workflows",json=self.graph).status_code,422)

    def test_failure(self):
        self.ingest("Check")
        base=self.save()
        with patch("app.workflows.inspect_promises",side_effect=RuntimeError("private")):
            run=self.api.post(base+"/run?revision=1").json()
        self.assertEqual(run["status"],"failed")
        self.assertEqual(run["steps"][-1]["status"],"skipped")
        self.assertTrue(run["steps"][1]["trace_ids"])
        self.assertNotIn("private",str(run))

    def test_fresh_webhook(self):
        self.graph["nodes"][1]["source"]="webhook"
        base=self.save()
        self.assertEqual(self.api.post(base+"/run?revision=1").json()["status"],"warning")
        t=self.api.post("/api/ingest",json={"customer_message":"Hi","agent_reply":"Hello"}).json()
        run=self.api.post(base+"/run?revision=1").json()
        self.assertEqual(run["steps"][-1]["trace_ids"],[t["id"]])
