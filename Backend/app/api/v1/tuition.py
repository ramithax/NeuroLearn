import secrets
from datetime import timezone
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import hash_password, verify_password
from app.models.assessment import CourseMaterial, ModelPaper, PaperAttempt, PaperDefinition, TeacherStudentLink, TuitionClass, TuitionEnrollment
from app.models.subject import Subject
from app.models.user import User
from app.services.subject_service import SubjectService

router = APIRouter()


def _as_utc(value):
    return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


class ClassCreate(BaseModel):
    subject_id: str
    name: str = Field(min_length=2, max_length=120)
    enrollment_password: str = Field(min_length=6, max_length=128)


class EnrollmentRequest(BaseModel):
    class_id: str = Field(min_length=4, max_length=12)
    password: str = Field(min_length=1, max_length=128)


class ClassUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    enrollment_password: str | None = Field(default=None, min_length=6, max_length=128)


class ResourcePublishUpdate(BaseModel):
    is_published: bool


def require_teacher(user):
    if user.role != "teacher":
        raise HTTPException(403, "Teacher account required.")


async def owned_class(db, class_id, teacher_id):
    row = await db.scalar(select(TuitionClass).where(TuitionClass.id == class_id, TuitionClass.teacher_id == teacher_id))
    if not row:
        raise HTTPException(404, "Tuition class not found.")
    return row


@router.post("/classes", status_code=201)
async def create_class(body: ClassCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    require_teacher(user)
    subject = await SubjectService.get_for_user(db, body.subject_id, user.id)
    for _ in range(8):
        code = secrets.token_urlsafe(6).replace("-", "").replace("_", "")[:8].upper()
        if not await db.scalar(select(TuitionClass.id).where(TuitionClass.code == code)):
            break
    row = TuitionClass(code=code, name=body.name.strip(), teacher_id=user.id,
                       subject_id=subject.id, password_hash=hash_password(body.enrollment_password))
    db.add(row); await db.commit(); await db.refresh(row)
    return {"id": row.id, "code": row.code, "name": row.name, "subject_name": subject.name}


@router.get("/classes/teacher")
async def teacher_classes(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    require_teacher(user)
    rows = await db.execute(select(TuitionClass, Subject.name).join(Subject, Subject.id == TuitionClass.subject_id)
                            .where(TuitionClass.teacher_id == user.id).order_by(TuitionClass.created_at.desc()))
    output = []
    for c, subject in rows.all():
        material_rows = await db.execute(select(CourseMaterial).where(CourseMaterial.subject_id == c.subject_id).order_by(CourseMaterial.id.desc()))
        paper_rows = await db.execute(select(ModelPaper).where(ModelPaper.tuition_class_id == c.id).order_by(ModelPaper.created_at.desc()))
        output.append({"id": c.id, "code": c.code, "name": c.name, "subject_id": c.subject_id, "subject_name": subject,
            "resources": [{"id": r.id, "title": r.title, "chunk_count": len(r.chunks or []), "viewable": bool(r.document_data or r.document_text), "is_published": r.is_published} for r in material_rows.scalars().all()],
            "published_papers": [{"id": p.id, "title": p.title, "created_at": p.created_at,
                                  "available_from": _as_utc(p.available_from), "due_at": _as_utc(p.due_at)} for p in paper_rows.scalars().all()]})
    return output


@router.patch("/classes/{class_id}")
async def update_class(class_id: str, body: ClassUpdate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tuition = await owned_class(db, class_id, user.id)
    if body.name is not None:
        tuition.name = body.name.strip()
    if body.enrollment_password:
        tuition.password_hash = hash_password(body.enrollment_password)
    await db.commit()
    return {"id": tuition.id, "code": tuition.code, "name": tuition.name}


@router.delete("/classes/{class_id}", status_code=204)
async def delete_class(class_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tuition = await owned_class(db, class_id, user.id)
    papers = await db.execute(select(ModelPaper).where(ModelPaper.tuition_class_id == tuition.id))
    for paper in papers.scalars().all():
        paper.tuition_class_id = None
    await db.delete(tuition)
    await db.commit()
    return None


@router.post("/enroll", status_code=201)
async def enroll(body: EnrollmentRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if user.role != "student":
        raise HTTPException(403, "Student account required.")
    tuition = await db.scalar(select(TuitionClass).where(TuitionClass.code == body.class_id.strip().upper()))
    if not tuition or not verify_password(body.password, tuition.password_hash):
        raise HTTPException(401, "Class ID or enrollment password is incorrect.")
    if await db.scalar(select(TuitionEnrollment.id).where(TuitionEnrollment.class_id == tuition.id, TuitionEnrollment.student_id == user.id)):
        raise HTTPException(409, "You are already enrolled in this class.")
    db.add(TuitionEnrollment(class_id=tuition.id, student_id=user.id))
    link = await db.scalar(select(TeacherStudentLink).where(TeacherStudentLink.teacher_id == tuition.teacher_id,
                                                           TeacherStudentLink.student_id == user.id))
    if link:
        link.accepted = True
    else:
        db.add(TeacherStudentLink(teacher_id=tuition.teacher_id, student_id=user.id, accepted=True))
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Could not complete enrollment.")
    return {"class_id": tuition.id, "name": tuition.name}


@router.get("/classes/student")
async def student_classes(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if user.role != "student":
        raise HTTPException(403, "Student account required.")
    rows = await db.execute(select(TuitionClass, Subject.name, User.full_name)
        .join(TuitionEnrollment, TuitionEnrollment.class_id == TuitionClass.id)
        .join(Subject, Subject.id == TuitionClass.subject_id).join(User, User.id == TuitionClass.teacher_id)
        .where(TuitionEnrollment.student_id == user.id).order_by(TuitionClass.created_at.desc()))
    output = []
    for c, subject_name, teacher_name in rows.all():
        resources = await db.execute(select(CourseMaterial).where(CourseMaterial.subject_id == c.subject_id,
                                                                  CourseMaterial.is_published.is_(True)))
        paper_rows = (await db.execute(select(ModelPaper).where(ModelPaper.tuition_class_id == c.id).order_by(ModelPaper.created_at.desc()))).scalars().all()
        paper_ids = [p.id for p in paper_rows]
        defns_by_paper = {}
        attempts_by_paper = {}
        if paper_ids:
            defn_rows = await db.execute(select(PaperDefinition).where(PaperDefinition.paper_id.in_(paper_ids)))
            defns_by_paper = {d.paper_id: d for d in defn_rows.scalars().all()}
            attempt_rows = await db.execute(
                select(PaperAttempt)
                .where(PaperAttempt.paper_id.in_(paper_ids), PaperAttempt.student_id == user.id)
                .order_by(PaperAttempt.created_at.desc())
            )
            for att in attempt_rows.scalars().all():
                attempts_by_paper.setdefault(att.paper_id, att)

        enriched_papers = []
        for p in paper_rows:
            defn = defns_by_paper.get(p.id)
            q_list = defn.questions if defn and defn.questions else []
            latest_attempt = attempts_by_paper.get(p.id)
            enriched_papers.append({
                "id": p.id,
                "title": p.title,
                "created_at": p.created_at,
                "available_from": _as_utc(p.available_from),
                "due_at": _as_utc(p.due_at),
                "question_count": len(q_list) if q_list else (1 if (p.content or "").strip() else 0),
                "total_marks": sum(int(q.get("marks", 1) or 1) for q in q_list) if q_list else (100 if (p.content or "").strip() else 0),
                "has_submitted": latest_attempt is not None,
                "review_status": latest_attempt.review_status if latest_attempt else None,
                "final_score": latest_attempt.final_score if latest_attempt else None,
                "total_score": latest_attempt.total_score if latest_attempt else None,
            })

        output.append({"id": c.id, "name": c.name, "subject_name": subject_name, "teacher_name": teacher_name,
            "resources": [{"id": r.id, "title": r.title, "chunks": r.chunks, "viewable": bool(r.document_data or r.document_text)} for r in resources.scalars().all()],
            "papers": enriched_papers})
    return output


@router.get("/classes/{class_id}/resources/{resource_id}/view")
async def view_class_resource(class_id: str, resource_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tuition = await db.scalar(select(TuitionClass).join(TuitionEnrollment, TuitionEnrollment.class_id == TuitionClass.id).where(
        TuitionClass.id == class_id, TuitionEnrollment.student_id == user.id))
    if user.role == "teacher":
        tuition = await db.scalar(select(TuitionClass).where(TuitionClass.id == class_id, TuitionClass.teacher_id == user.id))
    if not tuition:
        raise HTTPException(404, "Tuition class not found.")
    resource = await db.scalar(select(CourseMaterial).where(CourseMaterial.id == resource_id,
        CourseMaterial.subject_id == tuition.subject_id, CourseMaterial.is_published.is_(True)))
    if not resource:
        raise HTTPException(404, "Resource not found in this class.")
    filename = quote(resource.title.replace("\r", "").replace("\n", ""), safe="")
    headers = {"Content-Disposition": f"inline; filename*=UTF-8''{filename}"}
    if resource.document_data:
        return Response(content=resource.document_data, media_type="application/pdf", headers=headers)
    if resource.document_text:
        return Response(content=resource.document_text, media_type="text/plain; charset=utf-8", headers=headers)
    raise HTTPException(404, "The original document is unavailable. Re-upload it from the teacher dashboard.")


@router.patch("/classes/{class_id}/resources/{resource_id}")
async def update_class_resource(class_id: str, resource_id: str, body: ResourcePublishUpdate,
                                user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tuition = await owned_class(db, class_id, user.id)
    resource = await db.scalar(select(CourseMaterial).where(CourseMaterial.id == resource_id,
        CourseMaterial.subject_id == tuition.subject_id))
    if not resource:
        raise HTTPException(404, "Resource not found in this class subject.")
    resource.is_published = body.is_published
    await db.commit()
    return {"id": resource.id, "is_published": resource.is_published}


@router.delete("/classes/{class_id}/resources/{resource_id}", status_code=204)
async def delete_class_resource(class_id: str, resource_id: str,
                                user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tuition = await owned_class(db, class_id, user.id)
    resource = await db.scalar(select(CourseMaterial).where(CourseMaterial.id == resource_id,
        CourseMaterial.subject_id == tuition.subject_id))
    if not resource:
        raise HTTPException(404, "Resource not found in this class subject.")
    await db.delete(resource)
    await db.commit()
    return None


@router.post("/classes/{class_id}/papers/{paper_id}")
async def publish_paper(class_id: str, paper_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    tuition = await owned_class(db, class_id, user.id)
    paper = await db.scalar(select(ModelPaper).where(ModelPaper.id == paper_id, ModelPaper.subject_id == tuition.subject_id))
    if not paper:
        raise HTTPException(404, "Paper not found for this class subject.")
    definition = await db.get(PaperDefinition, paper.id)
    if not definition or not definition.questions or any(not question.get("approved", False) for question in definition.questions):
        raise HTTPException(409, "Review and approve every question and its marking scheme before publishing this paper to students.")
    paper.tuition_class_id = tuition.id
    await db.commit()
    return {"published": True, "paper_id": paper.id, "title": paper.title}


@router.get("/classes/{class_id}/papers")
async def class_papers(class_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if user.role == "teacher":
        tuition = await owned_class(db, class_id, user.id)
    else:
        tuition = await db.scalar(select(TuitionClass).join(TuitionEnrollment).where(
            TuitionClass.id == class_id, TuitionEnrollment.student_id == user.id))
        if not tuition:
            raise HTTPException(404, "Tuition class not found.")
    rows = await db.execute(select(ModelPaper).where(ModelPaper.tuition_class_id == tuition.id).order_by(ModelPaper.created_at.desc()))
    return list(rows.scalars().all())
