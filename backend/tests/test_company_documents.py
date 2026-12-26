from io import BytesIO
from unittest.mock import patch

from docx import Document
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, NameObject, DictionaryObject

from app import main
from db_case import DatabaseCase


class CompanyDocuments(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.api = self.enterContext(TestClient(main.app))

    def preview(self, kind, data):
        return self.api.post("/api/workspace/documents/preview?kind=" + kind, content=data)

    def test_previews_without_saving(self):
        before = self.db.settings()
        for kind in ("txt", "md"):
            self.assertEqual(self.preview(kind, b"  Example  ").json(), {"text": "Example"})
        document = Document()
        document.add_paragraph("Baggage")
        document.add_table(rows=1, cols=1).cell(0, 0).text = "15 kg"
        buf = BytesIO()
        document.save(buf)
        self.assertEqual(self.preview("docx", buf.getvalue()).json()["text"], "Baggage\n15 kg")
        self.assertEqual(self.db.settings(), before)

    def test_pdf(self):
        pdf = PdfWriter()
        page = pdf.add_blank_page(300, 300)
        font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                                 NameObject("/Subtype"): NameObject("/Type1"),
                                 NameObject("/BaseFont"): NameObject("/Helvetica")})
        page["/Resources"][NameObject("/Font")] = DictionaryObject({NameObject("/F1"): font})
        stream = DecodedStreamObject()
        stream.set_data(b"BT /F1 12 Tf 20 20 Td (Airline policy) Tj ET")
        page[NameObject("/Contents")] = stream
        buf = BytesIO()
        pdf.write(buf)
        self.assertEqual(self.preview("pdf", buf.getvalue()).json(), {"text": "Airline policy"})

    def test_invalid_documents(self):
        for kind, data, status in [("txt", b" ", 422), ("docx", b"bad", 422),
                                   ("csv", b"x", 415), ("md", b"x"*50001, 413)]:
            self.assertEqual(self.preview(kind, data).status_code, status)

    def test_switch_company_ignores_only_unchanged_sample_context(self):
        settings = self.db.settings()
        settings.update(company_name="Airline", policy_docs="Baggage limits apply.")
        self.db.configure(settings)
        self.assertEqual(self.db.settings()["scenario_summary"], "")
        self.assertEqual(self.db.settings()["expected_behavior"], "")
        settings.update(scenario_summary="Help passengers.", expected_behavior="Use policy.")
        self.db.configure(settings)
        self.assertEqual(self.db.settings()["scenario_summary"], "Help passengers.")
        self.assertEqual(self.db.settings()["expected_behavior"], "Use policy.")

    def test_scenario_context_and_persistence(self):
        config = dict(company_name="Airline", scenario_summary="Passengers need support.",
                      expected_behavior="Be concise.", policy_docs="Cabin baggage up to 7 kg.")
        self.assertEqual(self.api.post("/api/workspace/config", json=config).status_code, 200)
        self.assertEqual(self.api.get("/api/workspace").json()["scenario_summary"], config["scenario_summary"])
        with patch.object(main, "run_live_chatbot_turn", wraps=main.run_live_chatbot_turn) as agent, \
                patch.object(main, "run_evaluation_pipeline", wraps=main.run_evaluation_pipeline) as judge:
            self.assertEqual(self.api.post("/api/sandbox/chat", json={"message":"Baggage?"}).status_code, 200)
            for call in (agent, judge):
                self.assertIn(config["scenario_summary"], call.call_args.kwargs["expected_behavior"])
                self.assertEqual(config["policy_docs"], call.call_args.kwargs["policy_docs"])
