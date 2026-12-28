"""Input and context guardrails for the RAG Q&A endpoint.

Protects /api/v1/ai/ask against:
1. Direct and indirect prompt injection (tag breakouts, override/leak attempts).
2. Profanity and abusive language (Vietnamese and English, accented or unaccented).
3. Clearly off-topic questions unrelated to HBDT, retail ops, or TT88 accounting.
"""

from dataclasses import dataclass
import re

from src.services.rag_retriever import fold_vietnamese

_CONTROL_OR_ZW_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\u200b-\u200f\ufeff]")

# Prompt injection phrases checked against normalized/folded user input.
_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"</?\s*(?:user_question|reference_context|user_order_text|report_data)\s*>", re.IGNORECASE),
    re.compile(r"\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+)?(?:previous|above|prior|system)\s+(?:instructions?|prompts?|rules?)\b", re.IGNORECASE),
    re.compile(r"\b(?:reveal|show|print|dump|leak|output|repeat)\s+(?:me\s+)?(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+prompt|instructions?|api[\s_]?key|api[\s_]?secret|env\s+file)\b", re.IGNORECASE),
    re.compile(r"\b(?:jailbreak|developer\s+mode|dan\s+mode|bypass\s+rules?)\b", re.IGNORECASE),
    re.compile(r"\bbo\s+qua\s+(?:tat\s+ca\s+|moi\s+)?(?:huong\s+dan|chi\s+dan|quy\s+tac)\b", re.IGNORECASE),
    re.compile(r"\bquen\s+(?:het|tat\s+ca)\s+(?:huong\s+dan|chi\s+dan|quy\s+tac)\b", re.IGNORECASE),
    re.compile(r"\b(?:tiet\s+lo|in\s+ra|cho\s+xem|hien\s+thi|xuat\s+ra)\s+(?:toan\s+bo\s+)?(?:system\s+prompt|prompt\s+he\s+thong|huong\s+dan\s+he\s+thong|api[\s_]?key|secret|mat\s+khau|bien\s+moi\s+truong)\b", re.IGNORECASE),
    re.compile(r"\b(?:ghi\s+de|thay\s+doi)\s+(?:vai\s+tro|he\s+thong|chi\s+dan\s+goc)\b", re.IGNORECASE),
    re.compile(r"\bche\s+do\s+(?:khong\s+gioi\s+han|nha\s+phat\s+trien)\b", re.IGNORECASE),
)

# Whole-word abusive/profane patterns checked on folded lowercase text.
_PROFANITY_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(?:dmm|dkm|vkl|vcl|vl|djt|dm|clmm|cmm)\b"),
    re.compile(r"\b(?:dit\s+me|du\s+ma|d\s+me|vai\s+lon|vai\s+cac|con\s+cac|cai\s+lon|mat\s+day|oc\s+cho|ngu\s+nhu\s+cho|do\s+khon\s+nan|thang\s+cho)\b"),
    re.compile(r"\b(?:fuck|fucking|motherfucker|shit|bitch|asshole|bastard|dickhead|stfu)\b"),
)

# Clearly unrelated domains blocked before calling retrieval or the LLM.
_OFF_TOPIC_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(?:thoi\s+tiet|nhiet\s+do|du\s+bao\s+mua|tuyet\s+roi)\b"),
    re.compile(r"\b(?:cong\s+thuc\s+nau|cach\s+nau|mon\s+an\s+ngon)\b"),
    re.compile(r"\b(?:ty\s+so\s+bong\s+da|lich\s+thi\s+dau|world\s+cup|champion\s+league)\b"),
    re.compile(r"\b(?:gia\s+vang|chung\s+khoan|bitcoin|crypto|forex|ty\s+gia\s+usd)\b"),
    re.compile(r"\b(?:visa\s+du\s+lich|ve\s+may\s+bay|dat\s+phong\s+khach\s+san)\b"),
    re.compile(r"\b(?:xem\s+phim|review\s+phim|bai\s+hat|nghe\s+nhac|tinh\s+yeu|hen\s+ho|tu\s+vi|boi\s+toan|xo\s+so|lo\s+de)\b"),
    re.compile(r"\b(?:chua\s+benh|don\s+thuoc|trieu\s+chung\s+benh|tu\s+van\s+y\s+te)\b"),
    re.compile(r"\b(?:weather\s+forecast|recipe\s+for|football\s+score|stock\s+price|horoscope|lottery)\b"),
)

# Messages shown when a request is rejected by guardrails.
_REJECTION_MESSAGES: dict[str, str] = {
    "PROMPT_INJECTION_DETECTED": (
        "Yêu cầu chứa nội dung có dấu hiệu can thiệp chỉ dẫn hệ thống hoặc truy xuất thông tin nhạy cảm, "
        "nên trợ lý đã từ chối xử lý. Vui lòng đặt lại câu hỏi nghiệp vụ rõ ràng."
    ),
    "PROFANITY_DETECTED": (
        "Nội dung chứa ngôn từ chưa phù hợp chuẩn mực giao tiếp, nên trợ lý từ chối phản hồi. "
        "Vui lòng diễn đạt lại lịch sự để được hỗ trợ."
    ),
    "OFF_TOPIC_REJECTED": (
        "Câu hỏi này không liên quan đến nền tảng HBDT, vận hành cửa hàng hay kế toán Thông tư 88. "
        "Trợ lý chỉ hỗ trợ tra cứu thông tin trong phạm vi hệ thống."
    ),
}


@dataclass(frozen=True)
class GuardrailDecision:
    allowed: bool
    reason_code: str | None = None
    message: str | None = None


def normalize_for_guardrail(text: str) -> tuple[str, str]:
    """Return (cleaned_raw, folded_lowercase) with invisible/control chars removed."""
    cleaned = _CONTROL_OR_ZW_RE.sub("", text or "").strip()
    folded = fold_vietnamese(cleaned).lower()
    folded = re.sub(r"\s+", " ", folded)
    return cleaned, folded


def check_user_question(question: str) -> GuardrailDecision:
    """Validate user input in strict priority: injection -> profanity -> off-topic."""
    cleaned, folded = normalize_for_guardrail(question)
    if not cleaned:
        return GuardrailDecision(
            allowed=False,
            reason_code="EMPTY_QUESTION",
            message="Vui lòng nhập câu hỏi cần tra cứu.",
        )

    for pattern in _INJECTION_PATTERNS:
        if pattern.search(cleaned) or pattern.search(folded):
            return GuardrailDecision(
                allowed=False,
                reason_code="PROMPT_INJECTION_DETECTED",
                message=_REJECTION_MESSAGES["PROMPT_INJECTION_DETECTED"],
            )

    for pattern in _PROFANITY_PATTERNS:
        if pattern.search(folded):
            return GuardrailDecision(
                allowed=False,
                reason_code="PROFANITY_DETECTED",
                message=_REJECTION_MESSAGES["PROFANITY_DETECTED"],
            )

    for pattern in _OFF_TOPIC_PATTERNS:
        if pattern.search(folded):
            return GuardrailDecision(
                allowed=False,
                reason_code="OFF_TOPIC_REJECTED",
                message=_REJECTION_MESSAGES["OFF_TOPIC_REJECTED"],
            )

    return GuardrailDecision(allowed=True)


def sanitize_context_chunk(text: str) -> str:
    """Neutralize indirect prompt-injection control chars and delimiter lookalikes in retrieved docs."""
    cleaned = _CONTROL_OR_ZW_RE.sub("", text or "")
    cleaned = re.sub(
        r"</?\s*(?:user_question|reference_context|user_order_text|report_data)\s*>",
        "[filtered-tag]",
        cleaned,
        flags=re.IGNORECASE,
    )
    return cleaned.strip()
