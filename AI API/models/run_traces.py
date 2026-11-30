"""SQLAlchemy model for per‑run trace logging.

Each orchestrated learning session creates a ``RunTrace`` record that stores
the full execution history, including which LLM provider/model was used.
"""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import Column, String, DateTime, JSON, Text
from sqlalchemy.dialects.postgresql import UUID

from .database import Base  # assuming existing Base from your project

class RunTrace(Base):
    __tablename__ = "run_traces"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    attempt_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    role = Column(String, nullable=False)  # e.g., "Orchestrator", "LearningAgent"
    subject = Column(String, nullable=False)
    resource_id = Column(UUID(as_uuid=True), nullable=True)
    plan = Column(Text, nullable=True)
    tool_calls = Column(JSON, nullable=True)  # list of {name, args, duration, success}
    final_response = Column(JSON, nullable=True)
    provider = Column(String, nullable=True)  # e.g., "openai", "gemini"
    model = Column(String, nullable=True)     # human‑readable model name
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f"<RunTrace {self.id} {self.role}>"
