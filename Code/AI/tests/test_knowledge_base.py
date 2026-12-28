from pathlib import Path
import unittest

from main import app

REPO_ROOT = Path(__file__).resolve().parents[3]
KB_PATH = REPO_ROOT / "docs" / "ai-design" / "system-knowledge-base.md"
AI_GUIDE_PATH = REPO_ROOT / "docs" / "ai-design" / "ai-service-guide.md"
DOCS_INDEX_PATH = REPO_ROOT / "docs" / "README.md"


class KnowledgeBaseConsistencyTests(unittest.TestCase):
    def test_knowledge_base_exists_has_required_sections_and_no_ai_dashes(self):
        self.assertTrue(KB_PATH.is_file(), f"Missing {KB_PATH}")
        content = KB_PATH.read_text(encoding="utf-8")
        self.assertNotIn("\u2014", content)
        self.assertNotIn("\u2013", content)

        for required in (
            "ADMIN",
            "MANAGER",
            "BUSINESS_OWNER",
            "EMPLOYEE",
            "Prompt Injection",
            "_assert_no_secret_or_prompt_leak",
            "SePay",
            "CacheConfig",
            "offlinePosQueue.ts",
            "voiceToText.ts",
            "Gioi han & Pham vi chua ho tro",
        ):
            self.assertIn(required, content, f"Missing expected entry: {required}")

    def test_documented_ai_routes_match_fastapi_app(self):
        kb_content = KB_PATH.read_text(encoding="utf-8")
        registered_paths = {getattr(route, "path", "") for route in app.routes}
        expected_paths = (
            "/health",
            "/api/v1/ai/ready",
            "/api/v1/ai/stt-ready",
            "/api/v1/ai/parse-order",
            "/api/v1/ai/transcribe",
            "/api/v1/ai/draft-bookkeeping",
            "/api/v1/ai/ask",
        )
        for route_path in expected_paths:
            self.assertIn(route_path, kb_content, f"Route missing from KB: {route_path}")
            self.assertIn(route_path, registered_paths, f"Route missing from FastAPI app: {route_path}")

    def test_ai_guide_and_docs_index_link_to_knowledge_base(self):
        guide = AI_GUIDE_PATH.read_text(encoding="utf-8")
        index = DOCS_INDEX_PATH.read_text(encoding="utf-8")

        self.assertIn("system-knowledge-base.md", guide)
        self.assertNotIn("Chưa có nhận diện giọng nói / speech-to-text.", guide)
        self.assertIn("ai-design/system-knowledge-base.md", index)


if __name__ == "__main__":
    unittest.main()
