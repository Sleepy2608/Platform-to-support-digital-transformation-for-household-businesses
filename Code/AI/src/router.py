"""Internal extraction API. Business data and order writes stay in Spring Boot."""

import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile

from src.config import Settings, get_settings
from src.models import (
    BookkeepingDraft,
    BookkeepingDraftRequest,
    ExtractedOrder,
    ParseOrderRequest,
    TranscriptionResponse,
)
from src.services.bai_client import BaiClient, BaiError
from src.services.heuristic_parser import parse_order_heuristic
from src.services.stt_client import SttClient, SttError


def require_service_secret(
    settings: Annotated[Settings, Depends(get_settings)],
    x_api_secret: Annotated[str | None, Header()] = None,
) -> None:
    if not settings.api_secret:
        raise HTTPException(503, detail={"code": "SERVICE_NOT_CONFIGURED",
                                         "message": "Chưa cấu hình AI_SERVICE_API_SECRET."})
    if not x_api_secret or not secrets.compare_digest(
        x_api_secret.encode(), settings.api_secret.encode()
    ):
        raise HTTPException(401, detail={"code": "UNAUTHORIZED",
                                         "message": "Không có quyền gọi AI service."})


ai_router = APIRouter(tags=["BAI AI"], dependencies=[Depends(require_service_secret)])


@ai_router.post("/parse-order", response_model=ExtractedOrder)
async def parse_order(
    request: ParseOrderRequest, settings: Annotated[Settings, Depends(get_settings)]
) -> ExtractedOrder:
    try:
        return await BaiClient(settings).parse_order(request.text)
    except BaiError as error:
        if settings.enable_heuristic_fallback:
            return parse_order_heuristic(request.text)
        raise HTTPException(error.status_code, detail={
            "code": error.code, "message": error.message
        }) from None


@ai_router.get("/ready")
def readiness(settings: Annotated[Settings, Depends(get_settings)]):
    """Configuration readiness only; this endpoint does not spend provider credits."""
    missing = settings.missing_bai_settings()
    if missing:
        raise HTTPException(503, detail={"code": "BAI_NOT_CONFIGURED",
                                         "message": "Thiếu cấu hình: " + ", ".join(missing)})
    return {"status": "configured", "provider": "bai", "model": settings.model,
            "stt_configured": len(settings.missing_stt_settings()) == 0,
            "live_verified": False}


@ai_router.get("/stt-ready")
def stt_readiness(settings: Annotated[Settings, Depends(get_settings)]):
    """STT configuration readiness only; this endpoint does not spend provider credits."""
    missing = settings.missing_stt_settings()
    if missing:
        raise HTTPException(503, detail={"code": "STT_NOT_CONFIGURED",
                                         "message": "Thiếu cấu hình STT: " + ", ".join(missing)})
    return {"status": "configured", "provider": "stt", "model": settings.stt_model,
            "language": settings.stt_language, "live_verified": False}


@ai_router.post("/transcribe", response_model=TranscriptionResponse)
async def transcribe_audio(
    settings: Annotated[Settings, Depends(get_settings)],
    audio: UploadFile = File(...),
    language: Annotated[str | None, Form()] = None,
) -> TranscriptionResponse:
    try:
        # Read at most max_file_bytes + 1 so oversized uploads cannot exhaust memory.
        audio_bytes = await audio.read(settings.stt_max_file_bytes + 1)
        return await SttClient(settings).transcribe(
            audio_bytes=audio_bytes,
            filename=audio.filename,
            content_type=audio.content_type,
            language=language,
        )
    except SttError as error:
        raise HTTPException(error.status_code, detail={
            "code": error.code, "message": error.message
        }) from None
    finally:
        await audio.close()


@ai_router.post("/draft-bookkeeping", response_model=BookkeepingDraft)
async def draft_bookkeeping(
    request: BookkeepingDraftRequest, settings: Annotated[Settings, Depends(get_settings)]
) -> BookkeepingDraft:
    try:
        return await BaiClient(settings).draft_bookkeeping(request.report)
    except BaiError as error:
        raise HTTPException(error.status_code, detail={
            "code": error.code, "message": error.message
        }) from None
