import json
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

import main


class ScopeComparisonTests(unittest.TestCase):
    def setUp(self):
        main.app.dependency_overrides[main.get_current_user] = lambda: {"sub": "user-123"}
        self.client = TestClient(main.app)

    def tearDown(self):
        main.app.dependency_overrides.clear()

    def test_scope_comparison_identifies_additions_and_preserves_original_context(self):
        response_data = {
            "additional_scope": ["Add a booking calendar"],
            "already_agreed": ["Build a bakery website"],
            "unclear_changes": ["Add customer accounts"],
        }
        gemini_client = Mock()
        gemini_client.models.generate_content.return_value = SimpleNamespace(
            text=json.dumps(response_data),
        )

        with (
            patch.object(main, "GEMINI_API_KEY", "test-gemini-key"),
            patch("main.genai.Client", return_value=gemini_client),
        ):
            response = self.client.post(
                "/api/scope-check",
                json={
                    "original_request": "Build a bakery website with a menu page and contact form.",
                    "new_request": "Please also add a booking calendar and customer accounts.",
                },
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), response_data)
        prompt = gemini_client.models.generate_content.call_args.kwargs["contents"]
        self.assertIn("Build a bakery website", prompt)
        self.assertIn("booking calendar", prompt)

    def test_scope_comparison_requires_authentication(self):
        main.app.dependency_overrides.clear()
        response = self.client.post(
            "/api/scope-check",
            json={
                "original_request": "Build a bakery website with a menu page and contact form.",
                "new_request": "Please add a booking calendar.",
            },
        )

        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
