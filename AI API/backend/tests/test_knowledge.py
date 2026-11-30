import hashlib

import pymupdf
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.api import create_app
from app.database import Base
from app.models import KnowledgeChunk, KnowledgeDocument, KnowledgePage, KnowledgeTopic
from app.services.knowledge import document_fingerprint, extract_pdf, page_needs_ocr, search_approved_chunks, split_chunks
from app.worker import process_next_document


def make_pdf(text: str | None = None) -> bytes:
    pdf = pymupdf.open()
    page = pdf.new_page()
    if text:
        page.insert_text((72, 72), text)
    content = pdf.tobytes()
    pdf.close()
    return content


def test_extract_pdf_prefers_a_usable_text_layer(monkeypatch):
    text = "Chemistry lesson " + "with useful extracted text. " * 8
    monkeypatch.setattr("app.services.knowledge._ocr_page", lambda *_: (_ for _ in ()).throw(AssertionError("OCR should not run")))

    pages = extract_pdf(make_pdf(text), "en")

    assert len(pages) == 1
    assert pages[0].method == "text"
    assert "Chemistry lesson" in pages[0].text


def test_extract_pdf_uses_ocr_for_an_image_only_page(monkeypatch):
    monkeypatch.setattr("app.services.knowledge._ocr_page", lambda *_: ("Recognized scanned text", 82.0))

    pages = extract_pdf(make_pdf(), "en")

    assert pages[0].method == "ocr"
    assert pages[0].confidence == 82.0
    assert pages[0].text == "Recognized scanned text"


def test_sinhala_legacy_font_text_is_sent_to_ocr():
    legacy_text = "A" * 50

    assert page_needs_ocr(legacy_text, "si")


def test_split_chunks_preserves_paragraph_content():
    text = "First section. " * 100 + "\n\nSecond section. " * 100

    chunks = list(split_chunks(text, size=120))

    assert len(chunks) > 2
    assert all(len(chunk) <= 120 for chunk in chunks)
    assert "First section." in " ".join(chunks)
    assert "Second section." in " ".join(chunks)


def test_document_fingerprint_keeps_existing_default_resource_ids_compatible():
    pdf_data = b"%PDF-test"
    legacy_metadata = "\0".join(("Chemistry", "Chemistry", "A/L", "en", "2026"))
    legacy_fingerprint = hashlib.sha256(legacy_metadata.encode() + b"\0" + pdf_data).hexdigest()

    assert document_fingerprint(pdf_data, "Chemistry", "Chemistry", "A/L", "en", "2026") == legacy_fingerprint
    assert document_fingerprint(
        pdf_data, "Chemistry", "Chemistry", "A/L", "en", "2026", "Paper II", "paper"
    ) != legacy_fingerprint


def test_search_returns_only_approved_chunks_with_source_pages():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        document = KnowledgeDocument(
            title="Chemistry",
            file_name="chemistry.pdf",
            subject="Chemistry",
            level="A/L",
            medium="en",
            syllabus_year="2026",
            fingerprint="a" * 64,
            status="ready",
            page_count=1,
            pdf_data=b"%PDF-",
        )
        db.add(document)
        db.flush()
        page = KnowledgePage(
            document_id=document.id,
            page_number=3,
            text="Approved reaction passage",
            extraction_method="text",
        )
        db.add(page)
        db.flush()
        approved = KnowledgeChunk(
            document_id=document.id,
            page_id=page.id,
            text="The reaction rate increases as temperature rises.",
            topic_code="KINETICS",
            status="approved",
            flagged=False,
        )
        draft = KnowledgeChunk(
            document_id=document.id,
            page_id=page.id,
            text="The reaction rate increases for a draft passage.",
            topic_code="KINETICS",
            status="draft",
            flagged=False,
        )
        db.add_all([approved, draft])
        db.commit()

        assert search_approved_chunks(db, "reaction rate", "Chemistry", "en", 5) == []
        document.published = True
        db.commit()
        passages = search_approved_chunks(db, "reaction rate", "Chemistry", "en", 5)

    assert [passage["chunk_id"] for passage in passages] == [approved.id]
    assert passages[0]["page"] == 3


def test_process_document_persists_pages_and_flags_unreviewed_chunks(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool)
    Base.metadata.create_all(engine)
    pdf_data = make_pdf("Chemistry section\n" + "A useful chemistry explanation. " * 12)
    with Session(engine) as db:
        document = KnowledgeDocument(
            title="Chemistry",
            file_name="chemistry.pdf",
            subject="Chemistry",
            level="A/L",
            medium="en",
            syllabus_year="2026",
            fingerprint="b" * 64,
            status="queued",
            page_count=1,
            pdf_data=pdf_data,
        )
        db.add(document)
        db.commit()
        document_id = document.id
    monkeypatch.setattr("app.database.create_database_engine", lambda: engine)
    monkeypatch.setattr("app.worker.create_database_engine", lambda: engine)

    assert process_next_document()

    with Session(engine) as db:
        stored = db.get(KnowledgeDocument, document_id)
        chunks = db.query(KnowledgeChunk).filter_by(document_id=document_id).all()
        assert stored.status == "ready"
        assert stored.processed_pages == 1
        assert len(chunks) == 1
        assert chunks[0].status == "draft"
        assert chunks[0].flagged
        assert "missing_topic" in chunks[0].flag_reason


def test_source_upload_review_and_publication_flow(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    uploaded_objects = []

    def override_get_db():
        with session_factory() as db:
            yield db

    settings = type("Settings", (), {
        "knowledge_api_token": "test-token",
        "knowledge_storage_bucket": "knowledge-sources",
        "auto_process_uploads": False,
    })()
    monkeypatch.setattr("app.knowledge_api.get_settings", lambda: settings)
    monkeypatch.setattr(
        "app.knowledge_api.upload_object",
        lambda bucket, path, content: uploaded_objects.append((bucket, path, content)),
    )
    monkeypatch.setattr("app.knowledge_api.delete_object", lambda *_: None)
    app = create_app()
    from app.database import get_db

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)
    pdf_data = make_pdf("Chemistry " + "course content. " * 8)
    form = {
        "title": "Chemistry",
        "subject": "Chemistry",
        "level": "A/L",
        "language": "en",
        "part_number": "Paper II",
        "resource_type": "paper",
        "source_type": "past_paper",
        "licence_status": "permission_on_file",
        "syllabus_year": "2026",
    }

    unauthorized = client.post(
        "/api/knowledge/sources",
        data=form,
        files={"file": ("chemistry.pdf", pdf_data, "application/pdf")},
    )
    with monkeypatch.context() as size_limit:
        size_limit.setattr("app.knowledge_api.MAX_PDF_BYTES", 8)
        oversized = client.post(
            "/api/knowledge/sources",
            headers={"X-Knowledge-Token": "test-token"},
            data=form,
            files={"file": ("chemistry.pdf", pdf_data, "application/pdf")},
        )
    accepted = client.post(
        "/api/knowledge/sources",
        headers={"X-Knowledge-Token": "test-token"},
        data=form,
        files={"file": ("chemistry.pdf", pdf_data, "application/pdf")},
    )
    missing_metadata = client.post(
        "/api/knowledge/sources",
        headers={"X-Knowledge-Token": "test-token"},
        data={key: value for key, value in form.items() if key != "licence_status"},
        files={"file": ("chemistry.pdf", pdf_data, "application/pdf")},
    )
    invalid_subject = client.post(
        "/api/knowledge/sources",
        headers={"X-Knowledge-Token": "test-token"},
        data={**form, "subject": "Other"},
        files={"file": ("chemistry.pdf", pdf_data, "application/pdf")},
    )
    source_id = accepted.json()["id"]
    source_details = client.get(
        f"/api/knowledge/sources/{source_id}",
        headers={"X-Knowledge-Token": "test-token"},
    ).json()
    with Session(engine) as db:
        document = db.get(KnowledgeDocument, source_id)
        assert document.pdf_data is None
        assert document.storage_bucket == "knowledge-sources"
        assert document.storage_path == uploaded_objects[0][1]
        assert document.resource_type == "paper"
        assert document.part_number == "Paper II"
        assert document.source_type == "past_paper"
        assert document.licence_status == "permission_on_file"
        document.status = "ready"
        page = KnowledgePage(
            document_id=source_id,
            page_number=1,
            text="A reaction passage.",
            extraction_method="ocr",
            ocr_confidence=40,
            flagged=True,
            flag_reason="low_ocr_confidence",
        )
        db.add(page)
        db.flush()
        chunk = KnowledgeChunk(
            document_id=source_id,
            page_id=page.id,
            text="The reaction rate increases as temperature rises. " * 3,
            status="draft",
            flagged=True,
            flag_reason="low_ocr_confidence,missing_topic",
        )
        db.add(chunk)
        db.add(KnowledgeTopic(
            subject="Chemistry",
            topic_code="KINETICS",
            name_en="Reaction rates",
            name_si="ප්‍රතික්‍රියා වේග",
        ))
        db.commit()
        chunk_id = chunk.id

    headers = {"X-Knowledge-Token": "test-token"}
    blocked_publish = client.post(
        f"/api/knowledge/sources/{source_id}/publication",
        headers=headers,
        json={"published": True},
    )
    reviewed = client.patch(
        f"/api/knowledge/chunks/{chunk_id}",
        headers=headers,
        json={
            "text": "The reaction rate increases as temperature rises. " * 3,
            "topic_code": "KINETICS",
            "status": "approved",
            "review_confirmed": True,
        },
    )
    published = client.post(
        f"/api/knowledge/sources/{source_id}/publication",
        headers=headers,
        json={"published": True},
    )
    listed_chunks = client.get(
        f"/api/knowledge/sources/{source_id}/chunks",
        headers=headers,
    )
    extracted_pages = client.get(
        f"/api/knowledge/sources/{source_id}/pages",
        headers=headers,
    )
    search = client.post(
        "/api/knowledge/search",
        headers=headers,
        json={"query": "reaction rate", "subject": "Chemistry", "medium": "en"},
    )
    chat = client.post(
        "/api/chat",
        json={"question": "reaction rate", "subject": "Chemistry", "medium": "en", "provider": "mock"},
    )
    explain = client.post(
        "/api/explain",
        json={"concept": "reaction rate", "subject": "Chemistry", "medium": "en", "provider": "mock"},
    )
    app.dependency_overrides.clear()
    engine.dispose()

    assert unauthorized.status_code == 401
    assert oversized.status_code == 413
    assert "100 MB" in oversized.json()["detail"]
    assert accepted.status_code == 202
    assert missing_metadata.status_code == 422
    assert invalid_subject.status_code == 422
    assert accepted.json()["status"] == "queued"
    assert accepted.json()["page_count"] == 1
    assert accepted.json()["language"] == "en"
    assert accepted.json()["part_number"] == "Paper II"
    assert accepted.json()["resource_type"] == "paper"
    assert accepted.json()["source_type"] == "past_paper"
    assert accepted.json()["licence_status"] == "permission_on_file"
    assert accepted.json()["modified_at"]
    assert uploaded_objects[0][2] == pdf_data
    assert source_details["language"] == "en"
    assert source_details["resource_type"] == "paper"
    assert source_details["part_number"] == "Paper II"
    assert source_details["source_type"] == "past_paper"
    assert source_details["licence_status"] == "permission_on_file"
    assert blocked_publish.status_code == 409
    assert reviewed.status_code == 200
    assert reviewed.json()["flagged"] is True
    assert published.status_code == 200
    assert published.json()["published"] is True
    assert listed_chunks.status_code == 200
    assert listed_chunks.json()["source"]["language"] == "en"
    assert listed_chunks.json()["source"]["part_number"] == "Paper II"
    assert listed_chunks.json()["source"]["resource_type"] == "paper"
    assert listed_chunks.json()["source"]["source_type"] == "past_paper"
    assert listed_chunks.json()["source"]["licence_status"] == "permission_on_file"
    assert extracted_pages.status_code == 200
    assert extracted_pages.json()["source"]["language"] == "en"
    assert extracted_pages.json()["source"]["part_number"] == "Paper II"
    assert extracted_pages.json()["source"]["resource_type"] == "paper"
    assert extracted_pages.json()["source"]["source_type"] == "past_paper"
    assert extracted_pages.json()["source"]["licence_status"] == "permission_on_file"
    assert extracted_pages.json()["pages"][0]["text"] == "A reaction passage."
    assert search.status_code == 200
    assert search.json()["passages"][0]["page"] == 1
    assert search.json()["passages"][0]["source_id"] == source_id
    assert search.json()["passages"][0]["resource_type"] == "paper"
    assert search.json()["passages"][0]["source_type"] == "past_paper"
    assert search.json()["passages"][0]["licence_status"] == "permission_on_file"
    assert chat.status_code == 200
    assert len(chat.json()["sources"]) == 1
    assert chat.json()["sources"][0]["document"] == "Chemistry"
    assert "reaction rate" in chat.json()["answer"].lower()
    assert explain.status_code == 200
    assert len(explain.json()["sources"]) == 1
    assert explain.json()["concept"] == "reaction rate"
    assert "reaction rate increases" in explain.json()["explanation"].lower()


def test_supabase_storage_object_requests_use_service_role_credentials(monkeypatch):
    from app.services import supabase_objects

    settings = type("Settings", (), {
        "supabase_url": "https://example.supabase.co/",
        "supabase_service_role_key": "test-service-role",
    })()
    calls = []

    class Response:
        is_success = True
        status_code = 200
        content = b"test-pdf-bytes"

    def fake_request(method, url, headers, timeout, **kwargs):
        calls.append((method, url, headers, timeout, kwargs))
        return Response()

    monkeypatch.setattr(supabase_objects, "get_settings", lambda: settings)
    monkeypatch.setattr(supabase_objects.httpx, "request", fake_request)

    supabase_objects.upload_object("knowledge-sources", "sources/test/file.pdf", b"%PDF-")

    assert calls[0][0] == "POST"
    assert calls[0][1] == "https://example.supabase.co/storage/v1/object/knowledge-sources/sources/test/file.pdf"
    assert calls[0][2]["Authorization"] == "Bearer test-service-role"
    assert calls[0][2]["x-upsert"] == "false"
    assert calls[0][4]["content"] == b"%PDF-"

    assert supabase_objects.download_object("knowledge-sources", "sources/test/file.pdf") == b"test-pdf-bytes"
    assert calls[1][0] == "GET"
