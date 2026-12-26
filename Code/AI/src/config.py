from dataclasses import dataclass, field
from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv


@dataclass(frozen=True)
class Settings:
    api_key: str = field(default="", repr=False)
    model: str = ""
    base_url: str = "https://api.b.ai/v1"
    api_secret: str = field(default="", repr=False)
    timeout_seconds: float = 25.0
    enable_heuristic_fallback: bool = True
    stt_api_key: str = field(default="", repr=False)
    stt_model: str = ""
    stt_base_url: str = "https://api.b.ai/v1"
    stt_language: str = "vi"
    stt_timeout_seconds: float = 30.0
    stt_max_file_bytes: int = 5 * 1024 * 1024

    def missing_bai_settings(self) -> list[str]:
        return [name for name, value in (("BAI_API_KEY", self.api_key),
                                         ("BAI_MODEL", self.model)) if not value.strip()]

    def missing_stt_settings(self) -> list[str]:
        return [name for name, value in (("STT_API_KEY", self.stt_api_key),
                                         ("STT_MODEL", self.stt_model)) if not value.strip()]


@lru_cache
def get_settings() -> Settings:
    load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)
    timeout = float(os.getenv("BAI_TIMEOUT_SECONDS", "25"))
    if not 1 <= timeout <= 120:
        raise ValueError("BAI_TIMEOUT_SECONDS phải nằm trong khoảng 1 đến 120.")
    stt_timeout = float(os.getenv("STT_TIMEOUT_SECONDS", "30"))
    if not 1 <= stt_timeout <= 120:
        raise ValueError("STT_TIMEOUT_SECONDS phải nằm trong khoảng 1 đến 120.")
    stt_max_bytes = int(os.getenv("STT_MAX_FILE_BYTES", str(5 * 1024 * 1024)))
    if not 1024 <= stt_max_bytes <= 25 * 1024 * 1024:
        raise ValueError("STT_MAX_FILE_BYTES phải nằm trong khoảng 1KB đến 25MB.")
    bai_api_key = os.getenv("BAI_API_KEY", "").strip()
    bai_base_url = os.getenv("BAI_BASE_URL", "https://api.b.ai/v1").strip().rstrip("/")
    stt_base_url_env = os.getenv("STT_BASE_URL", "").strip().rstrip("/")
    stt_api_key_env = os.getenv("STT_API_KEY", "").strip()
    # Reuse BAI_API_KEY only when targeting the same base URL and STT_API_KEY is omitted.
    stt_api_key = stt_api_key_env or (bai_api_key if not stt_base_url_env else "")
    return Settings(
        api_key=bai_api_key,
        model=os.getenv("BAI_MODEL", "").strip(),
        base_url=bai_base_url,
        api_secret=os.getenv("AI_SERVICE_API_SECRET", "").strip(),
        timeout_seconds=timeout,
        enable_heuristic_fallback=os.getenv("AI_ENABLE_HEURISTIC_FALLBACK", "true").strip().lower() in ("1", "true", "yes"),
        stt_api_key=stt_api_key,
        stt_model=os.getenv("STT_MODEL", "").strip(),
        stt_base_url=stt_base_url_env or bai_base_url,
        stt_language=os.getenv("STT_LANGUAGE", "vi").strip() or "vi",
        stt_timeout_seconds=stt_timeout,
        stt_max_file_bytes=stt_max_bytes,
    )
