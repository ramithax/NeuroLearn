import hmac
import logging
import re
from datetime import datetime
from enum import Enum
from typing import Literal
from uuid import UUID, uuid4

import pymupdf
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Header, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from app.config import get_settings
from app.database import get_db
from app.models import KnowledgeChunk, KnowledgeDocument, KnowledgePage, KnowledgeTopic, utcnow
from app.schemas import (
    EvaluationCase,
    KnowledgeChunkReview,
    KnowledgePublicationRequest,
    KnowledgeSearchRequest,
    KnowledgeTopicRequest,
    RetrievalEvaluationRequest,
)
from app.services.knowledge import (
    MAX_PDF_BYTES,
    MAX_PDF_PAGES,
    MAX_PDF_SIZE_MB,
    chunk_risk_reasons,
    document_fingerprint,
    load_document_pdf,
    ocr_runtime_status,
    process_document,
    search_approved_chunks,
    upsert_topic,
)
from app.services.supabase_objects import SupabaseStorageError, delete_object, ensure_bucket_exists, upload_object

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])

Subject = Literal[
    "Accounting",
    "Business Studies",
    "Economics",
    "ICT",
    "History",
    "Geography",
    "Political Science",
    "Logic",
    "Media Studies",
    "Sinhala",
    "Tamil",
    "English",
    "Arabic",
    "Pali",
    "French",
    "Engineering Technology",
    "Bio-system Technology",
    "Science for Technology",
    "Biology",
    "Chemistry",
    "Physics",
    "Agricultural Science",
    "Combined Mathematics",
]
Level = Literal["Grade 6", "Grade 7", "Grade 8", "Grade 9", "Grade 10", "Grade 11", "A/L", "UG"]
SourceType = Literal["syllabus", "textbook", "past_paper", "marking_scheme"]
LicenceStatus = Literal["verified_open", "permission_on_file", "permission_needed", "unknown"]
SyllabusYear = Enum(
    "SyllabusYear",
    {f"year_{year}": str(year) for year in range(2000, datetime.now().year + 1)},
    type=str,
)


def authorize(x_knowledge_token: str = Header(default="")) -> None:
    expected = get_settings().knowledge_api_token
    if not expected or not hmac.compare_digest(expected, x_knowledge_token):
        # Refresh settings in case .env was modified while the server was running
        if hasattr(get_settings, "cache_clear"):
            get_settings.cache_clear()
        expected = get_settings().knowledge_api_token
    if not expected:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "KNOWLEDGE_API_TOKEN is not configured.")
    if not hmac.compare_digest(expected, x_knowledge_token):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid knowledge API token.")


def document_or_404(db: Session, source_id: str) -> KnowledgeDocument:
    try:
        UUID(source_id)
    except ValueError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge source not found.") from error
    document = db.get(KnowledgeDocument, source_id)
    if document is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge source not found.")
    return document


def document_summary(document: KnowledgeDocument) -> dict:
    return {
        "id": document.id,
        "title": document.title,
        "file_name": document.file_name,
        "subject": document.subject,
        "level": document.level,
        "medium": document.medium,
        "language": document.medium,
        "part_number": document.part_number,
        "resource_type": document.resource_type,
        "source_type": document.source_type,
        "licence_status": document.licence_status,
        "syllabus_year": document.syllabus_year,
        "status": document.status,
        "published": document.published,
        "page_count": document.page_count,
        "processed_pages": document.processed_pages,
        "error_message": document.error_message,
        "created_at": document.created_at.isoformat(),
        "modified_at": document.updated_at.isoformat(),
    }


def text_to_pdf_bytes(text: str, title: str = "") -> bytes:
    doc = pymupdf.open()
    lines = text.splitlines()
    page = doc.new_page(width=595, height=842)
    y = 60
    if title:
        page.insert_text((50, y), title, fontsize=14, fontname="helv")
        y += 30
    for line in lines:
        while len(line) > 85:
            chunk, line = line[:85], line[85:]
            if y > 790:
                page = doc.new_page(width=595, height=842)
                y = 60
            page.insert_text((50, y), chunk, fontsize=10, fontname="helv")
            y += 14
        if y > 790:
            page = doc.new_page(width=595, height=842)
            y = 60
        page.insert_text((50, y), line, fontsize=10, fontname="helv")
        y += 14
    return doc.tobytes()


class TextSourceUpload(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    text: str = Field(min_length=10, max_length=1_000_000)
    subject: Subject
    level: Level
    language: Literal["si", "en", "ta"]
    part_number: str | None = Field(default=None, max_length=50)
    resource_type: Literal["resource", "paper", "answer"] = "resource"
    source_type: SourceType = "textbook"
    licence_status: LicenceStatus = "verified_open"
    syllabus_year: str = Field(default="2026")


@router.post("/sources/text", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(authorize)])
async def upload_text_source(
    body: TextSourceUpload,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
) -> dict:
    if not body.title.strip():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Title is required.")
    pdf_data = text_to_pdf_bytes(body.text, body.title)
    with pymupdf.open(stream=pdf_data, filetype="pdf") as pdf:
        page_count = len(pdf)

    safe_filename = f"{re.sub(r'[^a-zA-Z0-9_-]', '_', body.title)[:40]}.pdf"
    normalized_part = body.part_number.strip() if body.part_number and body.part_number.strip() else None
    fingerprint = document_fingerprint(
        pdf_data,
        body.title,
        body.subject,
        body.level,
        body.language,
        body.syllabus_year,
        normalized_part,
        body.resource_type,
        body.source_type,
        body.licence_status,
    )
    existing = db.query(KnowledgeDocument).filter_by(fingerprint=fingerprint).first()
    if existing:
        if existing.status == "queued" and getattr(get_settings(), "auto_process_uploads", False):
            background_tasks.add_task(process_document, existing.id)
        return document_summary(existing)

    settings = get_settings()
    bucket = settings.knowledge_storage_bucket
    storage_path = f"sources/{uuid4().hex}/{uuid4().hex}.pdf"
    try:
        await run_in_threadpool(upload_object, bucket, storage_path, pdf_data)
    except SupabaseStorageError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error

    document = KnowledgeDocument(
        title=body.title.strip(),
        file_name=safe_filename,
        subject=body.subject,
        level=body.level,
        medium=body.language,
        part_number=normalized_part,
        resource_type=body.resource_type,
        source_type=body.source_type,
        licence_status=body.licence_status,
        syllabus_year=body.syllabus_year,
        fingerprint=fingerprint,
        status="queued",
        page_count=page_count,
        pdf_data=None,
        storage_bucket=bucket,
        storage_path=storage_path,
    )
    db.add(document)
    db.commit()
    db.refresh(document)
    if getattr(settings, "auto_process_uploads", False):
        background_tasks.add_task(process_document, document.id)
    return document_summary(document)


@router.post("/sources", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(authorize)])
async def upload_source(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(min_length=1, max_length=200),
    subject: Subject = Form(...),
    level: Level = Form(...),
    language: Literal["si", "en", "ta"] = Form(...),
    part_number: str | None = Form(default=None, max_length=50),
    resource_type: Literal["resource", "paper", "answer"] = Form(...),
    source_type: SourceType = Form(...),
    licence_status: LicenceStatus = Form(...),
    syllabus_year: SyllabusYear = Form(...),
    db: Session = Depends(get_db),
) -> dict:
    selected_language = language
    if not title.strip():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Title is required.")
    filename = file.filename or "upload.pdf"
    is_txt = filename.lower().endswith(".txt")
    is_pdf = filename.lower().endswith(".pdf")
    if not (is_pdf or is_txt):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a PDF or TXT file.")
    raw_data = await file.read(MAX_PDF_BYTES + 1)
    if len(raw_data) > MAX_PDF_BYTES:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE,
            f"Choose a PDF up to {MAX_PDF_SIZE_MB} MB.",
        )
    if is_txt:
        text_content = raw_data.decode("utf-8", errors="replace")
        pdf_data = text_to_pdf_bytes(text_content, title)
        safe_filename = filename.rsplit(".", 1)[0] + ".pdf"
    else:
        pdf_data = raw_data
        safe_filename = filename.replace("\\", "/").split("/")[-1][:255]
    try:
        with pymupdf.open(stream=pdf_data, filetype="pdf") as pdf:
            if pdf.needs_pass:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "Password-protected PDFs are not supported.")
            if not 1 <= len(pdf) <= MAX_PDF_PAGES:
                raise HTTPException(
                    status.HTTP_400_BAD_REQUEST,
                    f"Choose a PDF with 1–{MAX_PDF_PAGES} pages.",
                )
            page_count = len(pdf)
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This PDF could not be opened.") from error
    normalized_part = part_number.strip() if part_number and part_number.strip() else None
    selected_year = syllabus_year.value
    fingerprint = document_fingerprint(
        pdf_data,
        title,
        subject,
        level,
        selected_language,
        selected_year,
        normalized_part,
        resource_type,
        source_type,
        licence_status,
    )
    existing = db.query(KnowledgeDocument).filter_by(fingerprint=fingerprint).first()
    if existing:
        if existing.status == "queued" and getattr(get_settings(), "auto_process_uploads", False):
            background_tasks.add_task(process_document, existing.id)
        return document_summary(existing)
    settings = get_settings()
    bucket = settings.knowledge_storage_bucket
    storage_path = f"sources/{uuid4().hex}/{uuid4().hex}.pdf"
    try:
        await run_in_threadpool(upload_object, bucket, storage_path, pdf_data)
    except SupabaseStorageError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    document = KnowledgeDocument(
        title=title.strip(),
        file_name=safe_filename,
        subject=subject,
        level=level,
        medium=selected_language,
        part_number=normalized_part,
        resource_type=resource_type,
        source_type=source_type,
        licence_status=licence_status,
        syllabus_year=selected_year,
        fingerprint=fingerprint,
        status="queued",
        page_count=page_count,
        pdf_data=None,
        storage_bucket=bucket,
        storage_path=storage_path,
    )
    db.add(document)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        try:
            await run_in_threadpool(delete_object, bucket, storage_path)
        except SupabaseStorageError:
            logger.exception("Could not remove duplicate uploaded object %s", storage_path)
        existing = db.query(KnowledgeDocument).filter_by(fingerprint=fingerprint).first()
        if existing is None:
            raise
        return document_summary(existing)
    except SQLAlchemyError as error:
        db.rollback()
        try:
            await run_in_threadpool(delete_object, bucket, storage_path)
        except SupabaseStorageError:
            logger.exception("Could not remove unreferenced uploaded object %s", storage_path)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Could not save the source metadata to PostgreSQL.") from error
    db.refresh(document)
    if getattr(settings, "auto_process_uploads", False):
        background_tasks.add_task(process_document, document.id)
    return document_summary(document)


@router.get("/sources", dependencies=[Depends(authorize)])
def list_sources(db: Session = Depends(get_db)) -> dict:
    documents = db.query(KnowledgeDocument).order_by(KnowledgeDocument.created_at.desc()).limit(200).all()
    return {"sources": [document_summary(document) for document in documents]}


@router.get("/sources/{source_id}", dependencies=[Depends(authorize)])
def get_source(source_id: str, db: Session = Depends(get_db)) -> dict:
    return document_summary(document_or_404(db, source_id))


@router.post("/sources/{source_id}/retry", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(authorize)])
def retry_source(source_id: str, background_tasks: BackgroundTasks, db: Session = Depends(get_db)) -> dict:
    document = document_or_404(db, source_id)
    if document.status != "failed":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only failed sources can be retried.")
    db.query(KnowledgeChunk).filter_by(document_id=document.id).delete()
    db.query(KnowledgePage).filter_by(document_id=document.id).delete()
    document.status = "queued"
    document.published = False
    document.processed_pages = 0
    document.error_message = None
    db.commit()
    if getattr(get_settings(), "auto_process_uploads", False):
        background_tasks.add_task(process_document, document.id)
    return document_summary(document)


@router.post("/sources/{source_id}/process", status_code=status.HTTP_202_ACCEPTED, dependencies=[Depends(authorize)])
def process_source(source_id: str, background_tasks: BackgroundTasks, db: Session = Depends(get_db)) -> dict:
    document = document_or_404(db, source_id)
    if document.status != "queued":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only queued sources can be processed.")
    background_tasks.add_task(process_document, document.id)
    return document_summary(document)


@router.get("/sources/{source_id}/file", dependencies=[Depends(authorize)])
def get_source_file(source_id: str, db: Session = Depends(get_db)) -> Response:
    document = document_or_404(db, source_id)
    try:
        pdf_data = load_document_pdf(document)
    except SupabaseStorageError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    filename = document.file_name.replace('"', "")
    return Response(
        content=pdf_data,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"', "Cache-Control": "private, no-store"},
    )


@router.delete("/sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(authorize)])
def delete_source(source_id: str, db: Session = Depends(get_db)) -> Response:
    document = document_or_404(db, source_id)
    if document.status == "processing":
        raise HTTPException(status.HTTP_409_CONFLICT, "Wait for extraction to finish before deleting this source.")
    if document.storage_bucket and document.storage_path:
        try:
            delete_object(document.storage_bucket, document.storage_path)
        except SupabaseStorageError as error:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    db.delete(document)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/status", dependencies=[Depends(authorize)])
def knowledge_status(db: Session = Depends(get_db)) -> dict:
    settings = get_settings()
    database_ready = bool(db.execute(text("SELECT 1")).scalar())
    storage_ready = False
    storage_error = None
    try:
        ensure_bucket_exists(settings.knowledge_storage_bucket, MAX_PDF_BYTES)
        storage_ready = True
    except SupabaseStorageError as error:
        storage_error = str(error)
    ocr = ocr_runtime_status()
    return {
        "ready": database_ready and storage_ready and ocr["available"],
        "database": database_ready,
        "storage": storage_ready,
        "storage_error": storage_error,
        "ocr": ocr,
        "auto_process_uploads": getattr(settings, "auto_process_uploads", False),
        "limits": {"max_pdf_mb": MAX_PDF_SIZE_MB, "max_pages": MAX_PDF_PAGES},
    }


@router.post("/sources/{source_id}/publication", dependencies=[Depends(authorize)])
def publish_source(
    source_id: str,
    body: KnowledgePublicationRequest,
    db: Session = Depends(get_db),
) -> dict:
    document = document_or_404(db, source_id)
    if body.published and document.status != "ready":
        raise HTTPException(status.HTTP_409_CONFLICT, "Wait for extraction to finish before publishing.")
    if body.published:
        unreviewed_flags = db.query(KnowledgeChunk).filter_by(
            document_id=document.id, flagged=True, review_confirmed=False
        ).count()
        if unreviewed_flags:
            raise HTTPException(status.HTTP_409_CONFLICT, "Review all flagged chunks before publishing.")
    document.published = body.published
    db.commit()
    return document_summary(document)


@router.get("/sources/{source_id}/pages", dependencies=[Depends(authorize)])
def list_pages(source_id: str, db: Session = Depends(get_db)) -> dict:
    document = document_or_404(db, source_id)
    pages = (db.query(KnowledgePage).filter_by(document_id=document.id)
             .order_by(KnowledgePage.page_number).all())
    return {
        "source": {
            "id": document.id,
            "subject": document.subject,
            "language": document.medium,
            "part_number": document.part_number,
            "resource_type": document.resource_type,
            "source_type": document.source_type,
            "licence_status": document.licence_status,
            "modified_at": document.updated_at.isoformat(),
        },
        "pages": [{
            "page_number": page.page_number,
            "section_label": page.section_label,
            "text": page.text,
            "extraction_method": page.extraction_method,
            "ocr_confidence": page.ocr_confidence,
            "flagged": page.flagged,
            "flag_reason": page.flag_reason,
        } for page in pages],
    }


@router.get("/sources/{source_id}/pages/{page_number}/image", dependencies=[Depends(authorize)])
def get_page_image(source_id: str, page_number: int, db: Session = Depends(get_db)) -> Response:
    document = document_or_404(db, source_id)
    if not 1 <= page_number <= document.page_count:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "PDF page not found.")
    try:
        pdf_data = load_document_pdf(document)
        with pymupdf.open(stream=pdf_data, filetype="pdf") as pdf:
            page = pdf[page_number - 1]
            scale = min(2, (6_000_000 / max(page.rect.width * page.rect.height, 1)) ** 0.5)
            pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            image_data = pixmap.tobytes("png")
    except SupabaseStorageError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    except Exception as error:
        logger.exception("Could not render source page %s, page %s", source_id, page_number)
        raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Could not render the requested PDF page.") from error
    return Response(content=image_data, media_type="image/png", headers={"Cache-Control": "private, no-store"})


@router.get("/sources/{source_id}/chunks", dependencies=[Depends(authorize)])
def list_chunks(
    source_id: str,
    status_filter: str | None = None,
    flagged: bool | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> dict:
    document = document_or_404(db, source_id)
    query = db.query(KnowledgeChunk).filter_by(document_id=document.id)
    if status_filter:
        if status_filter not in {"draft", "approved", "rejected"}:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid chunk status.")
        query = query.filter(KnowledgeChunk.status == status_filter)
    if flagged is not None:
        query = query.filter(KnowledgeChunk.flagged == flagged)
    total = query.count()
    chunks = query.order_by(KnowledgeChunk.id).offset(offset).limit(limit).all()
    return {
        "total": total,
        "source": {
            "id": document.id,
            "subject": document.subject,
            "language": document.medium,
            "part_number": document.part_number,
            "resource_type": document.resource_type,
            "source_type": document.source_type,
            "licence_status": document.licence_status,
            "modified_at": document.updated_at.isoformat(),
        },
        "chunks": [{
            "id": chunk.id,
            "page_id": chunk.page_id,
            "text": chunk.text,
            "topic_code": chunk.topic_code,
            "status": chunk.status,
            "flagged": chunk.flagged,
            "flag_reason": chunk.flag_reason,
            "review_confirmed": chunk.review_confirmed,
        } for chunk in chunks],
    }


@router.patch("/chunks/{chunk_id}", dependencies=[Depends(authorize)])
def review_chunk(chunk_id: str, body: KnowledgeChunkReview, db: Session = Depends(get_db)) -> dict:
    chunk = db.get(KnowledgeChunk, chunk_id)
    if chunk is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Knowledge chunk not found.")
    document = db.get(KnowledgeDocument, chunk.document_id)
    if document.status != "ready":
        raise HTTPException(status.HTTP_409_CONFLICT, "Wait for extraction to finish before reviewing chunks.")
    if body.topic_code:
        topic = db.query(KnowledgeTopic).filter_by(subject=document.subject, topic_code=body.topic_code).first()
        if topic is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Topic code is not defined for this subject.")
    if body.status == "approved" and not body.topic_code:
        raise HTTPException(status.HTTP_409_CONFLICT, "Assign a topic before approving this chunk.")
    chunk.text = body.text.strip()
    chunk.topic_code = body.topic_code
    chunk.status = body.status
    page = db.get(KnowledgePage, chunk.page_id)
    reasons = chunk_risk_reasons(chunk.text, page, document.medium, chunk.topic_code)
    chunk.flagged = bool(reasons)
    chunk.flag_reason = ",".join(reasons) or None
    if chunk.status == "approved" and chunk.flagged and not body.review_confirmed:
        raise HTTPException(status.HTTP_409_CONFLICT, "Review the flagged chunk and set review_confirmed to approve it.")
    chunk.review_confirmed = body.review_confirmed
    document.updated_at = utcnow()
    db.commit()
    return {"id": chunk.id, "status": chunk.status, "flagged": chunk.flagged, "flag_reason": chunk.flag_reason}


@router.put("/topics", dependencies=[Depends(authorize)])
def save_topic(body: KnowledgeTopicRequest, db: Session = Depends(get_db)) -> dict:
    topic = upsert_topic(db, body.subject.strip(), body.topic_code.strip(), body.name_en.strip(),
                         body.name_si.strip(), body.parent_code)
    db.commit()
    db.refresh(topic)
    return {
        "subject": topic.subject,
        "topic_code": topic.topic_code,
        "name_en": topic.name_en,
        "name_si": topic.name_si,
        "parent_code": topic.parent_code,
    }


@router.get("/topics", dependencies=[Depends(authorize)])
def list_topics(subject: str, db: Session = Depends(get_db)) -> dict:
    topics = (db.query(KnowledgeTopic).filter_by(subject=subject)
              .order_by(KnowledgeTopic.parent_code, KnowledgeTopic.topic_code).all())
    return {"topics": [{
        "topic_code": topic.topic_code,
        "name_en": topic.name_en,
        "name_si": topic.name_si,
        "parent_code": topic.parent_code,
    } for topic in topics]}


@router.post("/search", dependencies=[Depends(authorize)])
def search(body: KnowledgeSearchRequest, db: Session = Depends(get_db)) -> dict:
    return {"passages": search_approved_chunks(db, body.query, body.subject, body.medium, body.top_k)}


def evaluate_cases(db: Session, cases: list[EvaluationCase], top_k: int) -> dict:
    hits_by_medium: dict[str, list[bool]] = {}
    for case in cases:
        passages = search_approved_chunks(db, case.query, case.subject, case.medium, top_k)
        hit = any(item["chunk_id"] == case.expected_chunk_id for item in passages)
        hits_by_medium.setdefault(case.medium, []).append(hit)
    by_medium = {
        medium: {
            "questions": len(hits),
            "hits": sum(hits),
            "top_k_hit_rate": round(sum(hits) / len(hits), 4),
        }
        for medium, hits in hits_by_medium.items()
    }
    all_hits = [hit for hits in hits_by_medium.values() for hit in hits]
    return {
        "total_questions": len(all_hits),
        "top_k": top_k,
        "top_k_hit_rate": round(sum(all_hits) / len(all_hits), 4),
        "by_medium": by_medium,
    }


@router.post("/evaluations/hit-rate", dependencies=[Depends(authorize)])
def retrieval_evaluation(body: RetrievalEvaluationRequest, db: Session = Depends(get_db)) -> dict:
    return evaluate_cases(db, body.cases, body.top_k)
