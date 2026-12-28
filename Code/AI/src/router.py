"""Internal extraction API. Business data and order writes stay in Spring Boot."""

import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile

from src.config import Settings, get_settings
from src.models import (
    AskQuestionRequest,
    AskQuestionResponse,
    BookkeepingDraft,
    BookkeepingDraftRequest,
    ExtractedOrder,
    ParseOrderRequest,
    RagSource,
    TranscriptionResponse,
)
from src.services.bai_client import BaiClient, BaiError
from src.services.heuristic_parser import parse_order_heuristic
from src.services.rag_guardrails import check_user_question
from src.services.rag_retriever import (
    RetrievedChunk,
    get_default_retriever,
    is_related_confidence,
    is_sufficient_confidence,
)
from src.services.stt_client import SttClient, SttError

_INSUFFICIENT_ANSWER = (
    "Tài liệu hệ thống hiện có chưa đủ thông tin để trả lời chính xác câu hỏi này. "
    "Vui lòng kiểm tra thêm tài liệu chính thức hoặc liên hệ quản trị viên."
)
_GENERAL_DISCLAIMER = (
    "Câu trả lời tham khảo chung từ AI, không nằm trong tài liệu chính thức HBDT/TT88."
)


def _build_sources(candidates: list[RetrievedChunk]) -> list[RagSource]:
    return [
        RagSource(
            doc=item.chunk.doc,
            section=item.chunk.section,
            snippet=item.chunk.text[:300].strip(),
            score=round(min(1.0, max(0.0, item.conf)), 3),
        )
        for item in candidates
    ]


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


@ai_router.post("/ask", response_model=AskQuestionResponse)
async def ask_question(
    request: AskQuestionRequest, settings: Annotated[Settings, Depends(get_settings)]
) -> AskQuestionResponse:
    """Grounded RAG Q&A over system documentation, separated from /parse-order."""
    # 1. Input guardrails run before retrieval or any LLM call.
    decision = check_user_question(request.question)
    if not decision.allowed:
        return AskQuestionResponse(
            answer=decision.message or _INSUFFICIENT_ANSWER,
            sufficient_context=False,
            mode="rejected",
            reason_code=decision.reason_code,
            sources=[],
        )

    # 2. Retrieve relevant system documentation chunks.
    retriever = get_default_retriever()
    candidates, best_conf = retriever.retrieve(request.question)
    related_sources = (
        _build_sources(candidates[:3])
        if candidates and is_related_confidence(best_conf)
        else []
    )

    if not candidates or not is_sufficient_confidence(best_conf):
        return await _fallback_or_insufficient(
            request=request,
            settings=settings,
            related_sources=related_sources,
            reason_code="LOW_RETRIEVAL_CONFIDENCE",
        )

    # 3. Generate grounded answer strictly from retrieved context.
    try:
        answer, sufficient = await BaiClient(settings).answer_question(request.question, candidates)
    except BaiError as error:
        raise HTTPException(error.status_code, detail={
            "code": error.code, "message": error.message, "mode": "error"
        }) from None

    if not sufficient:
        return await _fallback_or_insufficient(
            request=request,
            settings=settings,
            related_sources=related_sources,
            reason_code="INSUFFICIENT_DOCS",
        )

    return AskQuestionResponse(
        answer=answer,
        sufficient_context=True,
        mode="pure_rag",
        reason_code="GROUNDED_ANSWER",
        sources=_build_sources(candidates),
    )


async def _fallback_or_insufficient(
    *,
    request: AskQuestionRequest,
    settings: Settings,
    related_sources: list[RagSource],
    reason_code: str,
) -> AskQuestionResponse:
    """Handle missing doc coverage consistently between strict and opt-in fallback modes."""
    if request.allow_general_fallback:
        try:
            general_answer = await BaiClient(settings).answer_general_question(request.question)
        except BaiError as error:
            raise HTTPException(error.status_code, detail={
                "code": error.code, "message": error.message, "mode": "error"
            }) from None
        return AskQuestionResponse(
            answer=general_answer,
            sufficient_context=False,
            mode="general_knowledge",
            reason_code="GENERAL_FALLBACK",
            sources=related_sources,
            disclaimer=_GENERAL_DISCLAIMER,
        )
    return AskQuestionResponse(
        answer=_INSUFFICIENT_ANSWER,
        sufficient_context=False,
        mode="insufficient",
        reason_code=reason_code,
        sources=related_sources,
    )
