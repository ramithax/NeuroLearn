import hashlib
import logging
import math
import re
import shutil
import unicodedata
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import pymupdf
from PIL import Image
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import KnowledgeChunk, KnowledgeDocument, KnowledgePage, KnowledgeTopic, utcnow
from app.services.supabase_objects import SupabaseStorageError, download_object

logger = logging.getLogger(__name__)

MAX_PDF_SIZE_MB = 100
MAX_PDF_BYTES = MAX_PDF_SIZE_MB * 1024 * 1024
MAX_PDF_PAGES = 300
MAX_EXTRACTED_CHARS = 3_000_000
CHUNK_SIZE = 1200
MIN_CHUNK_SIZE = 80
LOW_OCR_CONFIDENCE = 65
_SCRIPT_RANGES = {
    "si": (0x0D80, 0x0DFF),
    "ta": (0x0B80, 0x0BFF),
}


@dataclass(frozen=True)
class ExtractedPage:
    page_number: int
    text: str
    method: str
    confidence: float | None
    section_label: str | None


def normalize_text(text: str) -> str:
    text = unicodedata.normalize("NFC", text.replace("\x00", ""))
    return re.sub(r"[ \t]+\n", "\n", re.sub(r"\n{3,}", "\n\n", text)).strip()


def page_needs_ocr(text: str, medium: str) -> bool:
    meaningful = normalize_text(text)
    if len(meaningful) < 30 or "\ufffd" in meaningful:
        return True
    if any(unicodedata.category(char) == "Co" for char in meaningful):
        return True
    script_range = _SCRIPT_RANGES.get(medium)
    if script_range:
        has_expected_script = any(script_range[0] <= ord(char) <= script_range[1] for char in meaningful)
        has_letters = sum(unicodedata.category(char).startswith("L") for char in meaningful)
        if has_letters >= 20 and not has_expected_script:
            return True
    return False


def _ocr_page(page: pymupdf.Page, medium: str) -> tuple[str, float]:
    import pytesseract
    from pytesseract import Output

    configured_cmd = get_settings().tesseract_cmd
    candidates = [
        configured_cmd,
        shutil.which("tesseract"),
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ]
    tesseract_cmd = next((str(Path(candidate)) for candidate in candidates if candidate and Path(candidate).is_file()), None)
    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
    language = {"si": "sin+eng", "en": "eng", "ta": "tam+eng"}[medium]
    try:
        available = set(pytesseract.get_languages(config=""))
        missing = [part for part in language.split("+") if part not in available]
        if missing:
            raise RuntimeError(f"Install Tesseract language data for: {', '.join(missing)}.")
        scale = min(2.5, math.sqrt(8_000_000 / max(page.rect.width * page.rect.height, 1)))
        pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), colorspace=pymupdf.csRGB, alpha=False)
        image = Image.open(BytesIO(pixmap.tobytes("png")))
        try:
            data = pytesseract.image_to_data(
                image, lang=language, config="--oem 1 --psm 3", output_type=Output.DICT, timeout=90
            )
        finally:
            image.close()
    except pytesseract.TesseractNotFoundError as error:
        raise RuntimeError("Tesseract is not installed or TESSERACT_CMD is not configured.") from error
    except pytesseract.TesseractError as error:
        raise RuntimeError(f"Tesseract OCR failed: {error}") from error

    words = []
    confidences = []
    for word, value in zip(data["text"], data["conf"]):
        if word.strip():
            words.append(word)
            try:
                confidence = float(value)
            except (TypeError, ValueError):
                continue
            if confidence >= 0:
                confidences.append(confidence)
    confidence = sum(confidences) / len(confidences) if confidences else 0.0
    return normalize_text(" ".join(words)), confidence


def ocr_runtime_status() -> dict:
    import pytesseract

    configured_cmd = get_settings().tesseract_cmd
    candidates = [
        configured_cmd,
        shutil.which("tesseract"),
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ]
    command = next((str(Path(candidate)) for candidate in candidates if candidate and Path(candidate).is_file()), None)
    if command:
        pytesseract.pytesseract.tesseract_cmd = command
    try:
        languages = sorted(pytesseract.get_languages(config=""))
        return {"available": True, "languages": languages}
    except pytesseract.TesseractNotFoundError:
        return {"available": False, "languages": []}


def _section_label(text: str) -> str | None:
    for line in text.splitlines():
        candidate = line.strip()
        if 2 <= len(candidate) <= 120 and (candidate.isupper() or re.match(r"^(?:\d+(?:\.\d+)*|[A-Z])[\).:\s]", candidate)):
            return candidate
    return None


def extract_pdf(pdf_data: bytes, medium: str) -> list[ExtractedPage]:
    if not pdf_data.startswith(b"%PDF-") or len(pdf_data) > MAX_PDF_BYTES:
        raise ValueError(f"Choose a valid PDF up to {MAX_PDF_SIZE_MB} MB.")
    extracted = []
    total_chars = 0
    try:
        with pymupdf.open(stream=pdf_data, filetype="pdf") as pdf:
            if pdf.needs_pass:
                raise ValueError("Password-protected PDFs are not supported. Upload an unlocked copy.")
            if not 1 <= len(pdf) <= MAX_PDF_PAGES:
                raise ValueError(f"Choose a PDF with 1–{MAX_PDF_PAGES} pages.")
            for index, page in enumerate(pdf, start=1):
                text = normalize_text(page.get_text("text", sort=True))
                if page_needs_ocr(text, medium):
                    text, confidence = _ocr_page(page, medium)
                    method = "ocr"
                else:
                    confidence, method = None, "text"
                total_chars += len(text)
                if total_chars > MAX_EXTRACTED_CHARS:
                    raise ValueError("Extracted text exceeds 3 million characters. Split the PDF into smaller files.")
                extracted.append(ExtractedPage(index, text, method, confidence, _section_label(text)))
    except (ValueError, RuntimeError):
        raise
    except Exception as error:
        raise ValueError("This PDF could not be opened or extracted.") from error
    return extracted


def split_chunks(text: str, size: int = CHUNK_SIZE):
    paragraphs = []
    current_lines = []

    def flush_paragraph():
        if current_lines:
            paragraphs.append(" ".join(current_lines).strip())
            current_lines.clear()

    for line in text.splitlines():
        candidate = line.strip()
        if not candidate:
            flush_paragraph()
            continue
        is_heading = len(candidate) <= 120 and (
            candidate.isupper() or re.match(r"^(?:\d+(?:\.\d+)*|[A-Z])[\).:\s]", candidate)
        )
        if is_heading and current_lines:
            flush_paragraph()
        current_lines.append(candidate)
    flush_paragraph()

    pending = ""
    for paragraph in paragraphs:
        while len(paragraph) > size:
            split_at = paragraph.rfind(" ", size // 2, size)
            if split_at < 1:
                split_at = size
            piece, paragraph = paragraph[:split_at].strip(), paragraph[split_at:].strip()
            if pending:
                yield f"{pending}\n{piece}"
                pending = ""
            else:
                yield piece
        if pending and len(pending) + len(paragraph) + 1 > size:
            yield pending
            pending = paragraph
        else:
            pending = f"{pending}\n{paragraph}".strip()
    if pending:
        yield pending


def chunk_risk_reasons(text: str, page: KnowledgePage, medium: str, topic_code: str | None = None) -> list[str]:
    reasons = []
    if len(text.strip()) < MIN_CHUNK_SIZE:
        reasons.append("short_text")
    if page.extraction_method == "ocr" and (page.ocr_confidence or 0) < LOW_OCR_CONFIDENCE:
        reasons.append("low_ocr_confidence")
    script_range = _SCRIPT_RANGES.get(medium)
    if "\ufffd" in text or (
        script_range
        and sum(unicodedata.category(char).startswith("L") for char in text) >= 20
        and not any(script_range[0] <= ord(char) <= script_range[1] for char in text)
    ):
        reasons.append("garbled_unicode")
    if not topic_code:
        reasons.append("missing_topic")
    return reasons


def load_document_pdf(document: KnowledgeDocument) -> bytes:
    if document.pdf_data is not None:
        return document.pdf_data
    if document.storage_bucket and document.storage_path:
        return download_object(document.storage_bucket, document.storage_path)
    raise RuntimeError("The PDF source is missing from both the database and Supabase Storage.")


def process_document(document_id: str) -> None:
    from app.database import create_database_engine

    engine = create_database_engine()
    from sqlalchemy.orm import sessionmaker

    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    with session_factory() as db:
        claimed = db.execute(
            update(KnowledgeDocument)
            .where(KnowledgeDocument.id == document_id, KnowledgeDocument.status == "queued")
            .values(status="processing", error_message=None, updated_at=utcnow())
        ).rowcount
        if not claimed:
            return
        document = db.get(KnowledgeDocument, document_id)
        medium = document.medium
        pdf_data = document.pdf_data
        storage_bucket, storage_path = document.storage_bucket, document.storage_path
        db.commit()
    try:
        if pdf_data is None:
            if not storage_bucket or not storage_path:
                raise RuntimeError("The queued source does not have a PDF or Supabase Storage path.")
            try:
                pdf_data = download_object(storage_bucket, storage_path)
            except SupabaseStorageError as error:
                raise RuntimeError(str(error)) from error
        pages = extract_pdf(pdf_data, medium)
        with session_factory() as db:
            document = db.get(KnowledgeDocument, document_id)
            if not document or document.status != "processing":
                return
            db.query(KnowledgeChunk).filter_by(document_id=document_id).delete()
            db.query(KnowledgePage).filter_by(document_id=document_id).delete()
            for result in pages:
                page = KnowledgePage(
                    document_id=document_id,
                    page_number=result.page_number,
                    section_label=result.section_label,
                    text=result.text,
                    extraction_method=result.method,
                    ocr_confidence=result.confidence,
                    flagged=not result.text or (result.confidence is not None and result.confidence < LOW_OCR_CONFIDENCE),
                    flag_reason="no_text" if not result.text else (
                        "low_ocr_confidence" if result.confidence is not None and result.confidence < LOW_OCR_CONFIDENCE else None
                    ),
                )
                db.add(page)
                db.flush()
                for chunk_text in split_chunks(result.text):
                    reasons = chunk_risk_reasons(chunk_text, page, medium)
                    db.add(KnowledgeChunk(
                        document_id=document_id,
                        page_id=page.id,
                        text=chunk_text,
                        status="draft",
                        flagged=bool(reasons),
                        flag_reason=",".join(reasons) or None,
                    ))
                document.processed_pages = result.page_number
            if not any(result.text for result in pages):
                raise ValueError("No text was recognized. Check PDF quality or install the required Tesseract language data.")
            document.status = "ready"
            db.commit()
    except Exception as error:
        logger.exception("Knowledge extraction failed for document %s", document_id)
        with session_factory() as db:
            document = db.get(KnowledgeDocument, document_id)
            if document:
                document.status = "failed"
                document.error_message = str(error)[:500]
                db.commit()
        raise


def search_approved_chunks(db: Session, query: str, subject: str | None, medium: str | None, top_k: int):
    tokens = list(dict.fromkeys(re.findall(r"[\w\u0D80-\u0DFF\u0B80-\u0BFF]+", unicodedata.normalize("NFC", query).casefold())))[:12]
    if not tokens:
        return []
    rows = (db.query(KnowledgeChunk, KnowledgePage, KnowledgeDocument)
            .join(KnowledgePage, KnowledgePage.id == KnowledgeChunk.page_id)
            .join(KnowledgeDocument, KnowledgeDocument.id == KnowledgeChunk.document_id)
            .filter(
                KnowledgeChunk.status == "approved",
                KnowledgeDocument.status == "ready",
                KnowledgeDocument.published.is_(True),
            )
            .order_by(KnowledgeChunk.id)
            .limit(5000).all())
    ranked = []
    for chunk, page, document in rows:
        if subject and document.subject.casefold() != subject.casefold():
            continue
        if medium and document.medium != medium:
            continue
        normalized = unicodedata.normalize("NFC", chunk.text.casefold())
        score = sum(1 + math.log(1 + normalized.count(token)) for token in tokens if token in normalized)
        if score:
            ranked.append((score / math.sqrt(max(len(normalized), 100)), {
                "chunk_id": chunk.id,
                "source_id": document.id,
                "source_title": document.title,
                "page": page.page_number,
                "section": page.section_label,
                "text": chunk.text,
                "subject": document.subject,
                "medium": document.medium,
                "language": document.medium,
                "part_number": document.part_number,
                "resource_type": document.resource_type,
                "source_type": document.source_type,
                "licence_status": document.licence_status,
                "modified_at": document.updated_at.isoformat(),
                "topic_code": chunk.topic_code,
            }))
    ranked.sort(key=lambda result: result[0], reverse=True)
    return [{"score": round(score, 5), **item} for score, item in ranked[:top_k]]


def search_subject_chunks(db: Session, query: str, subject: str | None, medium: str | None, top_k: int):
    tokens = list(dict.fromkeys(re.findall(r"[\w\u0D80-\u0DFF\u0B80-\u0BFF]+", unicodedata.normalize("NFC", query).casefold())))[:12] if query else []
    rows = (db.query(KnowledgeChunk, KnowledgePage, KnowledgeDocument)
            .join(KnowledgePage, KnowledgePage.id == KnowledgeChunk.page_id)
            .join(KnowledgeDocument, KnowledgeDocument.id == KnowledgeChunk.document_id)
            .filter(
                KnowledgeDocument.status == "ready",
            )
            .order_by(KnowledgeChunk.id)
            .limit(5000).all())
    ranked = []
    for chunk, page, document in rows:
        if subject and document.subject.casefold() != subject.casefold():
            continue
        normalized = unicodedata.normalize("NFC", chunk.text.casefold())
        score = sum(1 + math.log(1 + normalized.count(token)) for token in tokens if token in normalized) if tokens else 0
        if score:
            ranked.append((score / math.sqrt(max(len(normalized), 100)), {
                "chunk_id": chunk.id,
                "source_id": document.id,
                "source_title": document.title,
                "page": page.page_number,
                "section": page.section_label,
                "text": chunk.text,
                "subject": document.subject,
                "medium": document.medium,
                "language": document.medium,
                "part_number": document.part_number,
                "resource_type": document.resource_type,
                "source_type": document.source_type,
                "licence_status": document.licence_status,
                "modified_at": document.updated_at.isoformat(),
                "topic_code": chunk.topic_code,
            }))
    if not ranked and subject:
        for chunk, page, document in rows:
            if document.subject.casefold() == subject.casefold():
                ranked.append((1.0, {
                    "chunk_id": chunk.id,
                    "source_id": document.id,
                    "source_title": document.title,
                    "page": page.page_number,
                    "section": page.section_label,
                    "text": chunk.text,
                    "subject": document.subject,
                    "medium": document.medium,
                    "language": document.medium,
                    "part_number": document.part_number,
                    "resource_type": document.resource_type,
                    "source_type": document.source_type,
                    "licence_status": document.licence_status,
                    "modified_at": document.updated_at.isoformat(),
                    "topic_code": chunk.topic_code,
                }))
                if len(ranked) >= top_k:
                    break
    ranked.sort(key=lambda result: result[0], reverse=True)
    return [{"score": round(score, 5), **item} for score, item in ranked[:top_k]]


def document_fingerprint(
    pdf_data: bytes,
    title: str,
    subject: str,
    level: str,
    medium: str,
    syllabus_year: str,
    part_number: str | None = None,
    resource_type: str = "resource",
    source_type: str | None = None,
    licence_status: str | None = None,
) -> str:
    metadata_values = [
        title.strip(),
        subject.strip(),
        level.strip(),
        medium,
        syllabus_year.strip(),
    ]
    if part_number or resource_type != "resource":
        metadata_values.extend((part_number or "", resource_type))
    if source_type or licence_status:
        metadata_values.extend((source_type or "", licence_status or ""))
    metadata = "\0".join(metadata_values)
    return hashlib.sha256(metadata.encode("utf-8") + b"\0" + pdf_data).hexdigest()


def upsert_topic(db: Session, subject: str, topic_code: str, name_en: str, name_si: str, parent_code: str | None):
    topic = db.query(KnowledgeTopic).filter_by(subject=subject, topic_code=topic_code).first()
    if topic is None:
        topic = KnowledgeTopic(subject=subject, topic_code=topic_code, name_en=name_en, name_si=name_si, parent_code=parent_code)
        db.add(topic)
    else:
        topic.name_en, topic.name_si, topic.parent_code = name_en, name_si, parent_code
    return topic
