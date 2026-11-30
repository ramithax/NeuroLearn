"""SQLAlchemy models for Subject management.

A **Subject** belongs to a teacher (owner_id) and may have many PDF documents.
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, String, DateTime, ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from .database import Base

class Subject(Base):
    __tablename__ = "subjects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    owner_id = Column(UUID(as_uuid=True), nullable=False)  # teacher user id
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    documents = relationship("Document", back_populates="subject", cascade="all, delete-orphan")
    papers = relationship("Paper", back_populates="subject", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Subject {self.id} {self.name}>"
