import math
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.models.assessment import CourseMaterial, ModelPaper
from app.models.subject import Lesson, Subject
from app.schemas.subject import SubjectCreate, SubjectResponse, SubjectUpdate
from app.schemas.lesson import LessonCreate, LessonResponse, LessonUpdate
from app.services.subject_service import SubjectService
from app.services.learning import ai_call, learning_content


router = APIRouter()


async def _owned_lesson(db: AsyncSession, lesson_id: str, user_id: str) -> Lesson:
    result = await db.execute(
        select(Lesson).join(Subject, Subject.id == Lesson.subject_id).where(
            Lesson.id == lesson_id,
            Subject.user_id == user_id,
        )
    )
    lesson = result.scalar_one_or_none()
    if lesson is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lesson not found.")
    return lesson


async def _lesson_response(db: AsyncSession, lesson: Lesson) -> dict:
    count = await db.scalar(select(func.count(CourseMaterial.id)).where(CourseMaterial.lesson_id == lesson.id))
    return {
        "id": lesson.id,
        "subject_id": lesson.subject_id,
        "title": lesson.title,
        "description": lesson.description,
        "order_index": lesson.order_index,
        "created_at": lesson.created_at,
        "updated_at": lesson.updated_at,
        "resource_count": count or 0,
    }


def _validate_concept_map(raw: dict, excerpts: list[dict], lesson: Lesson) -> dict:
    raw_nodes = raw.get("nodes") if isinstance(raw, dict) else None
    raw_edges = raw.get("edges") if isinstance(raw, dict) else None
    if not isinstance(raw_nodes, list) or not 1 <= len(raw_nodes) <= 30 or not isinstance(raw_edges, list) or len(raw_edges) > 45:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The AI returned an invalid concept map. Generate it again.")

    nodes = []
    node_ids = set()
    for item in raw_nodes:
        if not isinstance(item, dict):
            continue
        node_id = re.sub(r"[^a-z0-9-]+", "-", str(item.get("id", "")).casefold()).strip("-")[:64]
        title = re.sub(r"\s+", " ", str(item.get("title", ""))).strip()[:120]
        if not node_id or not title or node_id in node_ids:
            continue
        node_ids.add(node_id)
        try:
            weight = float(item.get("weight", 1))
        except (TypeError, ValueError):
            weight = 1.0
        if not math.isfinite(weight):
            weight = 1.0
        raw_pages = item.get("source_pages") if isinstance(item.get("source_pages"), list) else []
        pages = sorted({int(page) for page in raw_pages if str(page).isdigit() and 1 <= int(page) <= 10000})
        kind_value = item.get("kind")
        raw_objectives = item.get("objectives") if isinstance(item.get("objectives"), list) else []
        nodes.append({
            "id": node_id,
            "title": title,
            "kind": kind_value if isinstance(kind_value, str) and kind_value in {"lesson", "topic", "concept", "objective"} else "concept",
            "weight": max(0.0, min(100.0, weight)),
            "description": str(item.get("description", ""))[:600],
            "objectives": [str(value)[:240] for value in raw_objectives[:6] if str(value).strip()],
            "source_pages": pages,
        })
    if not nodes:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The AI returned no usable topics for this lesson.")

    edges = []
    parent_groups = {}
    for item in raw_edges:
        if not isinstance(item, dict):
            continue
        source = re.sub(r"[^a-z0-9-]+", "-", str(item.get("source", "")).casefold()).strip("-")[:64]
        target = re.sub(r"[^a-z0-9-]+", "-", str(item.get("target", "")).casefold()).strip("-")[:64]
        relation_value = item.get("relation")
        relation = relation_value if isinstance(relation_value, str) and relation_value in {"contains", "prerequisite", "related"} else "related"
        if source not in node_ids or target not in node_ids or source == target:
            continue
        edges.append({"source": source, "target": target, "relation": relation})
        if relation == "contains":
            parent_groups.setdefault(source, []).append(target)

    by_id = {node["id"]: node for node in nodes}
    for children in parent_groups.values():
        total = sum(by_id[child]["weight"] for child in children)
        if total > 0:
            for child in children:
                by_id[child]["weight"] = round(by_id[child]["weight"] * 100 / total, 2)

    return {
        "lesson_id": lesson.id,
        "lesson_title": lesson.title,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_count": len(excerpts),
        "nodes": nodes,
        "edges": edges,
    }


@router.get("", response_model=list[SubjectResponse])
async def list_subjects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await SubjectService.list_for_user(db, current_user.id)


@router.post("", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
async def create_subject(
    data: SubjectCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await SubjectService.create(db, current_user.id, data)


@router.get("/{subject_id}", response_model=SubjectResponse)
async def get_subject(
    subject_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await SubjectService.get_for_user(db, subject_id, current_user.id)


@router.patch("/{subject_id}", response_model=SubjectResponse)
async def update_subject(
    subject_id: str,
    data: SubjectUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    return await SubjectService.update(db, subject, data)


@router.delete("/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_subject(
    subject_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    await SubjectService.delete(db, subject)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{subject_id}/lessons", response_model=list[LessonResponse])
async def list_lessons(
    subject_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    result = await db.execute(select(Lesson).where(Lesson.subject_id == subject.id).order_by(Lesson.order_index, Lesson.created_at))
    return [await _lesson_response(db, lesson) for lesson in result.scalars().all()]


@router.post("/{subject_id}/lessons", response_model=LessonResponse, status_code=status.HTTP_201_CREATED)
async def create_lesson(
    subject_id: str,
    data: LessonCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    title = data.title.strip()
    if not title:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Enter a lesson title.")
    normalized = title.casefold()
    duplicate = await db.scalar(select(Lesson.id).where(Lesson.subject_id == subject.id, Lesson.normalized_title == normalized))
    if duplicate:
        raise HTTPException(status.HTTP_409_CONFLICT, "This subject already has a lesson with that name.")
    previous_order = await db.scalar(select(func.max(Lesson.order_index)).where(Lesson.subject_id == subject.id))
    lesson = Lesson(
        subject_id=subject.id,
        title=title,
        normalized_title=normalized,
        description=data.description.strip() if data.description else None,
        order_index=(previous_order + 1) if previous_order is not None else 0,
    )
    db.add(lesson)
    await db.flush()
    if previous_order is None:
        await db.execute(update(CourseMaterial).where(
            CourseMaterial.subject_id == subject.id,
            CourseMaterial.lesson_id.is_(None),
        ).values(lesson_id=lesson.id))
        await db.execute(update(ModelPaper).where(
            ModelPaper.subject_id == subject.id,
            ModelPaper.lesson_id.is_(None),
        ).values(lesson_id=lesson.id))
    await db.commit()
    await db.refresh(lesson)
    return await _lesson_response(db, lesson)


@router.patch("/lessons/{lesson_id}", response_model=LessonResponse)
async def update_lesson(
    lesson_id: str,
    data: LessonUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lesson = await _owned_lesson(db, lesson_id, current_user.id)
    changes = data.model_dump(exclude_unset=True)
    if "title" in changes and changes["title"] is not None:
        title = changes["title"].strip()
        if not title:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Enter a lesson title.")
        normalized = title.casefold()
        duplicate = await db.scalar(select(Lesson.id).where(
            Lesson.subject_id == lesson.subject_id,
            Lesson.normalized_title == normalized,
            Lesson.id != lesson.id,
        ))
        if duplicate:
            raise HTTPException(status.HTTP_409_CONFLICT, "This subject already has a lesson with that name.")
        lesson.title = title
        lesson.normalized_title = lesson.title.casefold()
    if "description" in changes:
        lesson.description = changes["description"].strip() if changes["description"] else None
    if "order_index" in changes and changes["order_index"] is not None:
        lesson.order_index = changes["order_index"]
    await db.commit()
    await db.refresh(lesson)
    return await _lesson_response(db, lesson)


@router.delete("/lessons/{lesson_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_lesson(
    lesson_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lesson = await _owned_lesson(db, lesson_id, current_user.id)
    await db.execute(update(CourseMaterial).where(CourseMaterial.lesson_id == lesson.id).values(lesson_id=None))
    await db.execute(update(ModelPaper).where(ModelPaper.lesson_id == lesson.id).values(lesson_id=None))
    await db.delete(lesson)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/lessons/{lesson_id}/concept-map")
async def get_lesson_concept_map(
    lesson_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lesson = await _owned_lesson(db, lesson_id, current_user.id)
    return lesson.concept_map or {"lesson_id": lesson.id, "lesson_title": lesson.title, "nodes": [], "edges": []}


@router.post("/lessons/{lesson_id}/concept-map/generate")
async def generate_lesson_concept_map(
    lesson_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    lesson = await _owned_lesson(db, lesson_id, current_user.id)
    materials_result = await db.execute(select(CourseMaterial).where(
        CourseMaterial.subject_id == lesson.subject_id,
        CourseMaterial.lesson_id == lesson.id,
        CourseMaterial.is_published.is_(True),
    ))
    materials = list(materials_result.scalars().all())
    excerpts = learning_content([chunk for material in materials for chunk in (material.chunks or [])])
    if not excerpts:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Add a readable PDF or text resource to this lesson before generating its concept map.")
    map_excerpts = [
        {
            "document": str(item.get("document", lesson.title))[:160],
            "page": item.get("page", 1),
            "excerpt": str(item.get("excerpt", ""))[:1400],
        }
        for item in excerpts[:40]
    ]

    subject = await SubjectService.get_for_user(db, lesson.subject_id, current_user.id)
    raw = await ai_call("run", {
        "operation": "map",
        "context": {
            "subject": subject.name,
            "lesson": lesson.title,
            "excerpts": map_excerpts,
        },
    })
    if raw.get("_fallback"):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Concept maps need a configured AI provider. Configure one and try again.")
    lesson.concept_map = _validate_concept_map(raw, map_excerpts, lesson)
    await db.commit()
    await db.refresh(lesson)
    return lesson.concept_map
