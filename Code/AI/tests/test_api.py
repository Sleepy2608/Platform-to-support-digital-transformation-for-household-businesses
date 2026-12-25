import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from main import app
from src.config import Settings, get_settings
from src.models import BookkeepingDraft
from src.services.bai_client import BaiError


class ApiEndpointTests(unittest.TestCase):
    def setUp(self):
        self.headers = {"X-API-Secret": "internal-secret"}
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        self.client.close()

    def _override_settings(self, **kwargs):
        app.dependency_overrides[get_settings] = lambda: Settings(**kwargs)

    def test_ready_requires_service_secret_and_handles_unconfigured_server(self):
        self._override_settings(api_secret="")
        res_unconfigured = self.client.get("/api/v1/ai/ready", headers=self.headers)
        self.assertEqual(res_unconfigured.status_code, 503)
        self.assertEqual(res_unconfigured.json()["detail"]["code"], "SERVICE_NOT_CONFIGURED")

        self._override_settings(api_secret="internal-secret", api_key="k", model="qwen3.8-flash")
        self.assertEqual(self.client.get("/api/v1/ai/ready").status_code, 401)
        self.assertEqual(
            self.client.get("/api/v1/ai/ready", headers={"X-API-Secret": "wrong"}).status_code,
            401,
        )

    def test_ready_returns_configured_without_calling_provider(self):
        self._override_settings(api_secret="internal-secret", api_key="test-key", model="qwen3.8-flash")
        res = self.client.get("/api/v1/ai/ready", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "configured")
        self.assertEqual(body["provider"], "bai")
        self.assertEqual(body["model"], "qwen3.8-flash")
        self.assertFalse(body["live_verified"])

    def test_parse_order_uses_heuristic_fallback_when_enabled(self):
        self._override_settings(
            api_secret="internal-secret",
            api_key="test-key",
            model="qwen3.8-flash",
            enable_heuristic_fallback=True,
        )
        with patch(
            "src.router.BaiClient.parse_order",
            new_callable=AsyncMock,
            side_effect=BaiError("BAI_QUOTA_EXCEEDED", "Het han muc", 502),
        ):
            res = self.client.post(
                "/api/v1/ai/parse-order",
                headers=self.headers,
                json={"text": "Lấy 3 bao xi măng cho anh Hùng"},
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["intent"], "CREATE_ORDER")
        self.assertTrue(len(res.json()["items"]) >= 1)

    def test_parse_order_returns_error_when_heuristic_fallback_disabled(self):
        self._override_settings(
            api_secret="internal-secret",
            api_key="test-key",
            model="qwen3.8-flash",
            enable_heuristic_fallback=False,
        )
        with patch(
            "src.router.BaiClient.parse_order",
            new_callable=AsyncMock,
            side_effect=BaiError("BAI_REQUEST_FAILED", "Provider error", 502),
        ):
            res = self.client.post(
                "/api/v1/ai/parse-order",
                headers=self.headers,
                json={"text": "Lấy 3 bao xi măng"},
            )
        self.assertEqual(res.status_code, 502)
        self.assertEqual(res.json()["detail"]["code"], "BAI_REQUEST_FAILED")

    def test_draft_bookkeeping_auth_success_and_error(self):
        self._override_settings(api_secret="internal-secret", api_key="test-key", model="qwen3.8-flash")
        payload = {"report": {"salesRevenue": 250000, "confirmedOrders": 2}}

        self.assertEqual(self.client.post("/api/v1/ai/draft-bookkeeping", json=payload).status_code, 401)

        draft = BookkeepingDraft(
            summary="Doanh thu 250.000 dong.",
            observations=["Co 2 don da xac nhan."],
            warnings=["Doi chieu chung tu truoc khi chot so."],
        )
        with patch("src.router.BaiClient.draft_bookkeeping", new_callable=AsyncMock, return_value=draft):
            res_ok = self.client.post("/api/v1/ai/draft-bookkeeping", headers=self.headers, json=payload)
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(res_ok.json()["summary"], "Doanh thu 250.000 dong.")

        with patch(
            "src.router.BaiClient.draft_bookkeeping",
            new_callable=AsyncMock,
            side_effect=BaiError("BAI_TIMEOUT", "Timeout", 504),
        ):
            res_err = self.client.post("/api/v1/ai/draft-bookkeeping", headers=self.headers, json=payload)
        self.assertEqual(res_err.status_code, 504)
        self.assertEqual(res_err.json()["detail"]["code"], "BAI_TIMEOUT")


if __name__ == "__main__":
    unittest.main()
