import base64
import json
import re
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field, ValidationError, model_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.assessment import CourseMaterial, ModelPaper, PaperDefinition, TeacherStudentLink
from app.models.subject import Lesson, Subject
from app.models.user import User
from app.schemas.assessment import ModelPaperResponse
from app.services.learning import ai_call, retrieve, learning_content
from app.services.subject_service import SubjectService

router = APIRouter()
DB = Depends(get_db)
AUTH = Depends(get_current_user)


class Question(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    topic: str = Field(default="", max_length=120)
    options: list[str] = Field(default_factory=list, max_length=6)
    option_misconceptions: list[str] = Field(default_factory=list, max_length=6)
    key: int | None = Field(default=None, ge=0, strict=True)
    rubric: str = Field(default="", max_length=4000)
    model_answer: str = Field(default="", max_length=5000)
    question_type: Literal["mcq", "structured", "essay"] = "mcq"
    marks: int = Field(default=1, ge=1, le=100)
    source: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def validate_key(self):
        if self.options:
            self.question_type = "mcq"
            choices = [o.strip().casefold() for o in self.options]
            if len(set(choices)) != len(choices) or "" in choices or len(choices) < 2 or self.key is None or self.key >= len(choices):
                raise ValueError("Provide distinct choices and a valid correct option.")
        else:
            if self.question_type == "mcq":
                self.question_type = "structured"
            if self.key is not None or not self.rubric.strip():
                raise ValueError("A written question requires a marking rubric.")
        return self


class Assignment(BaseModel):
    material_id: str
    student_email: str
    title: str = Field(min_length=1, max_length=200)
    questions: list[Question] = Field(min_length=1, max_length=20)


class TextMaterialRequest(BaseModel):
    subject_id: str
    lesson_id: str | None = None
    title: str = Field(min_length=1, max_length=255)
    text: str = Field(min_length=20, max_length=1_000_000)


@router.post("/agent/run")
async def run_learning_agent(
    subject_id: str = Form(...), topic: str = Form(..., min_length=2, max_length=300),
    lesson_id: str | None = Form(None),
    goal: Literal["explain", "practice", "explain_and_practice"] = Form("explain_and_practice"),
    medium: Literal["en", "si", "ta"] = Form("en"),
    resource_title: str = Form(..., min_length=1, max_length=255),
    resource_text: str = Form("", max_length=1_000_000),
    resource_file: UploadFile | None = File(None),
    user: User = AUTH, db: AsyncSession = DB,
):
    subject = await SubjectService.get_for_user(db, subject_id, user.id)
    materials_query = select(CourseMaterial).where(CourseMaterial.subject_id == subject.id)
    if lesson_id:
        lesson = await db.scalar(select(Lesson).where(Lesson.id == lesson_id, Lesson.subject_id == subject.id))
        if lesson is None:
            raise HTTPException(404, "Lesson not found.")
        materials_query = materials_query.where(CourseMaterial.lesson_id == lesson.id)
    rows = await db.execute(materials_query)
    materials = list(rows.scalars().all())
    chunks = [chunk for material in materials for chunk in (material.chunks or [])]
    stored_titles = {material.title.strip().casefold() for material in materials}
    if resource_file and resource_title.strip().casefold() not in stored_titles:
        chunks.extend(await indexed_file(resource_file, medium))
    elif resource_text.strip() and resource_title.strip().casefold() not in stored_titles:
        chunks.extend(await ai_call("extract", {"title": resource_title, "text": resource_text}))
    chunks = learning_content(chunks)
    if not chunks:
        raise HTTPException(422, "Add readable lesson materials to this subject before running the learning agent.")
    matching_sources = retrieve(chunks, topic, 3)
    if not matching_sources:
        raise HTTPException(422, "No saved lesson passages matched this topic. Try a unit or concept that appears in the uploaded materials.")
    history = []
    decision_sources = set()
    result = {"explanation": None, "practice": None, "sources": []}
    available = {"retrieve", "explain", "practice", "finish"}
    for _ in range(5):
        decision = await ai_call("run", {"operation": "decide", "context": {
            "goal": goal, "topic": topic, "history": history,
            "has_materials": bool(chunks), "evidence_count": len(result["sources"]),
        }})
        action = decision.get("action") if isinstance(decision, dict) else None
        if isinstance(decision, dict):
            decision_sources.add(decision.get("_decision_source", "unknown"))
        if not isinstance(decision, dict) or decision.get("_decision_source") != "model":
            raise HTTPException(503, "The hosted AI model is unavailable. Configure a provider key to run the model-directed learning agent; fallback mode is not presented as an agent run.")
        if action not in available:
            history.append({"action": "stop", "reason": "Invalid model action; stopped safely."})
            break
        step = {"action": action, "reason": str(decision.get("reason", ""))[:240]}
        if action == "finish":
            history.append(step)
            break
        if action == "retrieve":
            result["sources"] = retrieve(chunks, decision.get("query") or topic, 3)
            step["result"] = {"sources_found": len(result["sources"])}
        elif action == "explain":
            if not result["sources"]:
                result["sources"] = retrieve(chunks, topic, 3)
            if not result["sources"]:
                history.append({"action": "retrieve", "reason": "No matching course evidence was found; stopped before generating an unsupported explanation."})
                break
            answer = await ai_call("run", {"operation": "learn", "context": {
                "subject": subject.name, "concept": topic,
                "result": "Learner requested " + goal,
                "language": medium,
                "passages": result["sources"],
            }})
            if answer.get("_fallback"):
                raise HTTPException(503, "The AI provider did not return an explanation. Check the model configuration and try again.")
            result["explanation"] = answer.get("explanation")
            step["result"] = {"completed": bool(result["explanation"])}
        elif action == "practice":
            if not result["sources"]:
                result["sources"] = retrieve(chunks, topic, 3)
            if not result["sources"]:
                history.append({"action": "retrieve", "reason": "No matching course evidence was found; stopped before generating an unsupported question."})
                break
            generated = await ai_call("run", {"operation": "generate", "context": {
                "count": 1, "difficulty": "mixed", "subject": subject.name,
                "focus": topic, "question_types": ["mcq"], "language": medium,
                "evidence": result["sources"],
            }})
            if generated.get("_fallback"):
                raise HTTPException(503, "The AI provider did not return a practice question. Check the model configuration and try again.")
            result["practice"] = (generated.get("questions") or [None])[0]
            step["result"] = {"question_created": bool(result["practice"])}
        history.append(step)
        if goal == "explain" and action == "explain":
            break
        if goal == "practice" and action == "practice":
            break
    return {"subject": subject.name, "topic": topic, "trace": history,
            "explanation": result["explanation"], "practice": result["practice"],
            "sources": result["sources"], "decision_source": "model" if decision_sources == {"model"} else "fallback"}


async def indexed_file(file, medium):
    raw = await file.read(20 * 1024 * 1024 + 1)
    return await extract_pdf_chunks(raw, file.filename or "Resource", medium)


async def extract_pdf_chunks(raw, title, medium):
    if len(raw) > 20 * 1024 * 1024:
        raise HTTPException(413, "Each resource must be 20 MB or smaller.")
    if not raw.startswith(b"%PDF-"):
        raise HTTPException(422, "Choose a readable PDF.")
    return await ai_call("extract", {"title":title, "medium":medium,
                                     "pdf":base64.b64encode(raw).decode()})


def teacher(user):
    if user.role != "teacher":
        raise HTTPException(403, "Teacher access required.")


@router.post("/materials")
async def upload(subject_id: str = Form(...), file: UploadFile = File(...),
                 lesson_id: str | None = Form(None),
                 medium: Literal["en","si","ta"] = Form("en"), user: User = AUTH, db: AsyncSession = DB):
    await SubjectService.get_for_user(db, subject_id, user.id)
    if lesson_id and not await db.scalar(select(Lesson.id).where(Lesson.id == lesson_id, Lesson.subject_id == subject_id)):
        raise HTTPException(404, "Lesson not found.")
    raw = await file.read(20 * 1024 * 1024 + 1)
    title = file.filename or "Resource.pdf"
    chunks = await extract_pdf_chunks(raw, title, medium)
    material = CourseMaterial(subject_id=subject_id, lesson_id=lesson_id, title=title, chunks=chunks, document_data=raw)
    db.add(material)
    if lesson_id:
        lesson = await db.get(Lesson, lesson_id)
        lesson.concept_map = None
    await db.commit()
    return {"id":material.id, "title":material.title, "chunk_count":len(chunks)}


@router.post("/materials/text")
async def upload_text_material(body: TextMaterialRequest, user: User = AUTH, db: AsyncSession = DB):
    await SubjectService.get_for_user(db, body.subject_id, user.id)
    if body.lesson_id and not await db.scalar(select(Lesson.id).where(Lesson.id == body.lesson_id, Lesson.subject_id == body.subject_id)):
        raise HTTPException(404, "Lesson not found.")
    chunks = await ai_call("extract", {"title": body.title, "text": body.text})
    material = CourseMaterial(subject_id=body.subject_id, lesson_id=body.lesson_id, title=body.title.strip(), chunks=chunks, document_text=body.text)
    db.add(material)
    if body.lesson_id:
        lesson = await db.get(Lesson, body.lesson_id)
        lesson.concept_map = None
    await db.commit()
    return {"id": material.id, "title": material.title, "chunk_count": len(chunks)}


@router.delete("/materials/{material_id}", status_code=204)
async def delete_material(material_id: str, user: User = AUTH, db: AsyncSession = DB):
    material = await db.get(CourseMaterial, material_id)
    if not material:
        raise HTTPException(404, "Resource not found.")
    await SubjectService.get_for_user(db, material.subject_id, user.id)
    if material.lesson_id:
        lesson = await db.get(Lesson, material.lesson_id)
        if lesson:
            lesson.concept_map = None
    await db.delete(material)
    await db.commit()
    return None


@router.get("/materials/{subject_id}")
async def materials(subject_id: str, lesson_id: str | None = None, user: User = AUTH, db: AsyncSession = DB):
    await SubjectService.get_for_user(db, subject_id, user.id)
    query = select(CourseMaterial).where(CourseMaterial.subject_id == subject_id)
    if lesson_id:
        if not await db.scalar(select(Lesson.id).where(Lesson.id == lesson_id, Lesson.subject_id == subject_id)):
            raise HTTPException(404, "Lesson not found.")
        query = query.where(CourseMaterial.lesson_id == lesson_id)
    rows = await db.execute(query)
    items = rows.scalars().all()
    return [
        {
            "id": m.id,
            "lesson_id": m.lesson_id,
            "title": m.title,
            "chunk_count": len(m.chunks) if m.chunks else 0,
            "chunks": m.chunks[:3] if m.chunks else [],
        }
        for m in items
    ]


class MaterialGenerateRequest(BaseModel):
    subject_id: str
    lesson_id: str | None = None
    material_ids: list[str] = Field(default_factory=list)
    title: str = Field(default="", max_length=200)
    count: int = Field(default=5, ge=1, le=20)
    focus: str = Field(default="", max_length=500)
    difficulty: str = Field(default="mixed", max_length=24)
    question_types: list[Literal["mcq", "structured", "essay"]] = Field(default_factory=lambda: ["mcq", "structured", "essay"], min_length=1)
    language: Literal["en", "si", "ta"] = "en"


def _normalize_question_text(text: str) -> str:
    return re.sub(r"\W+", " ", (text or "").lower()).strip()


def _deduplicate_questions(questions: list[Question], seen: set[str] | None = None) -> list[Question]:
    if seen is None:
        seen = set()
    unique: list[Question] = []
    for question in questions:
        norm = _normalize_question_text(question.text)
        if not norm or norm in seen:
            continue
        seen.add(norm)
        unique.append(question)
    return unique


def _parse_generated_questions(raw: dict, fallback_focus: str, allowed_types: list[str], evidence_count: int, fallback_doc: str) -> list[Question]:
    raw_questions = raw.get("questions", []) if isinstance(raw, dict) else []
    parsed_list: list[Question] = []
    for q in raw_questions:
        if not isinstance(q, dict):
            continue
        try:
            parsed = Question.model_validate(q)
        except Exception:
            q_copy = dict(q)
            if not q_copy.get("options") and not q_copy.get("rubric"):
                q_copy["rubric"] = f"Marking scheme grounded in {fallback_doc}"
            try:
                parsed = Question.model_validate(q_copy)
            except Exception:
                continue
        if not parsed.topic:
            parsed.topic = fallback_focus[:120]
        if parsed.question_type not in allowed_types:
            continue
        if parsed.options and parsed.source >= evidence_count:
            continue
        parsed_list.append(parsed)
    return parsed_list


async def _generate_unique_questions(
    count: int,
    difficulty: str,
    subject_name: str,
    focus: str,
    question_types: list[str],
    language: str,
    evidence: list[dict],
) -> list[Question]:
    questions: list[Question] = []
    seen: set[str] = set()
    for attempt in range(2):
        needed = count - len(questions)
        if needed <= 0:
            break
        ctx = {
            "count": needed,
            "difficulty": difficulty,
            "subject": subject_name,
            "focus": focus,
            "question_types": question_types,
            "language": language,
            "evidence": evidence,
        }
        if questions:
            ctx["avoid_questions"] = [q.text for q in questions]
        raw = await ai_call("run", {"operation": "generate", "context": ctx})
        if raw.get("_fallback"):
            if attempt == 0:
                raise HTTPException(503, "Question generation needs a configured AI provider. Configure an AI API key and try again.")
            break
        parsed = _parse_generated_questions(raw, focus, question_types, len(evidence), evidence[0]["document"])
        questions.extend(_deduplicate_questions(parsed, seen))
    return questions[:count]


@router.post("/generate-from-materials", response_model=ModelPaperResponse)
async def generate_from_materials(body: MaterialGenerateRequest, user: User = AUTH, db: AsyncSession = DB):
    subject = await SubjectService.get_for_user(db, body.subject_id, user.id)
    query = select(CourseMaterial).where(CourseMaterial.subject_id == subject.id)
    if body.lesson_id:
        if not await db.scalar(select(Lesson.id).where(Lesson.id == body.lesson_id, Lesson.subject_id == subject.id)):
            raise HTTPException(404, "Lesson not found.")
        query = query.where(CourseMaterial.lesson_id == body.lesson_id)
    if body.material_ids:
        query = query.where(CourseMaterial.id.in_(body.material_ids))
    result = await db.execute(query)
    material_list = list(result.scalars().all())

    all_chunks = []
    for m in material_list:
        if m.chunks:
            all_chunks.extend(m.chunks)

    if not all_chunks:
        all_chunks = [{"document": subject.name, "page": 1, "excerpt": f"Key concepts and syllabus guidance for {subject.name}."}]

    if not body.focus.strip():
        raise HTTPException(422, "Enter a unit or topic focus so questions target lesson content, not book front matter.")
    eligible_chunks = learning_content(all_chunks)
    ranked = retrieve(eligible_chunks, body.focus, 24)
    if not ranked:
        raise HTTPException(422, "No lesson content matched that unit or topic. Check the focus or upload a resource with readable unit text.")
    evidence = ranked

    questions = await _generate_unique_questions(
        count=body.count,
        difficulty=body.difficulty,
        subject_name=subject.name,
        focus=body.focus,
        question_types=body.question_types,
        language=body.language,
        evidence=evidence,
    )
    if len(questions) != body.count:
        raise HTTPException(502, "The AI did not return the requested number of unique questions. Review the resources or try again.")

    paper_title = body.title.strip() or f"{subject.name} Model Assessment ({body.difficulty.capitalize()})"
    return await persist(db, user.id, subject, paper_title, body.focus or subject.name, questions, evidence, user.id, body.lesson_id)


async def persist(db, student_id, subject, title, prompt, questions, chunks, teacher_id=None, lesson_id=None):
    public = []
    for i, q in enumerate(questions, 1):
        citation = chunks[q.source]
        choices = "\n".join(f"{chr(65+j)}. {o}" for j,o in enumerate(q.options))
        public.append(f"{i}. {q.text} ({q.marks} marks) [{citation['document']}, p. {citation['page']}]\n{choices}".strip())
    paper = ModelPaper(student_id=student_id, subject_id=subject.id, lesson_id=lesson_id, subject_name=subject.name,
                       title=title, prompt=prompt, content="\n\n".join(public), sources=[chunks[i] for i in sorted({q.source for q in questions})])
    db.add(paper)
    await db.flush()
    db.add(PaperDefinition(paper_id=paper.id, teacher_id=teacher_id, questions=[q.model_dump() for q in questions], chunks=chunks))
    await db.commit()
    return paper


@router.post("/assign", response_model=ModelPaperResponse)
async def assign(body: Assignment, user: User = AUTH, db: AsyncSession = DB):
    teacher(user)
    material = await db.get(CourseMaterial, body.material_id)
    if not material:
        raise HTTPException(404, "Resource not found.")
    course = await SubjectService.get_for_user(db, material.subject_id, user.id)
    student = await db.scalar(select(User).join(TeacherStudentLink, TeacherStudentLink.student_id == User.id)
        .where(User.email == body.student_email.strip().lower(), TeacherStudentLink.teacher_id == user.id, TeacherStudentLink.accepted.is_(True)))
    if not student:
        raise HTTPException(409, "Ask the student to accept your dashboard invitation first.")
    subject = await db.scalar(select(Subject).where(Subject.user_id == student.id, Subject.normalized_name == course.normalized_name))
    if not subject:
        subject = Subject(user_id=student.id, name=course.name, normalized_name=course.normalized_name, color=course.color)
        db.add(subject)
        await db.flush()
    student_lesson_id = None
    if material.lesson_id:
        teacher_lesson = await db.get(Lesson, material.lesson_id)
        if teacher_lesson:
            student_lesson = await db.scalar(select(Lesson).where(
                Lesson.subject_id == subject.id,
                Lesson.normalized_title == teacher_lesson.normalized_title,
            ))
            if student_lesson is None:
                student_lesson = Lesson(
                    subject_id=subject.id,
                    title=teacher_lesson.title,
                    normalized_title=teacher_lesson.normalized_title,
                    description=teacher_lesson.description,
                    order_index=teacher_lesson.order_index,
                )
                db.add(student_lesson)
                await db.flush()
            student_lesson_id = student_lesson.id
    for q in body.questions:
        best = retrieve(material.chunks, q.text + " " + q.rubric, 1)[0]
        q.source = material.chunks.index(best)
    return await persist(db, student.id, subject, body.title, "Teacher assessment", body.questions, material.chunks, user.id, student_lesson_id)


@router.post("/generate", response_model=ModelPaperResponse)
async def generate(subject_id: str = Form(...), count: int = Form(ge=1, le=15),
                   lesson_id: str | None = Form(None),
                   focus: str = Form("", max_length=500), difficulty: str = Form("mixed",max_length=24),
                   medium: Literal["en", "si", "ta"] = Form("en"),
                   question_types: str = Form("[\"mcq\",\"structured\",\"essay\"]"),
                   title: str = Form("", max_length=200),
                   text_sources: str = Form("[]", max_length=1_000_000), files: list[UploadFile] = File(default=[]),
                   user: User = AUTH, db: AsyncSession = DB):
    subject = await SubjectService.get_for_user(db, subject_id, user.id)
    if lesson_id and not await db.scalar(select(Lesson.id).where(Lesson.id == lesson_id, Lesson.subject_id == subject.id)):
        raise HTTPException(404, "Lesson not found.")
    try:
        notes = json.loads(text_sources)
        if not isinstance(notes,list) or not all(isinstance(n,dict) and isinstance(n.get("text"),str) and isinstance(n.get("title"),str) for n in notes):
            raise ValueError()
    except ValueError:
        raise HTTPException(422,"Invalid text resources.")
    if not 1 <= len(notes)+len(files) <= 20:
        raise HTTPException(422,"Select between one and twenty resources.")
    if sum(f.size or 0 for f in files) + len(text_sources.encode()) > 50*1024*1024:
        raise HTTPException(413, "Select up to 50 MB.")
    groups = [await ai_call("extract", {"title":n["title"],"text":n["text"]}) for n in notes]
    groups.extend([await indexed_file(f,medium) for f in files])
    if not focus.strip():
        raise HTTPException(422, "Enter a unit or topic focus so questions target lesson content, not book front matter.")
    groups = [learning_content(chunks) for chunks in groups]
    ranked = [retrieve(chunks, focus, 24) for chunks in groups]
    evidence = [group[i] for i in range(24) for group in ranked if i < len(group)][:24]
    if not evidence:
        raise HTTPException(422, "No lesson content matched that unit or topic. Check the focus or upload a resource with readable unit text.")
    try:
        requested_types = json.loads(question_types)
        if not isinstance(requested_types, list) or not requested_types or any(t not in {"mcq", "structured", "essay"} for t in requested_types):
            raise ValueError()
    except (TypeError, ValueError):
        raise HTTPException(422, "Select at least one valid question type.")
    questions = await _generate_unique_questions(
        count=count,
        difficulty=difficulty,
        subject_name=subject.name,
        focus=focus,
        question_types=requested_types,
        language=medium,
        evidence=evidence,
    )
    if len(questions) != count:
        raise HTTPException(502, "The generated paper did not contain enough unique valid questions and keys. Please generate again.")
    paper_title = title.strip() or f"{subject.name} practice paper"
    teacher_id = user.id if user.role == "teacher" else None
    return await persist(db, user.id, subject, paper_title, focus, questions, evidence, teacher_id=teacher_id, lesson_id=lesson_id)

