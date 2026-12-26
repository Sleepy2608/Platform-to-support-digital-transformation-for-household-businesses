import os
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from main import app
from src.config import Settings, get_settings
from src.models import TranscriptionResponse
from src.services.stt_client import SttClient, SttError


class SttClientTests(unittest.IsolatedAsyncioTestCase):
    settings = Settings(
        api_secret="internal-secret",
        stt_api_key="stt-secret",
        stt_model="whisper-large-v3-turbo",
        stt_base_url="https://api.example.com/v1",
        stt_language="vi",
        stt_timeout_seconds=30.0,
        stt_max_file_bytes=1024,
    )

    async def test_transcribes_vietnamese_audio_via_openai_compatible_endpoint(self):
        def handle(request: httpx.Request):
            self.assertEqual(str(request.url), "https://api.example.com/v1/audio/transcriptions")
            self.assertEqual(request.headers["Authorization"], "Bearer stt-secret")
            body_text = request.content.decode("latin1")
            self.assertIn('name="model"', body_text)
            self.assertIn("whisper-large-v3-turbo", body_text)
            self.assertIn('name="language"', body_text)
            self.assertIn("vi", body_text)
            self.assertIn('filename="voice.webm"', body_text)
            return httpx.Response(200, json={"text": "  Lấy 5 bao xi măng   cho anh Ba, ghi nợ  "})

        result = await SttClient(self.settings, httpx.MockTransport(handle)).transcribe(
            audio_bytes=b"fake-webm-audio",
            filename="../../unsafe/order.webm",
            content_type="audio/webm;codecs=opus",
            language="vi-VN",
        )
        self.assertEqual(result.text, "Lấy 5 bao xi măng cho anh Ba, ghi nợ")
        self.assertEqual(result.language, "vi")
        self.assertEqual(result.provider, "stt")

    async def test_rejects_empty_oversized_and_unsupported_audio_before_provider_call(self):
        def unexpected(_):
            self.fail("Provider must not be called for invalid audio")

        client = SttClient(self.settings, httpx.MockTransport(unexpected))

        with self.assertRaises(SttError) as empty_err:
            await client.transcribe(b"", "clip.webm", "audio/webm")
        self.assertEqual(empty_err.exception.code, "STT_EMPTY_AUDIO")
        self.assertEqual(empty_err.exception.status_code, 400)

        with self.assertRaises(SttError) as large_err:
            await client.transcribe(b"a" * 2048, "clip.webm", "audio/webm")
        self.assertEqual(large_err.exception.code, "STT_FILE_TOO_LARGE")
        self.assertEqual(large_err.exception.status_code, 413)

        with self.assertRaises(SttError) as format_err:
            await client.transcribe(b"not-audio", "note.txt", "text/plain")
        self.assertEqual(format_err.exception.code, "STT_UNSUPPORTED_FORMAT")
        self.assertEqual(format_err.exception.status_code, 400)

        with self.assertRaises(SttError) as lang_err:
            await client.transcribe(b"audio-bytes", "clip.webm", "audio/webm", language="en")
        self.assertEqual(lang_err.exception.code, "STT_UNSUPPORTED_LANGUAGE")
        self.assertEqual(lang_err.exception.status_code, 400)

    async def test_missing_stt_credentials_never_calls_provider(self):
        def unexpected(_):
            self.fail("Provider must not be called without STT credentials")

        with self.assertRaises(SttError) as err:
            await SttClient(Settings(), httpx.MockTransport(unexpected)).transcribe(
                b"audio-bytes", "clip.webm", "audio/webm"
            )
        self.assertEqual(err.exception.code, "STT_NOT_CONFIGURED")
        self.assertEqual(err.exception.status_code, 503)

    async def test_blank_transcript_reports_no_speech(self):
        transport = httpx.MockTransport(lambda _: httpx.Response(200, json={"text": "   \n  "}))
        with self.assertRaises(SttError) as err:
            await SttClient(self.settings, transport).transcribe(b"audio-bytes", "clip.webm", "audio/webm")
        self.assertEqual(err.exception.code, "STT_NO_SPEECH")
        self.assertEqual(err.exception.status_code, 422)

    async def test_provider_errors_are_sanitized(self):
        for status, code in [
            (401, "STT_AUTH_FAILED"),
            (403, "STT_AUTH_FAILED"),
            (402, "STT_QUOTA_EXCEEDED"),
            (429, "STT_QUOTA_EXCEEDED"),
            (500, "STT_REQUEST_FAILED"),
        ]:
            with self.subTest(status=status):
                transport = httpx.MockTransport(lambda _: httpx.Response(status, text="stt-secret sensitive body"))
                with self.assertRaises(SttError) as err:
                    await SttClient(self.settings, transport).transcribe(b"audio-bytes", "clip.webm", "audio/webm")
                self.assertEqual(err.exception.code, code)
                self.assertNotIn("stt-secret", err.exception.message)
                self.assertNotIn("sensitive", err.exception.message)

    async def test_timeout_does_not_retry(self):
        calls = 0

        def timeout(request):
            nonlocal calls
            calls += 1
            raise httpx.ReadTimeout("stt-secret", request=request)

        with self.assertRaises(SttError) as err:
            await SttClient(self.settings, httpx.MockTransport(timeout)).transcribe(
                b"audio-bytes", "clip.webm", "audio/webm"
            )
        self.assertEqual(err.exception.code, "STT_TIMEOUT")
        self.assertEqual(err.exception.status_code, 504)
        self.assertEqual(calls, 1)


class SttConfigTests(unittest.TestCase):
    def test_stt_settings_do_not_leak_secret_and_respect_separate_base_url(self):
        try:
            with patch("src.config.load_dotenv"), patch.dict(
                os.environ,
                {
                    "BAI_API_KEY": "bai-key",
                    "BAI_BASE_URL": "https://api.b.ai/v1",
                    "STT_BASE_URL": "https://api.groq.com/openai/v1",
                    "STT_MODEL": "whisper-large-v3-turbo",
                },
                clear=True,
            ):
                get_settings.cache_clear()
                settings = get_settings()
                # Must not accidentally send BAI key to a third-party STT base URL.
                self.assertEqual(settings.stt_api_key, "")
                self.assertEqual(settings.missing_stt_settings(), ["STT_API_KEY"])

            with patch("src.config.load_dotenv"), patch.dict(
                os.environ,
                {
                    "STT_API_KEY": "secret-stt-key",
                    "STT_MODEL": "whisper-large-v3-turbo",
                    "STT_BASE_URL": "https://api.groq.com/openai/v1",
                },
                clear=True,
            ):
                get_settings.cache_clear()
                settings = get_settings()
                self.assertEqual(settings.missing_stt_settings(), [])
                self.assertNotIn("secret-stt-key", repr(settings))
        finally:
            get_settings.cache_clear()


class SttRouterTests(unittest.TestCase):
    def setUp(self):
        app.dependency_overrides[get_settings] = lambda: Settings(
            api_secret="internal-secret",
            stt_api_key="stt-secret",
            stt_model="whisper-large-v3-turbo",
            stt_base_url="https://api.example.com/v1",
            stt_max_file_bytes=1024,
        )
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        self.client.close()

    def test_transcribe_requires_service_secret(self):
        for headers in [{}, {"X-API-Secret": "wrong-secret"}]:
            res = self.client.post(
                "/api/v1/ai/transcribe",
                headers=headers,
                files={"audio": ("voice.webm", b"audio-bytes", "audio/webm")},
            )
            self.assertEqual(res.status_code, 401)

    def test_transcribe_returns_vietnamese_text(self):
        with patch(
            "src.router.SttClient.transcribe",
            new_callable=AsyncMock,
            return_value=TranscriptionResponse(
                text="Lấy 3 thùng bia Tiger cho anh Nam",
                language="vi",
                provider="stt",
            ),
        ) as mock_transcribe:
            res = self.client.post(
                "/api/v1/ai/transcribe",
                headers={"X-API-Secret": "internal-secret"},
                files={"audio": ("voice.webm", b"audio-bytes", "audio/webm")},
                data={"language": "vi"},
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["text"], "Lấy 3 thùng bia Tiger cho anh Nam")
        self.assertEqual(res.json()["language"], "vi")
        mock_transcribe.assert_awaited_once()

    def test_stt_ready_reports_configuration_state(self):
        res = self.client.get("/api/v1/ai/stt-ready", headers={"X-API-Secret": "internal-secret"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "configured")

        app.dependency_overrides[get_settings] = lambda: Settings(api_secret="internal-secret")
        res_unconfigured = self.client.get("/api/v1/ai/stt-ready", headers={"X-API-Secret": "internal-secret"})
        self.assertEqual(res_unconfigured.status_code, 503)


if __name__ == "__main__":
    unittest.main()
