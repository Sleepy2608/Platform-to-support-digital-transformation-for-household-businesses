from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
Quantity = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=3,
                                    le=Decimal("999999999999999.999"))]


class ParseOrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=4000)


class ExtractedItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_name: Name
    quantity: Quantity | None
    unit: Name | None


class ExtractedOrder(BaseModel):
    model_config = ConfigDict(extra="forbid")
    intent: Literal["CREATE_ORDER", "OTHER"]
    customer_name: Name | None
    payment_type: Literal["CASH", "TRANSFER", "DEBT", "UNKNOWN"]
    items: list[ExtractedItem] = Field(max_length=20)
    ambiguities: list[Name] = Field(max_length=20)


class BookkeepingDraftRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    report: dict[str, str | int | float]


class BookkeepingDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")
    summary: str = Field(min_length=1, max_length=1000)
    observations: list[Name] = Field(max_length=10)
    warnings: list[Name] = Field(max_length=10)


class TranscriptionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    text: str = Field(min_length=1, max_length=4000)
    language: str = Field(min_length=2, max_length=16)
    provider: str = Field(min_length=1, max_length=64)


class AskQuestionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=1000)
    allow_general_fallback: bool = False


class RagSource(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    doc: Name
    section: Name
    snippet: str = Field(min_length=1, max_length=500)
    score: float = Field(ge=0.0, le=1.0)


class AskQuestionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    answer: str = Field(min_length=1, max_length=4000)
    sufficient_context: bool
    mode: Literal["pure_rag", "general_knowledge", "insufficient", "rejected", "error"]
    reason_code: str | None = Field(default=None, max_length=64)
    sources: list[RagSource] = Field(max_length=6)
    disclaimer: str | None = Field(default=None, max_length=300)
