from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator


def _ensure_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class ModelPaperCreate(BaseModel):
    subject_id: str = Field(min_length=1, max_length=36)
    lesson_id: str | None = Field(default=None, max_length=36)
    subject_name: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    prompt: str = Field(min_length=1, max_length=2_000)
    content: str = Field(min_length=1, max_length=100_000)
    sources: list[dict] = Field(default_factory=list, max_length=50)


class ModelPaperResponse(BaseModel):
    id: str
    subject_id: str
    lesson_id: str | None = None
    subject_name: str
    title: str
    prompt: str
    content: str
    sources: list[dict]
    available_from: datetime | None = None
    due_at: datetime | None = None
    created_at: datetime

    @field_validator("available_from", "due_at", "created_at", mode="after")
    @classmethod
    def normalize_utc(cls, value: datetime | None) -> datetime | None:
        return _ensure_utc(value)

    model_config = {"from_attributes": True}


class PaperAttemptCreate(BaseModel):
    answer: str = Field(min_length=1, max_length=30_000)


class PaperAttemptResponse(BaseModel):
    id: str
    paper_id: str
    answer: str
    suggested_marking: str
    review_status: str
    teacher_feedback: str | None
    learning: dict | None = None
    final_score: float | None
    total_score: float | None
    created_at: datetime

    model_config = {"from_attributes": True}


class TeacherStudentLinkCreate(BaseModel):
    student_email: str = Field(min_length=3, max_length=255)


class PaperAttemptReview(BaseModel):
    final_score: float = Field(ge=0)
    total_score: float = Field(gt=0)
    teacher_feedback: str = Field(min_length=1, max_length=5_000)
