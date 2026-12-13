import unittest

import main


class AnalysisFeatureTests(unittest.TestCase):
    def test_clean_result_keeps_only_quoted_conflicts_and_respects_milestone_dependencies(self):
        source = "The website must be one page, but we also need ten separate pages."
        result = main.AnalysisResult.model_validate({
            "project_title": "Website",
            "project_summary": "Website project",
            "confirmed": [{
                "text": "Single-page request",
                "quote": "one page",
                "explanation": "Direct statement.",
                "confidence": 96,
                "confidence_reason": "Explicit page count.",
            }],
            "unclear": [],
            "missing": [],
            "deliverables": ["Website"],
            "timelines": [],
            "contradictions": [
                {
                    "description": "Conflicting page counts",
                    "first_quote": "one page",
                    "second_quote": "ten separate pages",
                    "explanation": "The requested page counts conflict.",
                    "confidence": 95,
                },
                {
                    "description": "Unsupported conflict",
                    "first_quote": "the complete site",
                    "second_quote": "everything",
                    "explanation": "These quotes are not in the request.",
                    "confidence": 90,
                },
            ],
            "milestones": [
                {
                    "title": "Design",
                    "description": "Design the pages.",
                    "depends_on": [],
                    "estimated_effort_days": 3,
                    "suggested_day": 1,
                },
                {
                    "title": "Build",
                    "description": "Build the approved design.",
                    "depends_on": ["Design"],
                    "estimated_effort_days": 4,
                    "suggested_day": 5,
                },
            ],
            "questions": [],
            "editable_brief": "To be confirmed",
            "checklist": [],
            "assumptions_to_avoid": [],
        })

        cleaned = main._clean_result(result, source)

        self.assertEqual(len(cleaned.contradictions), 1)
        self.assertEqual(cleaned.confirmed[0].confidence, 96)
        self.assertEqual(cleaned.milestones[0].suggested_day, 3)
        self.assertEqual(cleaned.milestones[1].suggested_day, 7)


if __name__ == "__main__":
    unittest.main()
