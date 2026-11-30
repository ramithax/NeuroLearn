from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    title: Mapped[str] = mapped_column(String(200))
    file_name: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(100), index=True)
    level: Mapped[str] = mapped_column(String(50))
    medium: Mapped[str] = mapped_column(String(2), index=True)
    part_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    resource_type: Mapped[str] = mapped_column(String(16), default="resource", server_default="resource", index=True)
    source_type: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    licence_status: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    syllabus_year: Mapped[str] = mapped_column(String(20))
    fingerprint: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    status: Mapped[str] = mapped_column(String(16), default="queued", index=True)
    published: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    storage_bucket: Mapped[str | None] = mapped_column(String(100), nullable=True)
    storage_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    page_count: Mapped[int] = mapped_column(Integer, default=0)
    processed_pages: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    pdf_data: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    pages: Mapped[list["KnowledgePage"]] = relationship(back_populates="document", cascade="all, delete-orphan")
    chunks: Mapped[list["KnowledgeChunk"]] = relationship(back_populates="document", cascade="all, delete-orphan")


class KnowledgePage(Base):
    __tablename__ = "knowledge_pages"
    __table_args__ = (UniqueConstraint("document_id", "page_number"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    document_id: Mapped[str] = mapped_column(ForeignKey("knowledge_documents.id", ondelete="CASCADE"), index=True)
    page_number: Mapped[int] = mapped_column(Integer)
    section_label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    text: Mapped[str] = mapped_column(Text)
    extraction_method: Mapped[str] = mapped_column(String(16))
    ocr_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    flagged: Mapped[bool] = mapped_column(Boolean, default=False)
    flag_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    document: Mapped[KnowledgeDocument] = relationship(back_populates="pages")
    chunks: Mapped[list["KnowledgeChunk"]] = relationship(back_populates="page", cascade="all, delete-orphan")


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    document_id: Mapped[str] = mapped_column(ForeignKey("knowledge_documents.id", ondelete="CASCADE"), index=True)
    page_id: Mapped[str] = mapped_column(ForeignKey("knowledge_pages.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(Text)
    topic_code: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(16), default="draft", index=True)
    flagged: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    flag_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    review_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)

    document: Mapped[KnowledgeDocument] = relationship(back_populates="chunks")
    page: Mapped[KnowledgePage] = relationship(back_populates="chunks")


class KnowledgeTopic(Base):
    __tablename__ = "knowledge_topics"
    __table_args__ = (UniqueConstraint("subject", "topic_code"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    subject: Mapped[str] = mapped_column(String(100), index=True)
    topic_code: Mapped[str] = mapped_column(String(100))
    name_en: Mapped[str] = mapped_column(String(200))
    name_si: Mapped[str] = mapped_column(String(200))
    parent_code: Mapped[str | None] = mapped_column(String(100), nullable=True)
