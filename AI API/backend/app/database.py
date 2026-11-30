import logging
from collections.abc import Generator
from functools import lru_cache

from fastapi import HTTPException, status
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


@lru_cache
def _engine_for_url(database_url: str) -> Engine:
    return create_engine(database_url, pool_pre_ping=True, pool_recycle=300)


def create_database_engine():
    database_url = get_settings().database_url
    if not database_url:
        raise RuntimeError("DATABASE_URL is required for the knowledge API.")
    return _engine_for_url(database_url)


def get_db() -> Generator[Session, None, None]:
    try:
        engine = create_database_engine()
    except RuntimeError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from error
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    with session_factory() as session:
        yield session


def initialize_database() -> None:
    if not get_settings().database_url:
        return
    import app.models

    try:
        engine = create_database_engine()
        Base.metadata.create_all(bind=engine)
        if engine.dialect.name == "postgresql":
            _migrate_knowledge_document_columns(engine)
    except Exception as error:
        logger.warning("Database initialization could not complete at startup: %s", error)


def _migrate_knowledge_document_columns(engine: Engine) -> None:
    columns = {column["name"]: column for column in inspect(engine).get_columns("knowledge_documents")}
    additions = {
        "part_number": "VARCHAR(50)",
        "resource_type": "VARCHAR(16) NOT NULL DEFAULT 'resource'",
        "source_type": "VARCHAR(32)",
        "licence_status": "VARCHAR(32)",
        "storage_bucket": "VARCHAR(100)",
        "storage_path": "TEXT",
    }
    with engine.begin() as connection:
        for column_name, definition in additions.items():
            if column_name not in columns:
                connection.execute(text(
                    f"ALTER TABLE knowledge_documents ADD COLUMN {column_name} {definition}"
                ))
        pdf_column = columns.get("pdf_data")
        if pdf_column is not None and not pdf_column["nullable"]:
            connection.execute(text("ALTER TABLE knowledge_documents ALTER COLUMN pdf_data DROP NOT NULL"))
