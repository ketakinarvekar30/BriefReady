import unittest
from io import BytesIO

from fastapi.testclient import TestClient
from docx import Document

import main


class BriefExportTests(unittest.TestCase):
    def setUp(self):
        main.app.dependency_overrides[main.get_current_user] = lambda: {"sub": "user-123"}
        self.client = TestClient(main.app)

    def tearDown(self):
        main.app.dependency_overrides.clear()

    def test_pdf_export_contains_pdf_document(self):
        response = self.client.post(
            "/api/export/pdf",
            json={
                "project_title": "Bakery Website",
                "brief": "Create an accessible website. Budget: ₹20,000.",
                "confirmed_requirements": ["Online ordering"],
                "deliverables": ["Website"],
                "timelines": ["Launch by September"],
                "milestones": ["Design: 4 work days"],
                "unresolved_questions": ["Which payment provider?"],
                "scope_changes": ["Add a menu photography session"],
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["content-type"], "application/pdf")
        self.assertTrue(response.content.startswith(b"%PDF"))
        self.assertIn("bakery-website.pdf", response.headers["content-disposition"])

    def test_docx_export_contains_word_document(self):
        response = self.client.post(
            "/api/export/docx",
            json={
                "project_title": "Bakery Website",
                "brief": "Create a clear, accessible website.",
                "confirmed_requirements": ["Online ordering"],
                "deliverables": ["Website"],
                "timelines": ["Launch by September"],
                "milestones": ["Design: 4 work days"],
                "unresolved_questions": ["Which payment provider?"],
                "scope_changes": ["Add a menu photography session"],
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            response.headers["content-type"].startswith(
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            )
        )
        self.assertTrue(response.content.startswith(b"PK"))
        self.assertIn("bakery-website.docx", response.headers["content-disposition"])
        paragraphs = [paragraph.text for paragraph in Document(BytesIO(response.content)).paragraphs]
        document_text = "\n".join(paragraphs)
        for expected in (
            "Confirmed requirements",
            "Online ordering",
            "Deliverables",
            "Website",
            "Timelines",
            "Launch by September",
            "Suggested milestones (estimates)",
            "Design: 4 work days",
            "Unresolved questions",
            "Which payment provider?",
            "Scope changes",
            "Add a menu photography session",
        ):
            self.assertIn(expected, document_text)

    def test_export_requires_authentication(self):
        main.app.dependency_overrides.clear()
        response = self.client.post(
            "/api/export/pdf",
            json={"project_title": "Private brief", "brief": "Brief text"},
        )

        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
