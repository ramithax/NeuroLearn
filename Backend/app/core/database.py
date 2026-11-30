from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import inspect, text
from app.core.config import settings
import logging

logger = logging.getLogger("neurolearn.database")

class Base(DeclarativeBase):
    pass

# Initialize async engine
connect_args = {}
if settings.async_database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_async_engine(
    settings.async_database_url,
    echo=False,
    connect_args=connect_args
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False
)

async def get_db():
    """Async session dependency for FastAPI routes"""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

async def init_db():
    """Create tables on startup (works with both SQLite and PostgreSQL)"""
    async with engine.begin() as conn:
        await conn.run_sync(_migrate_tuition_class_id)
        await conn.run_sync(_migrate_paper_schedule)
        await conn.run_sync(_migrate_course_documents)
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_migrate_course_material_lesson)
        await conn.run_sync(_migrate_user_role)
    logger.info("Database tables initialized successfully.")


def _migrate_user_role(connection):
    """Add the MVP account role to databases created before role support."""
    columns = {column["name"] for column in inspect(connection).get_columns("users")}
    if "role" not in columns:
        connection.execute(
            text("ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'student'")
        )


def _migrate_tuition_class_id(connection):
    inspector = inspect(connection)
    if "model_papers" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("model_papers")}
    if "tuition_class_id" not in columns:
        connection.execute(text("ALTER TABLE model_papers ADD COLUMN tuition_class_id VARCHAR(36)"))


def _migrate_paper_schedule(connection):
    inspector = inspect(connection)
    if "model_papers" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("model_papers")}
    if "available_from" not in columns:
        connection.execute(text("ALTER TABLE model_papers ADD COLUMN available_from TIMESTAMP"))
    if "due_at" not in columns:
        connection.execute(text("ALTER TABLE model_papers ADD COLUMN due_at TIMESTAMP"))


def _migrate_course_documents(connection):
    inspector = inspect(connection)
    if "course_materials" not in inspector.get_table_names():
        return
    columns = {column["name"] for column in inspector.get_columns("course_materials")}
    binary_type = "BYTEA" if connection.dialect.name == "postgresql" else "BLOB"
    if "document_data" not in columns:
        connection.execute(text(f"ALTER TABLE course_materials ADD COLUMN document_data {binary_type}"))
    if "document_text" not in columns:
        connection.execute(text("ALTER TABLE course_materials ADD COLUMN document_text TEXT"))
    if "is_published" not in columns:
        default = "TRUE" if connection.dialect.name == "postgresql" else "1"
        connection.execute(text(f"ALTER TABLE course_materials ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT {default}"))


def _migrate_course_material_lesson(connection):
    inspector = inspect(connection)
    tables = inspector.get_table_names()
    for table in ("course_materials", "model_papers"):
        if table not in tables:
            continue
        columns = {column["name"] for column in inspector.get_columns(table)}
        if "lesson_id" not in columns:
            connection.execute(text(
                f"ALTER TABLE {table} ADD COLUMN lesson_id VARCHAR(36) "
                "REFERENCES lessons(id) ON DELETE SET NULL"
            ))
