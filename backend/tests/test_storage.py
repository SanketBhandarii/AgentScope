import csv
import io
import json
from unittest.mock import patch

from fastapi import HTTPException

from app import main
from db_case import DatabaseCase


def record(identifier):
    return {"external_id": identifier, "steps": [
        {"id": "s1", "type": "final_reply", "timestamp": "12:30", "title": "Reply", "content": "Hi"}
    ]}


def dataset(*rows):
    return main.DatasetRequest(format="json", content=json.dumps(rows))


class StorageTests(DatabaseCase):
    def test_restart_and_clear(self):
        settings = self.db.settings()
        settings["company_name"] = "My Shop"
        self.db.configure(settings)
        trace = main.import_dataset(dataset(record("one")))[0]
        case = main.create_regression_test(main.CreateRegressionRequest(trace_id=trace.id))
        reopened = main.Store(self.path)
        self.assertEqual(reopened.settings(), settings)
        self.assertEqual(reopened.trace(trace.id), trace)
        self.assertIn(case, reopened.history()[1])
        reopened.clear()
        self.assertEqual(main.Store(self.path).history()[0], [])

    def test_cross_format_duplicates(self):
        item = record("a")
        request = dataset(item, item)
        before = self.db.counts()
        self.assertEqual(main.preview_dataset(request)["count"], 2)
        self.assertEqual(self.db.counts(), before)
        with patch.object(main, "evaluate_item", wraps=main.evaluate_item) as evaluate:
            first, second = main.import_dataset(request)
            self.assertEqual(first.id, second.id)
            content = io.StringIO()
            writer = csv.writer(content)
            writer.writerow(["ticket", "steps"])
            writer.writerow(["a", json.dumps(item["steps"])])
            imported = main.import_dataset(main.DatasetRequest(
                format="csv", content=content.getvalue(), columns={"ticket": "external_id"}))
            self.assertEqual(imported[0].id, first.id)
            self.assertEqual(evaluate.call_count, 1)
        self.assertEqual(self.db.counts()[0], before[0] + 1)

    def test_jsonl_and_conflicts(self):
        request = main.DatasetRequest(format="jsonl", content=json.dumps(record("one")) + "\n{}")
        before = self.db.counts()
        with self.assertRaises(HTTPException) as error:
            main.import_dataset(request)
        self.assertEqual(error.exception.detail["row"], 2)
        self.assertEqual(self.db.counts(), before)
        request.content = json.dumps(record("one"))
        main.import_dataset(request)
        with self.assertRaises(HTTPException) as error:
            main.import_dataset(dataset(record("two"), dict(record("one"), title="different")))
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(self.db.counts()[0], before[0] + 1)

    def test_atomic_write(self):
        before = self.db.counts()
        insert = self.db.insert

        def fail_second(db, trace, *args):
            if trace.external_id == "two":
                raise RuntimeError("write interrupted")
            return insert(db, trace, *args)

        with patch.object(self.db, "insert", side_effect=fail_second), self.assertRaises(RuntimeError):
            main.import_dataset(dataset(record("one"), record("two")))
        self.assertEqual(before, self.db.counts())

    def test_general_webhook_isolated_from_support_policy(self):
        original = self.db.settings()
        payload = main.IngestWebhookRequest(external_id="same", customer_message="Why is the sky blue?",
                                          agent_reply="Rayleigh scattering.")
        with patch("app.main.run_evaluation_pipeline", wraps=main.run_evaluation_pipeline) as evaluate:
            general = main.ingest_external_trace(payload, "general")
            self.assertEqual(evaluate.call_args.kwargs["policy_docs"], "")
            self.assertNotIn(original["company_name"], evaluate.call_args.kwargs["expected_behavior"])
            self.assertEqual(main.ingest_external_trace(payload, "general").id, general.id)
            support = main.ingest_external_trace(payload)
            self.assertEqual(evaluate.call_args.kwargs["policy_docs"], original["policy_docs"])
        self.assertNotEqual(support.id, general.id)
        self.assertEqual(self.db.trace(general.id).evaluation_profile, "general")
        self.assertEqual(self.db.settings(), original)
        with self.assertRaises(HTTPException):
            main.counterfactual_replay(general.id)

    def test_webhook_idempotency(self):
        payload = main.IngestWebhookRequest(external_id="web-1", agent_reply="Hi")
        first = main.ingest_external_trace(payload)
        with patch.object(main, "store", return_value=main.Store(self.path)):
            self.assertEqual(main.ingest_external_trace(payload).id, first.id)
            payload.agent_reply = "changed"
            with self.assertRaises(HTTPException) as error:
                main.ingest_external_trace(payload)
            self.assertEqual(error.exception.status_code, 409)

    def test_api_and_unknown_version(self):
        routes = main.app.openapi()["paths"]
        self.assertIn("/api/datasets/preview", routes)
        self.assertIn("/api/datasets/import", routes)
        trace = main.import_dataset(dataset(record("unknown")))[0]
        self.assertEqual(trace.agent_version, "unknown")
        self.assertTrue(trace.recorded_at.endswith("+00:00"))

    def test_new_policy_and_version(self):
        request = dataset(dict(record("one"), agent_version="support-2026"))
        first = main.import_dataset(request)[0]
        settings = self.db.settings()
        settings["policy_docs"] = "Updated policy"
        self.db.configure(settings)
        second = main.import_dataset(request)[0]
        self.assertNotEqual(first.id, second.id)
        self.assertEqual(second.agent_version, "support-2026")
