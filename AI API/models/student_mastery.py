"""SQLAlchemy model for student mastery tracking using spaced‑repetition.

The Revision Engine updates a row in this table after each assessment.
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, String, DateTime, Float, Integer
from sqlalchemy.dialects.postgresql import UUID

from .database import Base

class StudentMastery(Base):
    __tablename__ = "student_mastery"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    student_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    concept_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    mastery_level = Column(Integer, nullable=False, default=0)  # 0‑5 scale
    last_reviewed = Column(DateTime, nullable=True)
    next_review_due = Column(DateTime, nullable=True)
    stability = Column(Float, nullable=True)
    ease_factor = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f"<StudentMastery {self.student_id}:{self.concept_id} lvl={self.mastery_level}>"
