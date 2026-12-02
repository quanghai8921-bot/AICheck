import json
from enum import StrEnum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AIRiskFlag(StrEnum):
    SAFE = "SAFE"
    SUSPECTED = "SUSPECTED"
    FLAGGED = "FLAGGED"

    @classmethod
    def from_raw(
        cls,
        value: Any,
        fallback: "AIRiskFlag | None" = None,
    ) -> "AIRiskFlag":
        default = fallback if fallback is not None else cls.SUSPECTED
        if isinstance(value, cls):
            return value
        if isinstance(value, str):
            try:
                return cls(value.strip().upper())
            except ValueError:
                return default
        return default


# --- Schema dùng chung cho Agent 1 Output và bảng Stylometry (4 cột JSONB) ---
class StylometryItem(BaseModel):
    comment: str = Field(description="Lời nhận xét chi tiết bằng tiếng Việt")
    evidence: list[str] = Field(
        default_factory=list,
        description="Các trích dẫn minh chứng trong bài",
    )


class StylometryData(BaseModel):
    vocabulary: StylometryItem
    grammar: StylometryItem
    mistake: StylometryItem
    express: StylometryItem


class PreviousStylometry(BaseModel):
    vocabulary: dict[str, Any] | str | None = None
    grammar: dict[str, Any] | str | None = None
    mistake: dict[str, Any] | str | None = None
    express: dict[str, Any] | str | None = None

    @field_validator("vocabulary", "grammar", "mistake", "express", mode="before")
    @classmethod
    def _parse_json_string(cls, value: Any) -> Any:
        if isinstance(value, str):
            try:
                return json.loads(value)
            except json.JSONDecodeError:
                return value
        return value


# --- Schema nhận từ RabbitMQ ---
class SubmissionMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")

    answerId: str
    content: str
    isFirstSubmission: bool = True
    previousStylometry: PreviousStylometry | None = None


# --- Schema gửi Callback về Spring Boot ---
class AIReportCallbackPayload(BaseModel):
    stylometry: StylometryData
    perplexity: str
    burstiness: str
    statusFlag: AIRiskFlag

    @field_validator("statusFlag", mode="before")
    @classmethod
    def _validate_status_flag(cls, value: Any) -> AIRiskFlag:
        return AIRiskFlag.from_raw(value)
