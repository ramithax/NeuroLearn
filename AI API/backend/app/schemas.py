from enum import Enum

from typing import Literal

from pydantic import BaseModel, Field


class TaskType(str, Enum):
    chat = "chat"
    complex = "complex"
    marking = "marking"
    model_paper = "model_paper"


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=8_000)
    task_type: TaskType = TaskType.chat
    provider: str | None = Field(default=None, pattern="^(mock|openai|groq|openrouter)$")
    subject: str | None = Field(default=None, max_length=100)
    medium: Literal["si", "en", "ta"] | None = None


class SourceCitation(BaseModel):
    document: str
    page: int
    excerpt: str


class ChatResponse(BaseModel):
    answer: str
    provider: str
    model: str
    task_type: TaskType
    sources: list[SourceCitation] = []


class ExplainRequest(BaseModel):
    concept: str = Field(min_length=1, max_length=2_000)
    subject: str | None = Field(default=None, max_length=100)
    medium: Literal["si", "en", "ta"] | None = None
    provider: str | None = Field(default=None, pattern="^(mock|openai|groq|openrouter)$")


class ExplainResponse(BaseModel):
    concept: str
    explanation: str
    provider: str
    model: str
    sources: list[SourceCitation] = []


class ProviderStatus(BaseModel):
    provider: str
    configured: bool
    model: str


class KnowledgeSearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2_000)
    subject: str | None = Field(default=None, max_length=100)
    medium: Literal["si", "en", "ta"] | None = None
    top_k: int = Field(default=5, ge=1, le=20)


class KnowledgeTopicRequest(BaseModel):
    subject: str = Field(min_length=1, max_length=100)
    topic_code: str = Field(min_length=1, max_length=100)
    name_en: str = Field(min_length=1, max_length=200)
    name_si: str = Field(min_length=1, max_length=200)
    parent_code: str | None = Field(default=None, max_length=100)


class KnowledgeChunkReview(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)
    topic_code: str | None = Field(default=None, max_length=100)
    status: Literal["draft", "approved", "rejected"]
    review_confirmed: bool = False


class KnowledgePublicationRequest(BaseModel):
    published: bool


class EvaluationCase(BaseModel):
    query: str = Field(min_length=1, max_length=2_000)
    expected_chunk_id: str = Field(min_length=1, max_length=36)
    medium: Literal["si", "en", "ta"]
    subject: str = Field(min_length=1, max_length=100)


class RetrievalEvaluationRequest(BaseModel):
    cases: list[EvaluationCase] = Field(min_length=1, max_length=500)
    top_k: int = Field(default=5, ge=1, le=20)
