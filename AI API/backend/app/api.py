import logging
import json
import re
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.openapi.docs import get_swagger_ui_html, get_swagger_ui_oauth2_redirect_html
from fastapi.openapi.utils import get_openapi
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from swagger_ui_bundle import swagger_ui_path

from app.config import get_settings
from app.database import get_db, initialize_database
from app.knowledge_api import authorize, router as knowledge_router
from app.practice_api import router as practice_router
from app.realtime_api import router as realtime_router
from app.transcription_api import router as transcription_router
from app.schemas import (
    ChatRequest,
    ChatResponse,
    ExplainRequest,
    ExplainResponse,
    ProviderStatus,
    SourceCitation,
    TaskType,
)
from app.services.ai import AIService
from app.services.knowledge import MAX_PDF_BYTES, extract_pdf, search_approved_chunks, split_chunks
from app.services.supabase_objects import ensure_bucket_exists

logger = logging.getLogger(__name__)
MAX_MODEL_PAPER_UPLOAD_BYTES = 50 * 1024 * 1024
MAX_MODEL_PAPER_DOCUMENTS = 20
MAX_MODEL_PAPER_CONTEXT_CHARS = 32_000


def _select_model_paper_chunks(documents: list[dict], topic: str) -> list[dict]:
    candidates = []
    for document in documents:
        for chunk in document["chunks"]:
            candidates.append(chunk)
    if not candidates:
        return []

    tokens = list(dict.fromkeys(re.findall(r"[\w]+", topic.casefold())))[:20]
    ranked = sorted(
        candidates,
        key=lambda chunk: sum(chunk["text"].casefold().count(token) for token in tokens),
        reverse=True,
    )

    selected = []
    selected_ids = set()
    selected_chars = 0

    # Include evidence from each uploaded resource before filling by topic relevance.
    for document in documents:
        chunk = next((item for item in document["chunks"] if item["text"].strip()), None)
        if chunk and id(chunk) not in selected_ids:
            selected.append(chunk)
            selected_ids.add(id(chunk))
            selected_chars += len(chunk["text"])

    for chunk in ranked:
        if id(chunk) in selected_ids:
            continue
        if len(selected) >= 24 or selected_chars >= MAX_MODEL_PAPER_CONTEXT_CHARS:
            break
        selected.append(chunk)
        selected_ids.add(id(chunk))
        selected_chars += len(chunk["text"])

    return selected


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        initialize_database()
        if settings.database_url and settings.supabase_url and settings.supabase_service_role_key:
            try:
                await run_in_threadpool(ensure_bucket_exists, settings.knowledge_storage_bucket, MAX_PDF_BYTES)
            except Exception as error:
                logger.warning(
                    "Could not verify or auto-create Supabase bucket '%s': %s. "
                    "You can create a private bucket named '%s' manually in the Supabase Dashboard.",
                    settings.knowledge_storage_bucket,
                    error,
                    settings.knowledge_storage_bucket,
                )
        yield

    app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan, docs_url=None)
    app.openapi_version = "3.0.3"
    app.mount("/docs-assets", StaticFiles(directory=swagger_ui_path), name="docs-assets")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["Content-Type", "Authorization", "X-Knowledge-Token"],
    )
    ai_service = AIService(settings)
    app.include_router(knowledge_router)
    app.include_router(practice_router)
    app.include_router(realtime_router)
    app.include_router(transcription_router)

    def custom_openapi():
        if app.openapi_schema:
            return app.openapi_schema
        openapi_schema = get_openapi(
            title=app.title,
            version=app.version,
            openapi_version=app.openapi_version,
            description=app.description,
            routes=app.routes,
        )
        for schema_val in openapi_schema.get("components", {}).get("schemas", {}).values():
            if isinstance(schema_val, dict) and "properties" in schema_val:
                for prop_name, prop_val in schema_val["properties"].items():
                    if isinstance(prop_val, dict) and (
                        prop_val.get("contentMediaType") == "application/octet-stream"
                        or prop_name == "file"
                    ):
                        prop_val["format"] = "binary"
        app.openapi_schema = openapi_schema
        return app.openapi_schema

    app.openapi = custom_openapi

    @app.get("/docs", include_in_schema=False)
    async def swagger_docs():
        return get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{settings.app_name} - Swagger UI",
            oauth2_redirect_url="/docs/oauth2-redirect",
            swagger_js_url="/docs-assets/swagger-ui-bundle.js",
            swagger_css_url="/docs-assets/swagger-ui.css",
            swagger_favicon_url="/docs-assets/favicon-32x32.png",
        )

    @app.get("/docs/oauth2-redirect", include_in_schema=False)
    async def swagger_redirect():
        return get_swagger_ui_oauth2_redirect_html()

    @app.get("/")
    async def read_root() -> dict[str, str]:
        return {"message": "NeuroLearn AI API is running."}

    @app.get("/health")
    async def health_check() -> dict[str, str]:
        return {"status": "healthy"}

    @app.get("/api/providers", response_model=list[ProviderStatus])
    async def providers() -> list[dict[str, str | bool]]:
        return ai_service.provider_status()

    @app.post(
        "/api/chat",
        response_model=ChatResponse,
        responses={
            429: {"description": "AI provider rate limit or quota reached."},
            503: {"description": "Selected AI provider is unavailable or unconfigured."},
        },
    )
    async def chat(request: ChatRequest, db: Session = Depends(get_db)) -> ChatResponse:
        passages = []
        try:
            passages = search_approved_chunks(
                db=db,
                query=request.question,
                subject=request.subject,
                medium=request.medium,
                top_k=3,
            )
            if not passages and request.subject:
                from app.services.knowledge import search_subject_chunks
                passages = search_subject_chunks(
                    db=db,
                    query=request.question,
                    subject=request.subject,
                    medium=request.medium,
                    top_k=3,
                )
        except Exception as error:
            logger.warning("Could not retrieve knowledge chunks for chat: %s", error)

        result = await ai_service.answer(
            question=request.question,
            task_type=request.task_type,
            requested_provider=request.provider,
            sources=passages,
        )
        citations = [
            SourceCitation(
                document=p["source_title"],
                page=p["page"],
                excerpt=p["text"][:280] + ("..." if len(p["text"]) > 280 else ""),
            )
            for p in passages
        ]
        return ChatResponse(
            answer=result.answer,
            provider=result.provider,
            model=result.model,
            task_type=request.task_type,
            sources=citations,
        )

    @app.post(
        "/api/explain",
        response_model=ExplainResponse,
        responses={
            429: {"description": "AI provider rate limit or quota reached."},
            503: {"description": "Selected AI provider is unavailable or unconfigured."},
        },
    )
    async def explain(request: ExplainRequest, db: Session = Depends(get_db)) -> ExplainResponse:
        passages = []
        try:
            passages = search_approved_chunks(
                db=db,
                query=request.concept,
                subject=request.subject,
                medium=request.medium,
                top_k=3,
            )
            if not passages and request.subject:
                from app.services.knowledge import search_subject_chunks
                passages = search_subject_chunks(
                    db=db,
                    query=request.concept,
                    subject=request.subject,
                    medium=request.medium,
                    top_k=3,
                )
        except Exception as error:
            logger.warning("Could not retrieve knowledge chunks for explain: %s", error)

        result = await ai_service.answer(
            question=f"Explain {request.concept} clearly for students.",
            task_type=TaskType.chat,
            requested_provider=request.provider,
            sources=passages,
        )
        citations = [
            SourceCitation(
                document=p["source_title"],
                page=p["page"],
                excerpt=p["text"][:280] + ("..." if len(p["text"]) > 280 else ""),
            )
            for p in passages
        ]
        return ExplainResponse(
            concept=request.concept,
            explanation=result.answer,
            provider=result.provider,
            model=result.model,
            sources=citations,
        )

    @app.post(
        "/api/model-papers",
        response_model=ChatResponse,
        responses={
            413: {"description": "Uploaded learning resources exceed the model paper size limit."},
            422: {"description": "No usable text was found in the uploaded resources."},
        },
        dependencies=[Depends(authorize)],
    )
    async def generate_model_paper(
        subject: str = Form(min_length=1, max_length=100),
        prompt: str = Form(min_length=1, max_length=2_000),
        medium: Literal["en", "si", "ta"] = Form(default="en"),
        text_sources: str = Form(default="[]"),
        files: list[UploadFile] = File(default=[]),
    ) -> ChatResponse:
        try:
            parsed_text_sources = json.loads(text_sources)
        except json.JSONDecodeError as error:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Text resources were not valid JSON.") from error
        if not isinstance(parsed_text_sources, list):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Text resources must be a list.")
        if len(parsed_text_sources) + len(files) > MAX_MODEL_PAPER_DOCUMENTS:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE,
                f"Use at most {MAX_MODEL_PAPER_DOCUMENTS} resources per model paper.",
            )

        documents = []
        total_bytes = 0
        for item in parsed_text_sources:
            if not isinstance(item, dict):
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "A text resource has invalid metadata.")
            title = str(item.get("title") or "Study notes")[:200]
            text = item.get("text")
            if not isinstance(text, str) or not text.strip():
                continue
            total_bytes += len(text.encode("utf-8"))
            if total_bytes > MAX_MODEL_PAPER_UPLOAD_BYTES:
                raise HTTPException(
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    "The selected resources exceed 50 MB. Remove some files and try again.",
                )
            documents.append({
                "title": title,
                "chunks": [
                    {"source_title": title, "page": 1, "section": None, "text": chunk}
                    for chunk in split_chunks(text)
                ],
            })

        for file in files:
            filename = file.filename or "uploaded-resource.pdf"
            if not filename.lower().endswith(".pdf"):
                raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{filename}: only PDF files are supported.")
            contents = await file.read(MAX_MODEL_PAPER_UPLOAD_BYTES + 1)
            total_bytes += len(contents)
            if total_bytes > MAX_MODEL_PAPER_UPLOAD_BYTES:
                raise HTTPException(
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    "The selected resources exceed 50 MB. Remove some files and try again.",
                )
            try:
                pages = await run_in_threadpool(extract_pdf, contents, medium)
            except (ValueError, RuntimeError) as error:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{filename}: {error}") from error

            chunks = []
            for page in pages:
                chunks.extend(
                    {
                        "source_title": filename,
                        "page": page.page_number,
                        "section": page.section_label,
                        "text": chunk,
                    }
                    for chunk in split_chunks(page.text)
                )
            documents.append({"title": filename, "chunks": chunks})

        if total_bytes > MAX_MODEL_PAPER_UPLOAD_BYTES:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE,
                "The selected resources exceed 50 MB. Remove some files and try again.",
            )

        passages = _select_model_paper_chunks(documents, prompt)
        if not passages:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "No usable text was found. Add text notes or upload a text-based PDF and try again.",
            )

        full_prompt = (
            f"Subject: {subject.strip()}\n"
            f"Model paper requirements: {prompt.strip()}\n\n"
            "Use the attached learning-resource chunks as the only source of facts. "
            "Create a student-ready paper followed by a separate answer key and marking scheme. "
            "Cite the source and page beside each question."
        )
        result = await ai_service.answer(
            question=full_prompt,
            task_type=TaskType.model_paper,
            sources=passages,
        )
        citations = []
        seen = set()
        for passage in passages:
            key = (passage["source_title"], passage["page"])
            if key in seen:
                continue
            seen.add(key)
            citations.append(SourceCitation(
                document=passage["source_title"],
                page=passage["page"],
                excerpt=passage["text"][:280] + ("..." if len(passage["text"]) > 280 else ""),
            ))
            if len(citations) == 12:
                break
        return ChatResponse(
            answer=result.answer,
            provider=result.provider,
            model=result.model,
            task_type=TaskType.model_paper,
            sources=citations,
        )

    return app
