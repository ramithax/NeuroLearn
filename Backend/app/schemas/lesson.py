from datetime import datetime

from pydantic import BaseModel, Field


class LessonCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)


class LessonUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    order_index: int | None = Field(default=None, ge=0, le=1000)


class LessonResponse(BaseModel):
    id: str
    subject_id: str
    title: str
    description: str | None
    order_index: int
    created_at: datetime
    updated_at: datetime
    resource_count: int = 0

    model_config = {"from_attributes": True}
