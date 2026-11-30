import logging
import time

from sqlalchemy.orm import sessionmaker

from app.config import get_settings
from app.database import create_database_engine, initialize_database
from app.models import KnowledgeDocument
from app.services.knowledge import process_document

logger = logging.getLogger(__name__)
POLL_INTERVAL_SECONDS = 2


def process_next_document() -> bool:
    engine = create_database_engine()
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    with session_factory() as db:
        document_id = (
            db.query(KnowledgeDocument.id)
            .filter(KnowledgeDocument.status == "queued")
            .order_by(KnowledgeDocument.created_at, KnowledgeDocument.id)
            .first()
        )
    if document_id is None:
        return False
    process_document(document_id[0])
    return True


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if not get_settings().database_url:
        raise RuntimeError("DATABASE_URL is required for the knowledge worker.")
    initialize_database()
    logger.info("Knowledge extraction worker started.")
    retry_delay = POLL_INTERVAL_SECONDS
    while True:
        try:
            if not process_next_document():
                time.sleep(POLL_INTERVAL_SECONDS)
            retry_delay = POLL_INTERVAL_SECONDS
        except Exception as error:
            err_msg = str(error).lower()
            if "server closed the connection" in err_msg or "connection" in err_msg or "broken pipe" in err_msg:
                logger.warning("Supabase pooler closed idle connection. Reconnecting in %ds...", retry_delay)
            else:
                logger.exception("Knowledge extraction job failed; the worker will continue.")
            time.sleep(retry_delay)
            retry_delay = min(retry_delay * 2, 60)


if __name__ == "__main__":
    main()
