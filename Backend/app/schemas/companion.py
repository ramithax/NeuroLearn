from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field


class CompanionSessionCreate(BaseModel):
    subject_id: str | None = Field(default=None, max_length=36)


class CompanionSessionUpdate(BaseModel):
    subject_id: str | None = Field(default=None, max_length=36)


class CompanionMessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)
    channel: Literal["text", "voice"] = "text"


class LearningGoalCreate(BaseModel):
    title: str = Field(min_length=2, max_length=240)
    subject_id: str | None = Field(default=None, max_length=36)
    target_date: date | None = None


class LearningGoalUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=240)
    subject_id: str | None = Field(default=None, max_length=36)
    target_date: date | None = None
    is_active: bool | None = None


class PrivacyPreferencesUpdate(BaseModel):
    voice_enabled: bool | None = None
    emotional_awareness_enabled: bool | None = None
    preferred_level: Literal["adaptive", "beginner", "intermediate", "advanced"] | None = None


class FocusSessionCreate(BaseModel):
    session_id: str = Field(min_length=1, max_length=36)
    mode: Literal["focus", "break"]
    planned_minutes: int = Field(ge=1, le=180)


class FocusSessionFinish(BaseModel):
    completed_minutes: int = Field(ge=0, le=180)


class DailySummaryResponse(BaseModel):
    id: str
    summary_date: date
    summary: dict
    created_at: datetime

    model_config = {"from_attributes": True}


class CompanionMemoryCreate(BaseModel):
    content: str = Field(min_length=2, max_length=500)
    category: Literal["preference", "study_plan", "struggle", "fact", "note"] = "note"
    subject_id: str | None = Field(default=None, max_length=36)
