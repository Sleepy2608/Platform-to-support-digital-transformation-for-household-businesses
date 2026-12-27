"""Speech-to-Text client using OpenAI-compatible /audio/transcriptions endpoint."""

from pathlib import Path
from urllib.parse import urlsplit

import httpx

from src.config import Settings
from src.models import TranscriptionResponse

ALLOWED_AUDIO_MIME_TYPES: dict[str, str] = {
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/wave": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/mp4": ".mp4",
    "audio/m4a": ".m4a",
    "audio/x-m4a": ".m4a",
    "audio/flac": ".flac",
    "audio/aac": ".aac",
}

ALLOWED_AUDIO_EXTENSIONS: dict[str, str] = {
    ".webm": "audio/webm",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".mp4": "audio/mp4",
    ".m4a": "audio/mp4",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
}

ALLOWED_LANGUAGES = {"vi", "vi-vn"}


class SttError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 502):
        super().__init__(message)
        self.code, self.message, self.status_code = code, message, status_code


def _normalize_mime_type(content_type: str | None) -> str:
    if not content_type:
        return ""
    return content_type.split(";", 1)[0].strip().lower()


def _resolve_audio_format(filename: str | None, content_type: str | None) -> tuple[str, str]:
    normalized_mime = _normalize_mime_type(content_type)
    raw_name = Path(filename or "").name
    ext = Path(raw_name).suffix.lower()

    if normalized_mime in ALLOWED_AUDIO_MIME_TYPES:
        safe_ext = ext if ext in ALLOWED_AUDIO_EXTENSIONS else ALLOWED_AUDIO_MIME_TYPES[normalized_mime]
        return f"voice{safe_ext}", normalized_mime

    if (not normalized_mime or normalized_mime == "application/octet-stream") and ext in ALLOWED_AUDIO_EXTENSIONS:
        return f"voice{ext}", ALLOWED_AUDIO_EXTENSIONS[ext]

    raise SttError(
        "STT_UNSUPPORTED_FORMAT",
        "Định dạng âm thanh không được hỗ trợ. Hỗ trợ: webm, ogg, wav, mp3, m4a, mp4, flac, aac.",
        400,
    )


def _normalize_language(language: str | None, default_language: str) -> str:
    candidate = (language or default_language or "vi").strip().lower()
    if candidate in ALLOWED_LANGUAGES:
        return "vi"
    raise SttError(
        "STT_UNSUPPORTED_LANGUAGE",
        "Chỉ hỗ trợ nhận diện giọng nói tiếng Việt (vi).",
        400,
    )


class SttClient:
    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None):
        self.settings = settings
        self.transport = transport

    async def transcribe(
        self,
        audio_bytes: bytes,
        filename: str | None,
        content_type: str | None,
        language: str | None = None,
    ) -> TranscriptionResponse:
        if not audio_bytes:
            raise SttError("STT_EMPTY_AUDIO", "Bản ghi âm trống. Vui lòng thử ghi âm lại.", 400)
        if len(audio_bytes) > self.settings.stt_max_file_bytes:
            max_mb = max(1, self.settings.stt_max_file_bytes // (1024 * 1024))
            raise SttError(
                "STT_FILE_TOO_LARGE",
                f"Bản ghi âm vượt quá giới hạn {max_mb}MB. Vui lòng ghi âm ngắn hơn.",
                413,
            )

        safe_filename, normalized_mime = _resolve_audio_format(filename, content_type)
        normalized_lang = _normalize_language(language, self.settings.stt_language)

        missing = self.settings.missing_stt_settings()
        if missing:
            raise SttError(
                "STT_NOT_CONFIGURED",
                "Chưa cấu hình dịch vụ chuyển giọng nói: " + ", ".join(missing) + ".",
                503,
            )

        parsed_url = urlsplit(self.settings.stt_base_url)
        if (
            parsed_url.scheme != "https"
            or not parsed_url.hostname
            or parsed_url.username
            or parsed_url.password
            or parsed_url.query
            or parsed_url.fragment
        ):
            raise SttError("STT_CONFIG_INVALID", "STT_BASE_URL phải là URL HTTPS hợp lệ.", 503)

        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(self.settings.stt_timeout_seconds, connect=5.0),
                transport=self.transport,
                follow_redirects=False,
            ) as client:
                response = await client.post(
                    self.settings.stt_base_url + "/audio/transcriptions",
                    headers={"Authorization": "Bearer " + self.settings.stt_api_key},
                    data={
                        "model": self.settings.stt_model,
                        "language": normalized_lang,
                        "response_format": "json",
                    },
                    files={"file": (safe_filename, audio_bytes, normalized_mime)},
                )
        except httpx.TimeoutException:
            raise SttError(
                "STT_TIMEOUT",
                "Dịch vụ chuyển giọng nói phản hồi quá thời gian. Vui lòng thử lại hoặc nhập thủ công.",
                504,
            ) from None
        except httpx.RequestError:
            raise SttError(
                "STT_UNAVAILABLE",
                "Không kết nối được dịch vụ chuyển giọng nói. Vui lòng nhập thủ công.",
                503,
            ) from None

        # Never expose provider response bodies, which may contain credentials or internal metadata.
        if response.status_code in (401, 403):
            raise SttError("STT_AUTH_FAILED", "Dịch vụ chuyển giọng nói từ chối API key hoặc quyền truy cập model.", 503)

        quota_exceeded = response.status_code in (402, 429)
        if response.status_code == 400:
            try:
                body = response.json()
                error = body.get("error") if isinstance(body, dict) else None
                quota_exceeded = isinstance(error, dict) and error.get("code") == "insufficient_user_quota"
            except ValueError:
                pass
        if quota_exceeded:
            raise SttError("STT_QUOTA_EXCEEDED", "Dịch vụ chuyển giọng nói đã hết hạn mức hoặc đang giới hạn lượt gọi.", 503)
        if response.status_code != 200:
            raise SttError("STT_REQUEST_FAILED", "Không thể nhận diện giọng nói lúc này. Vui lòng thử lại hoặc nhập thủ công.", 502)

        try:
            payload = response.json()
            text = payload.get("text") if isinstance(payload, dict) else None
            if not isinstance(text, str):
                raise ValueError("Missing text")
            cleaned = " ".join(text.split())
        except (ValueError, TypeError, AttributeError):
            raise SttError("STT_INVALID_OUTPUT", "Kết quả nhận diện giọng nói không hợp lệ.", 502) from None

        if not cleaned:
            raise SttError(
                "STT_NO_SPEECH",
                "Không nghe rõ giọng nói trong bản ghi âm. Vui lòng nói rõ hơn hoặc nhập thủ công.",
                422,
            )

        if len(cleaned) > 4000:
            cleaned = cleaned[:4000].rstrip()

        return TranscriptionResponse(text=cleaned, language=normalized_lang, provider="stt")
