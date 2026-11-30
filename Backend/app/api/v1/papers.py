import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pydantic import BaseModel, ValidationError

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, exists, or_, and_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.assessment import CourseMaterial, ModelPaper, PaperAttempt, StudentMastery, TeacherStudentLink, TuitionEnrollment, PaperDefinition
from app.models.subject import Lesson, Subject
from app.services.learning import ai_call, guide, learning_content, retrieve, revise, suggest
from app.models.user import User
from app.services.subject_service import SubjectService
from app.schemas.assessment import (
    ModelPaperCreate,
    ModelPaperResponse,
    PaperAttemptCreate,
    PaperAttemptResponse,
    PaperAttemptReview,
    TeacherStudentLinkCreate,
)

router = APIRouter()


class PaperScheduleUpdate(BaseModel):
    available_from: datetime | None = None
    due_at: datetime | None = None


class AdaptivePracticeResponse(BaseModel):
    paper: ModelPaperResponse
    focus_topics: list[str]
    explanation: str
    exercises: list[str]


def _utc_now():
    return datetime.now(timezone.utc)


def _as_utc(value):
    return value.replace(tzinfo=timezone.utc) if value and value.tzinfo is None else value


def _ensure_paper_open(paper):
    now = _utc_now()
    opens = _as_utc(paper.available_from)
    closes = _as_utc(paper.due_at)
    if opens and now < opens:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This paper is not open yet.")
    if closes and now >= closes:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "The paper time has ended; answers can no longer be submitted or edited.")


@router.get("", response_model=list[ModelPaperResponse])
async def list_model_papers(
    subject_id: str | None = Query(default=None, max_length=36),
    lesson_id: str | None = Query(default=None, max_length=36),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(ModelPaper)
        .outerjoin(PaperDefinition, PaperDefinition.paper_id == ModelPaper.id)
        .where(
            (ModelPaper.student_id == current_user.id)
            | (PaperDefinition.teacher_id == current_user.id)
        )
    )
    if subject_id:
        query = query.where(ModelPaper.subject_id == subject_id)
    if lesson_id:
        query = query.where(ModelPaper.lesson_id == lesson_id)
    result = await db.execute(query.order_by(ModelPaper.created_at.desc()))
    seen = set()
    unique = []
    for p in result.scalars().all():
        if p.id not in seen:
            seen.add(p.id)
            unique.append(p)
    return unique


@router.get("/mastery")
async def list_mastery(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(StudentMastery, Subject)
        .join(Subject, Subject.id == StudentMastery.subject_id)
        .where(StudentMastery.student_id == current_user.id)
        .order_by(StudentMastery.next_review_due.asc())
    )
    return [
        {
            "subject_id": mastery.subject_id,
            "subject_name": subject.name,
            "mastery_level": mastery.mastery_level,
            "next_review_due": mastery.next_review_due,
        }
        for mastery, subject in result.all()
    ]


def _extract_questions_from_text(content: str) -> list[dict]:
    if not content:
        return []
    # Drop answer key section if present
    main_body = re.split(r'^\s*#{0,6}\s*Answer Key and Marking Scheme\s*$', content, flags=re.MULTILINE | re.IGNORECASE)[0]
    blocks = re.split(r'\n(?=\d+\.\s)', main_body.strip())
    extracted = []
    for i, blk in enumerate(blocks, 1):
        lines = [ln.strip() for ln in blk.strip().splitlines() if ln.strip()]
        if not lines:
            continue
        first_line = lines[0]
        m = re.match(r'^\d+\.\s*(.*?)(?:\s*\((\d+)\s*marks?\))?(?:\s*\[.*?\])?$', first_line, re.IGNORECASE)
        text = m.group(1).strip() if m else first_line
        marks = int(m.group(2)) if m and m.group(2) else 1
        options = []
        for line in lines[1:]:
            opt_m = re.match(r'^[A-D]\.\s*(.*)$', line)
            if opt_m:
                options.append(opt_m.group(1).strip())
        extracted.append({
            "number": i,
            "text": text,
            "options": options,
            "key": 0,
            "marks": marks,
            "rubric": "",
            "model_answer": "",
            "approved": True
        })
    return extracted


@router.get("/feedback/{subject_id}")
async def feedback(
    subject_id: str,
    lesson_id: str | None = Query(default=None, max_length=36),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    # 1. Fetch papers for this subject
    papers_query = select(ModelPaper).where(ModelPaper.subject_id == subject.id)
    if lesson_id:
        owned_lesson = await db.scalar(select(Lesson).where(Lesson.id == lesson_id, Lesson.subject_id == subject.id))
        if owned_lesson is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Lesson not found.")
        papers_query = papers_query.where(ModelPaper.lesson_id == lesson_id)
    papers_query = papers_query.order_by(ModelPaper.created_at.desc())
    papers_result = await db.execute(papers_query)
    papers = list(papers_result.scalars().all())

    # 2. Fetch attempts
    if current_user.role == "teacher":
        attempts_query = (
            select(PaperAttempt, User.full_name, User.email)
            .join(ModelPaper, ModelPaper.id == PaperAttempt.paper_id)
            .join(User, User.id == PaperAttempt.student_id)
            .where(ModelPaper.subject_id == subject_id)
            .order_by(PaperAttempt.created_at.desc())
        )
    else:
        attempts_query = (
            select(PaperAttempt, User.full_name, User.email)
            .join(ModelPaper, ModelPaper.id == PaperAttempt.paper_id)
            .join(User, User.id == PaperAttempt.student_id)
            .where(ModelPaper.subject_id == subject_id, PaperAttempt.student_id == current_user.id)
            .order_by(PaperAttempt.created_at.desc())
        )
    if lesson_id:
        attempts_query = attempts_query.where(ModelPaper.lesson_id == lesson_id)
    attempts_result = await db.execute(attempts_query)
    attempts_with_users = attempts_result.all()

    attempts_by_paper = {}
    all_attempt_responses = []
    for att, student_name, student_email in attempts_with_users:
        attempts_by_paper.setdefault(att.paper_id, []).append((att, student_name, student_email))
        all_attempt_responses.append({
            **PaperAttemptResponse.model_validate(att).model_dump(),
            "student_name": student_name,
            "student_email": student_email,
        })

    # 3. Analyze question performance per paper
    diagnostics_by_paper = []
    total_hard_questions = 0
    total_questions_analyzed = 0
    total_earned_all = 0.0
    total_possible_all = 0.0

    for paper in papers:
        defn = await db.get(PaperDefinition, paper.id)
        questions = defn.questions if defn and defn.questions else []
        if not questions and paper.content:
            questions = _extract_questions_from_text(paper.content)
        paper_attempts = attempts_by_paper.get(paper.id, [])

        question_stats = []
        for i, q in enumerate(questions):
            q_marks = q.get("marks", 1)
            q_options = q.get("options", [])
            q_key = q.get("key", 0)

            att_count = 0
            correct_count = 0
            points_earned = 0.0
            points_possible = 0.0

            for att, _, _ in paper_attempts:
                att_count += 1
                points_possible += q_marks
                try:
                    ans_list = json.loads(att.answer)
                    if isinstance(ans_list, list) and i < len(ans_list):
                        ans_val = ans_list[i]
                        if q_options:
                            if ans_val == q_key:
                                correct_count += 1
                                points_earned += q_marks
                        else:
                            if att.final_score is not None and att.total_score and att.total_score > 0:
                                ratio = att.final_score / att.total_score
                                points_earned += q_marks * ratio
                                if ratio >= 0.6:
                                    correct_count += 1
                            else:
                                points_earned += q_marks * 0.7
                                correct_count += 1
                except Exception:
                    if f"Q{i+1}: {q_marks}/" in (att.suggested_marking or ""):
                        correct_count += 1
                        points_earned += q_marks
                    elif att.final_score and att.total_score and (att.final_score / att.total_score) >= 0.6:
                        correct_count += 1
                        points_earned += q_marks

            success_rate = round((correct_count / att_count * 100), 1) if att_count > 0 else 0.0
            is_hard = (att_count > 0 and success_rate < 50.0) or (att_count > 0 and points_possible > 0 and (points_earned / points_possible) < 0.5)

            if is_hard:
                total_hard_questions += 1
            if att_count > 0:
                total_questions_analyzed += 1
                total_earned_all += points_earned
                total_possible_all += points_possible

            question_status = "hard" if is_hard else ("mastered" if (att_count > 0 and success_rate >= 70.0) else ("moderate" if att_count > 0 else "unattempted"))

            question_stats.append({
                "number": i + 1,
                "text": q.get("text", f"Question {i + 1}"),
                "options": q_options,
                "key": q_key,
                "rubric": q.get("rubric", ""),
                "model_answer": q.get("model_answer", ""),
                "marks": q_marks,
                "attempts_count": att_count,
                "correct_count": correct_count,
                "success_rate": success_rate,
                "is_hard": is_hard,
                "status": question_status,
                "approved": q.get("approved", False),
            })

        avg_score = round(sum(att.final_score or (att.learning and att.learning.get("objective", 0)) or 0 for att, _, _ in paper_attempts) / len(paper_attempts), 1) if paper_attempts else 0.0
        max_score = sum(q["marks"] for q in question_stats) if question_stats else 10
        paper_rate = round((sum(q["success_rate"] for q in question_stats) / len(question_stats)), 1) if question_stats and any(q["attempts_count"] > 0 for q in question_stats) else 0.0

        # Rank each student by their best teacher-approved result for this paper.
        best_result_by_student = {}
        for attempt, student_name, student_email in paper_attempts:
            if attempt.review_status != "approved" or attempt.final_score is None or not attempt.total_score:
                continue
            result_entry = {
                "student_id": attempt.student_id,
                "student_name": student_name or "Student",
                "student_email": student_email,
                "final_score": attempt.final_score,
                "total_score": attempt.total_score,
                "percentage": round(attempt.final_score / attempt.total_score * 100, 1),
                "submitted_at": attempt.created_at,
            }
            previous = best_result_by_student.get(attempt.student_id)
            if previous is None or result_entry["percentage"] > previous["percentage"]:
                best_result_by_student[attempt.student_id] = result_entry
        ranked_students = sorted(
            best_result_by_student.values(),
            key=lambda item: (-item["percentage"], -item["final_score"], item["student_name"].lower()),
        )
        for rank, result_entry in enumerate(ranked_students, 1):
            result_entry["rank"] = rank

        diagnostics_by_paper.append({
            "paper_id": paper.id,
            "title": paper.title,
            "created_at": paper.created_at,
            "attempts_count": len(paper_attempts),
            "average_score": avg_score,
            "max_score": max_score,
            "success_rate": paper_rate,
            "hard_questions_count": sum(1 for q in question_stats if q["is_hard"]),
            "questions": question_stats,
            "rankings": ranked_students,
            "attempts": [
                {
                    "id": a.id,
                    "student_name": sname,
                    "student_email": semail,
                    "submitted_at": a.created_at,
                    "final_score": a.final_score,
                    "total_score": a.total_score,
                    "review_status": a.review_status,
                    "suggested_marking": a.suggested_marking,
                    "teacher_feedback": a.teacher_feedback,
                    "learning": a.learning,
                    "answer": a.answer,
                }
                for a, sname, semail in paper_attempts
            ],
        })

    overall_accuracy = round((total_earned_all / total_possible_all * 100), 1) if total_possible_all > 0 else 0.0

    return {
        "diagnostic_papers": diagnostics_by_paper,
        "summary": {
            "total_papers": len(papers),
            "total_attempts": len(attempts_with_users),
            "hard_questions_count": total_hard_questions,
            "overall_accuracy": overall_accuracy,
            "questions_analyzed": total_questions_analyzed,
        },
        "attempts": all_attempt_responses,
    }


async def _learning_gap_report(subject_id: str, current_user: User, db: AsyncSession, lesson_id: str | None = None) -> dict:
    if current_user.role != "student":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Student access is required for a personal learning-gap report.")
    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    if lesson_id:
        owned_lesson = await db.scalar(select(Lesson).where(Lesson.id == lesson_id, Lesson.subject_id == subject.id))
        if owned_lesson is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Lesson not found.")
    papers_result = await db.execute(
        select(ModelPaper).where(
            ModelPaper.subject_id == subject.id,
            ModelPaper.student_id == current_user.id,
            *([ModelPaper.lesson_id == lesson_id] if lesson_id else []),
        )
    )
    papers = list(papers_result.scalars().all())
    if not papers:
        return {"subject_id": subject.id, "subject_name": subject.name, "topics": [], "analyzed_answers": 0, "unmapped_answers": 0}

    paper_ids = [paper.id for paper in papers]
    definitions_result = await db.execute(select(PaperDefinition).where(PaperDefinition.paper_id.in_(paper_ids)))
    definitions = {definition.paper_id: definition for definition in definitions_result.scalars().all()}
    paper_map = {paper.id: paper for paper in papers}
    attempts_result = await db.execute(
        select(PaperAttempt).where(
            PaperAttempt.paper_id.in_(paper_ids),
            PaperAttempt.student_id == current_user.id,
        ).order_by(PaperAttempt.created_at.asc())
    )

    stats = defaultdict(lambda: {"attempted": 0, "correct": 0, "earned": 0.0, "possible": 0.0, "misconceptions": Counter()})
    analyzed_answers = 0
    unmapped_answers = 0
    for attempt in attempts_result.scalars().all():
        definition = definitions.get(attempt.paper_id)
        questions = definition.questions if definition and definition.questions else []
        try:
            answers = json.loads(attempt.answer)
        except (TypeError, ValueError):
            continue
        if not isinstance(answers, list):
            continue
        for index, question in enumerate(questions):
            options = question.get("options") or []
            if index >= len(answers) or not options:
                continue
            answer = answers[index]
            key = question.get("key")
            if type(answer) is not int or not 0 <= answer < len(options) or type(key) is not int:
                continue
            topic = str(question.get("topic") or question.get("concept") or paper_map[attempt.paper_id].prompt or "General concepts").strip()
            topic = re.sub(r"\s+", " ", topic)[:120] or "General concepts"
            row = stats[topic]
            try:
                marks = max(1.0, float(question.get("marks", 1) or 1))
            except (TypeError, ValueError):
                marks = 1.0
            correct = answer == key
            row["attempted"] += 1
            row["correct"] += int(correct)
            row["earned"] += marks if correct else 0.0
            row["possible"] += marks
            analyzed_answers += 1
            if not question.get("topic") and not question.get("concept"):
                unmapped_answers += 1
            if not correct:
                labels = question.get("option_misconceptions") or []
                if len(labels) == len(options) and str(labels[answer]).strip():
                    row["misconceptions"][str(labels[answer]).strip()] += 1

    topics = []
    for name, row in stats.items():
        accuracy = round(row["earned"] / row["possible"] * 100, 1) if row["possible"] else 0.0
        level = "strong" if accuracy >= 80 else "developing" if accuracy >= 60 else "weak"
        misconceptions = [
            {"description": label, "occurrences": count}
            for label, count in row["misconceptions"].most_common(3)
        ]
        repeated = [item for item in misconceptions if item["occurrences"] >= 2]
        if repeated:
            diagnosis = f"Repeated confusion: {repeated[0]['description']}"
        elif level == "weak":
            diagnosis = "Needs focused review and more practice."
        elif level == "developing":
            diagnosis = "Developing; targeted practice can strengthen recall."
        else:
            diagnosis = "Strong performance so far."
        topics.append({
            "topic": name,
            "attempted_questions": row["attempted"],
            "accuracy": accuracy,
            "level": level,
            "diagnosis": diagnosis,
            "misconceptions": misconceptions,
        })
    topics.sort(key=lambda item: (item["accuracy"], -item["attempted_questions"], item["topic"].casefold()))
    return {
        "subject_id": subject.id,
        "subject_name": subject.name,
        "topics": topics,
        "analyzed_answers": analyzed_answers,
        "unmapped_answers": unmapped_answers,
    }


@router.get("/learning-gaps/{subject_id}")
async def learning_gaps(
    subject_id: str,
    lesson_id: str | None = Query(default=None, max_length=36),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _learning_gap_report(subject_id, current_user, db, lesson_id)


@router.post("/adaptive-practice/{subject_id}", response_model=AdaptivePracticeResponse, status_code=status.HTTP_201_CREATED)
async def create_adaptive_practice(
    subject_id: str,
    lesson_id: str | None = Query(default=None, max_length=36),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    report = await _learning_gap_report(subject_id, current_user, db, lesson_id)
    weak_topics = [topic for topic in report["topics"] if topic["level"] != "strong"][:2]
    if not weak_topics:
        raise HTTPException(status.HTTP_409_CONFLICT, "Complete a topic-mapped assessment first so NeuroLearn can target your practice.")

    subject = await SubjectService.get_for_user(db, subject_id, current_user.id)
    materials_query = select(CourseMaterial).where(
        CourseMaterial.subject_id == subject.id,
        CourseMaterial.is_published.is_(True),
    )
    if lesson_id:
        materials_query = materials_query.where(CourseMaterial.lesson_id == lesson_id)
    materials_result = await db.execute(materials_query)
    materials = list(materials_result.scalars().all())
    source_chunks = [chunk for material in materials for chunk in (material.chunks or [])]
    if not source_chunks:
        papers_result = await db.execute(
            select(PaperDefinition).join(ModelPaper, ModelPaper.id == PaperDefinition.paper_id).where(
                ModelPaper.subject_id == subject.id,
                ModelPaper.student_id == current_user.id,
                *([ModelPaper.lesson_id == lesson_id] if lesson_id else []),
            )
        )
        source_chunks = [chunk for definition in papers_result.scalars().all() for chunk in (definition.chunks or [])]
    source_chunks = learning_content(source_chunks)
    selected_evidence = []
    seen = set()
    for topic in weak_topics:
        for chunk in retrieve(source_chunks, topic["topic"], 6):
            key = (chunk.get("document"), chunk.get("page"), chunk.get("excerpt"))
            if key not in seen:
                seen.add(key)
                selected_evidence.append(chunk)
    if not selected_evidence:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Upload readable resources for this subject before generating targeted practice.")

    topic_names = [topic["topic"] for topic in weak_topics]
    focus = "; ".join(topic_names)
    targeted_misconceptions = [
        {"topic": topic["topic"], **item}
        for topic in weak_topics
        for item in topic["misconceptions"]
        if item["occurrences"] >= 2
    ]
    raw = await ai_call("run", {
        "operation": "generate",
        "context": {
            "count": 5,
            "difficulty": "targeted",
            "subject": subject.name,
            "focus": focus,
            "focus_topics": topic_names,
            "diagnosed_misconceptions": targeted_misconceptions,
            "question_types": ["mcq"],
            "language": "en",
            "evidence": selected_evidence,
        },
    })
    if raw.get("_fallback"):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Personalized practice needs a configured AI provider. Configure one and try again.")

    from app.api.v1.classroom import Question, persist
    questions = []
    try:
        for item in raw.get("questions", []):
            question = Question.model_validate(item)
            if not question.topic or question.topic.casefold() not in {name.casefold() for name in topic_names}:
                question.topic = topic_names[len(questions) % len(topic_names)]
            questions.append(question)
        if len(questions) != 5 or any(not question.options or question.source >= len(selected_evidence) for question in questions):
            raise ValueError("Expected five tagged multiple-choice questions.")
    except (TypeError, ValueError, ValidationError) as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The AI did not return five valid topic-tagged questions. Please try again.") from error

    title = f"Personalized practice: {focus}"[:200]
    paper = await persist(db, current_user.id, subject, title, focus, questions, selected_evidence, lesson_id=lesson_id)
    weakest = weak_topics[0]
    try:
        guidance = await ai_call("run", {
            "operation": "learn",
            "context": {
                "subject": subject.name,
                "concept": weakest["topic"],
                "result": weakest["diagnosis"],
                "passages": selected_evidence[:3],
            },
        })
        explanation = str(guidance.get("explanation") or "Review the cited resource passages before attempting the targeted questions.")
        raw_exercises = guidance.get("exercises") or []
        exercises = raw_exercises if isinstance(raw_exercises, list) else []
    except HTTPException:
        explanation = f"Review the uploaded resources for {weakest['topic']}, then try the new targeted practice paper."
        exercises = []
    return {
        "paper": ModelPaperResponse.model_validate(paper),
        "focus_topics": topic_names,
        "explanation": explanation,
        "exercises": exercises,
    }


@router.post("", response_model=ModelPaperResponse, status_code=status.HTTP_201_CREATED)
async def save_model_paper(
    data: ModelPaperCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    subject_result = await db.execute(
        select(Subject).where(Subject.id == data.subject_id, Subject.user_id == current_user.id)
    )
    subject = subject_result.scalar_one_or_none()
    if subject is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Subject not found.")
    if data.lesson_id:
        lesson = await db.scalar(select(Lesson.id).where(
            Lesson.id == data.lesson_id,
            Lesson.subject_id == subject.id,
        ))
        if lesson is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Lesson not found.")
    paper = ModelPaper(
        student_id=current_user.id,
        subject_id=subject.id,
        lesson_id=data.lesson_id,
        subject_name=subject.name,
        title=data.title.strip(),
        prompt=data.prompt,
        content=data.content,
        sources=data.sources,
    )
    db.add(paper)
    await db.commit()
    await db.refresh(paper)
    return paper


@router.get("/{paper_id}/attempts", response_model=list[PaperAttemptResponse])
async def list_attempts(
    paper_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    paper = await _owned_paper(db, paper_id, current_user.id)
    result = await db.execute(
        select(PaperAttempt).where(
            PaperAttempt.paper_id == paper.id,
            PaperAttempt.student_id == current_user.id,
        ).order_by(PaperAttempt.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("/{paper_id}/attempts", response_model=PaperAttemptResponse, status_code=status.HTTP_201_CREATED)
async def save_attempt(
    paper_id: str,
    data: PaperAttemptCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    paper = await _owned_paper(db, paper_id, current_user.id)
    if current_user.role != "student":
        raise HTTPException(403, "Student account required.")
    _ensure_paper_open(paper)
    existing = await db.scalar(select(PaperAttempt).where(
        PaperAttempt.paper_id == paper.id,
        PaperAttempt.student_id == current_user.id,
    ).order_by(PaperAttempt.created_at.desc()))
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already submitted this paper. Edit your existing submission before the finish time.")
    definition = await db.get(PaperDefinition, paper.id)
    questions = definition.questions if definition else []
    objective = 0
    objective_max = 0
    written = []
    weak = []
    lines = []
    if questions:
        try:
            answers = json.loads(data.answer)
            if not isinstance(answers, list) or len(answers) != len(questions):
                raise ValueError()
            for i, (question, answer) in enumerate(zip(questions, answers), 1):
                if question["options"]:
                    if type(answer) is not int or not 0 <= answer < len(question["options"]):
                        raise ValueError()
                    points = question["marks"] if answer == question["key"] else 0
                    objective += points
                    objective_max += question["marks"]
                    if not points:
                        weak.append(question["text"])
                    lines.append(f"Q{i}: {points}/{question['marks']} (choice {chr(65+answer)}).")
                else:
                    if not isinstance(answer,str) or not answer.strip():
                        raise ValueError()
                    written.append((i,question,answer))
        except (TypeError, ValueError):
            raise HTTPException(422,"Answer each question with a valid choice or written response.")
    else:
        written.append((1, {"text":paper.content, "marks":100, "rubric":"Use the paper's marking scheme, scaled to 100."}, data.answer))

    maximum = objective_max + sum(q["marks"] for _,q,_ in written)
    details = {"objective":objective, "objective_max":objective_max, "maximum":maximum,
               "focus":" ".join(weak or [q["text"] for _,q,_ in written]) or paper.subject_name}
    attempt = PaperAttempt(paper_id=paper.id, student_id=current_user.id, answer=data.answer,
                           learning=details, suggested_marking="\n".join(lines) or "Awaiting teacher marking.")
    db.add(attempt)
    if not written:
        attempt.review_status = "approved"
        attempt.final_score, attempt.total_score = objective, maximum
        await revise(db, paper, current_user.id)
    await db.commit()
    for i, q, answer in written:
        reason = await suggest(q["text"], answer, q["marks"], q["rubric"])
        lines.append(f"Q{i}: {reason}")
    attempt.suggested_marking = "\n".join(lines)
    if not written:
        guidance = await guide(paper, definition.chunks, details["focus"], attempt.suggested_marking)
        attempt.learning = {**details, **guidance}
    await db.commit()
    return attempt


@router.patch("/{paper_id}/attempts/{attempt_id}", response_model=PaperAttemptResponse)
async def edit_attempt(
    paper_id: str,
    attempt_id: str,
    data: PaperAttemptCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    paper = await _owned_paper(db, paper_id, current_user.id)
    if current_user.role != "student":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Student account required.")
    _ensure_paper_open(paper)
    attempt = await db.scalar(select(PaperAttempt).where(
        PaperAttempt.id == attempt_id,
        PaperAttempt.paper_id == paper.id,
        PaperAttempt.student_id == current_user.id,
    ))
    if attempt is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Your submission was not found.")

    definition = await db.get(PaperDefinition, paper.id)
    questions = definition.questions if definition else []
    objective = 0
    objective_max = 0
    written = []
    feedback_topics = []
    lines = []
    if questions:
        try:
            answers = json.loads(data.answer)
            if not isinstance(answers, list) or len(answers) != len(questions):
                raise ValueError()
            for i, (question, answer) in enumerate(zip(questions, answers), 1):
                if question.get("options"):
                    if type(answer) is not int or not 0 <= answer < len(question["options"]):
                        raise ValueError()
                    points = question["marks"] if answer == question.get("key") else 0
                    objective += points
                    objective_max += question["marks"]
                    if not points:
                        feedback_topics.append(question["text"])
                    lines.append(f"Q{i}: {points}/{question['marks']} (choice {chr(65 + answer)}).")
                elif isinstance(answer, str) and answer.strip():
                    written.append((i, question, answer))
                else:
                    raise ValueError()
        except (TypeError, ValueError, KeyError):
            raise HTTPException(422, "Answer every question with a valid choice or written response.")
    else:
        written.append((1, {"text": paper.content, "marks": 100, "rubric": "Use the paper's marking scheme, scaled to 100."}, data.answer))

    maximum = objective_max + sum(q["marks"] for _, q, _ in written)
    details = {"objective": objective, "objective_max": objective_max, "maximum": maximum,
               "focus": " ".join(feedback_topics or [q["text"] for _, q, _ in written]) or paper.subject_name}
    attempt.answer = data.answer
    attempt.learning = details
    attempt.review_status = "awaiting_teacher_review" if written else "approved"
    attempt.final_score = None if written else objective
    attempt.total_score = None if written else maximum
    attempt.reviewed_by = None
    attempt.teacher_feedback = None
    attempt.suggested_marking = "\n".join(lines) or "Awaiting teacher marking."
    for i, question, answer in written:
        reason = await suggest(question["text"], answer, question["marks"], question.get("rubric", ""))
        lines.append(f"Q{i}: {reason}")
    attempt.suggested_marking = "\n".join(lines)
    if not written:
        await revise(db, paper, current_user.id)
    await db.commit()
    if not written:
        guidance = await guide(paper, definition.chunks if definition else paper.sources,
                               details["focus"], attempt.suggested_marking)
        attempt.learning = {**details, **guidance}
        await db.commit()
    return attempt


@router.post("/teacher/students", status_code=status.HTTP_201_CREATED)
async def link_student(
    data: TeacherStudentLinkCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_teacher(current_user)
    result = await db.execute(select(User).where(User.email == data.student_email.strip().lower()))
    student = result.scalar_one_or_none()
    if student is None or student.role != "student":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Student account not found.")
    link = TeacherStudentLink(teacher_id=current_user.id, student_id=student.id)
    db.add(link)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This student is already linked to your account.")
    return {"student_id": student.id, "email": student.email, "full_name": student.full_name}


@router.get("/invitations")
async def invitations(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    rows = await db.execute(select(TeacherStudentLink.id, User.full_name).join(User, User.id == TeacherStudentLink.teacher_id)
                            .where(TeacherStudentLink.student_id == current_user.id, TeacherStudentLink.accepted.is_(False)))
    return [dict(row._mapping) for row in rows]


@router.post("/invitations/{link_id}")
async def accept(link_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    link = await db.get(TeacherStudentLink, link_id)
    if not link or link.student_id != current_user.id:
        raise HTTPException(404, "Invitation not found.")
    link.accepted = True
    await db.commit()
    return {"accepted":True}


@router.get("/{paper_id}/questions")
async def questions(paper_id: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    paper = await _owned_paper(db, paper_id, current_user.id)
    opens = _as_utc(paper.available_from)
    if current_user.role == "student" and opens and _utc_now() < opens:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This paper is not open yet.")
    definition = await db.get(PaperDefinition, paper_id)
    if definition and definition.questions:
        return [
            {
                **{k: q[k] for k in ("text", "options", "marks", "topic") if k in q},
                "question_type": q.get("question_type") or ("mcq" if q.get("options") else "structured"),
            }
            for q in definition.questions
        ]
    prompt = re.split(r'^\s*#{0,6}\s*Answer Key and Marking Scheme\s*$', paper.content or "", flags=re.MULTILINE | re.IGNORECASE)[0].strip()
    if not prompt:
        return []
    return [{"text": prompt, "options": [], "marks": 100, "fallback": True}]


@router.post("/{paper_id}/questions/{question_index}/check")
async def check_objective_answer(paper_id: str, question_index: int, data: dict,
                                current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    paper = await _owned_paper(db, paper_id, current_user.id)
    if current_user.role == "student":
        _ensure_paper_open(paper)
    definition = await db.get(PaperDefinition, paper_id)
    questions = definition.questions if definition else []
    if not 0 <= question_index < len(questions):
        raise HTTPException(404, "Question not found.")
    question = questions[question_index]
    if not question.get("options"):
        raise HTTPException(422, "Written responses need teacher review.")
    answer = data.get("answer")
    if type(answer) is not int or not 0 <= answer < len(question["options"]):
        raise HTTPException(422, "Choose an answer before checking.")
    correct_index = question["key"]
    misconception = ""
    labels = question.get("option_misconceptions") or []
    if answer != correct_index and len(labels) == len(question["options"]):
        misconception = labels[answer].strip()
    return {"correct": answer == correct_index, "correct_index": correct_index,
            "correct_answer": question["options"][correct_index],
            "explanation": question.get("explanation") or question.get("model_answer") or question.get("rubric") or "Review the relevant course material and compare it with the correct choice.",
            "marks": question.get("marks", 1), "topic": question.get("topic", ""),
            "misconception": misconception}


@router.post("/{paper_id}/questions/{question_index}/explain")
async def explain_objective_question(paper_id: str, question_index: int,
                                     current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    paper = await _owned_paper(db, paper_id, current_user.id)
    definition = await db.get(PaperDefinition, paper_id)
    questions = definition.questions if definition else []
    if not 0 <= question_index < len(questions):
        raise HTTPException(404, "Question not found.")
    question = questions[question_index]
    if not question.get("options"):
        raise HTTPException(422, "Further AI explanation is available for multiple-choice questions.")
    from app.services.learning import ai_call
    passages = definition.chunks if definition else paper.sources or []
    result = await ai_call("run", {"operation": "learn", "context": {
        "subject": paper.subject_name, "concept": question["text"],
        "result": "Explain why the correct answer is " + question["options"][question["key"]] + ".",
        "passages": passages[:3],
    }})
    return {"explanation": result.get("explanation", "Review your course material for this concept.")}


@router.get("/teacher/review")
async def teacher_review_queue(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_teacher(current_user)
    result = await db.execute(
        select(PaperAttempt, ModelPaper, User, PaperDefinition)
        .join(ModelPaper, ModelPaper.id == PaperAttempt.paper_id)
        .join(User, User.id == PaperAttempt.student_id)
        .outerjoin(TeacherStudentLink, TeacherStudentLink.student_id == PaperAttempt.student_id)
        .outerjoin(PaperDefinition, PaperDefinition.paper_id == ModelPaper.id)
        .where(
            or_(
                PaperDefinition.teacher_id == current_user.id,
                and_(TeacherStudentLink.accepted.is_(True), TeacherStudentLink.teacher_id == current_user.id),
            ),
            PaperAttempt.review_status == "awaiting_teacher_review",
        )
        .order_by(PaperAttempt.created_at.asc())
    )
    return [
        {
            "attempt_id": attempt.id,
            "student_name": student.full_name,
            "student_email": student.email,
            "subject_name": paper.subject_name,
            "paper_title": paper.title,
            "paper_content": paper.content,
            "criteria": definition.questions if definition else [],
            "scoring": attempt.learning or {},
            "student_answer": attempt.answer,
            "suggested_marking": attempt.suggested_marking,
            "submitted_at": attempt.created_at,
        }
        for attempt, paper, student, definition in result.all()
    ]


@router.post("/teacher/review/{attempt_id}")
async def approve_attempt(
    attempt_id: str,
    data: PaperAttemptReview,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_teacher(current_user)
    if data.final_score > data.total_score:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Final score cannot exceed total marks.")
    result = await db.execute(
        select(PaperAttempt, ModelPaper).with_for_update(of=PaperAttempt)
        .join(ModelPaper, ModelPaper.id == PaperAttempt.paper_id)
        .outerjoin(TeacherStudentLink, TeacherStudentLink.student_id == PaperAttempt.student_id)
        .outerjoin(PaperDefinition, PaperDefinition.paper_id == ModelPaper.id)
        .where(
            or_(
                PaperDefinition.teacher_id == current_user.id,
                and_(TeacherStudentLink.accepted.is_(True), TeacherStudentLink.teacher_id == current_user.id),
            ),
            PaperAttempt.id == attempt_id,
            PaperAttempt.review_status == "awaiting_teacher_review",
        )
    )
    row = result.first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Reviewable submission not found.")
    attempt, paper = row
    details = attempt.learning or {}
    if "maximum" in details and (data.total_score != details["maximum"] or
            not details["objective"] <= data.final_score <= details["objective"] + details["maximum"] - details["objective_max"]):
        raise HTTPException(422, "Keep the exact choice marks and the paper total when grading written answers.")
    attempt.review_status = "approved"
    attempt.teacher_feedback = data.teacher_feedback.strip()
    attempt.final_score = data.final_score
    attempt.total_score = data.total_score
    attempt.reviewed_by = current_user.id

    definition = await db.get(PaperDefinition, paper.id)
    chunks = definition.chunks if definition else paper.sources
    guidance = await guide(paper, chunks, details.get("focus", paper.subject_name) + " " + data.teacher_feedback,
                           f"{data.final_score}/{data.total_score}. {data.teacher_feedback}")
    attempt.learning = {**details, **guidance}
    mastery = await revise(db, paper, attempt.student_id)
    await db.commit()
    return {
        "status": attempt.review_status,
        "mastery_level": mastery.mastery_level,
        "next_review_due": mastery.next_review_due,
    }


@router.post("/teacher/review/paper/{paper_id}/auto-mark")
async def auto_mark_paper_submissions(
    paper_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_teacher(current_user)
    paper, definition = await _owned_or_taught_paper(db, paper_id, current_user.id)
    if definition is None or definition.teacher_id != current_user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the paper's teacher can run bulk marking.")
    questions = definition.questions or []
    pending = (await db.execute(select(PaperAttempt).where(
        PaperAttempt.paper_id == paper.id,
        PaperAttempt.review_status == "awaiting_teacher_review",
    ).order_by(PaperAttempt.created_at.asc()))).scalars().all()
    if not pending:
        return {"marked": 0, "message": "There are no pending submissions to mark."}

    marked_count = 0
    for attempt in pending:
        try:
            answers = json.loads(attempt.answer)
        except (TypeError, ValueError):
            continue
        if not isinstance(answers, list) or len(answers) != len(questions):
            continue
        lines = []
        suggested_total = 0.0
        score_available = True
        for i, (question, answer) in enumerate(zip(questions, answers), 1):
            maximum = float(question.get("marks", 1))
            if question.get("options"):
                correct = type(answer) is int and answer == question.get("key")
                score = maximum if correct else 0.0
                lines.append(f"Q{i}: {score:g}/{maximum:g} ({'correct' if correct else 'incorrect'} choice).")
            else:
                suggestion = await suggest(question.get("text", ""), str(answer), maximum, question.get("rubric", ""))
                lines.append(f"Q{i}: {suggestion}")
                match = re.search(r"Suggested\s+([\d.]+)\s*/", suggestion, re.IGNORECASE)
                if match:
                    score = min(maximum, max(0.0, float(match.group(1))))
                else:
                    score_available = False
                    score = 0.0
            suggested_total += score
        attempt.suggested_marking = "\n".join(lines)
        learning = dict(attempt.learning or {})
        learning["ai_suggested_score"] = round(suggested_total, 2) if score_available else None
        learning["ai_marked_at"] = _utc_now().isoformat()
        attempt.learning = learning
        marked_count += 1
    await db.commit()
    return {"marked": marked_count,
            "message": f"AI marking suggestions refreshed for {marked_count} pending submission(s). Teacher approval is still required."}


def _require_teacher(user: User):
    if user.role != "teacher":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Teacher access is required.")


async def _owned_paper(db: AsyncSession, paper_id: str, student_id: str) -> ModelPaper:
    result = await db.execute(
        select(ModelPaper).where(
            ModelPaper.id == paper_id,
            or_(ModelPaper.student_id == student_id,
                exists(select(PaperDefinition.paper_id).where(PaperDefinition.paper_id == ModelPaper.id,
                                                              PaperDefinition.teacher_id == student_id)),
                exists(select(TuitionEnrollment.id).where(TuitionEnrollment.class_id == ModelPaper.tuition_class_id,
                                                           TuitionEnrollment.student_id == student_id)))
        )
    )
    paper = result.scalar_one_or_none()
    if paper is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Model paper not found.")
    return paper


class QuestionUpdate(BaseModel):
    questions: list[dict] | None = None
    approve_all: bool | None = None
    content: str | None = None


async def _owned_or_taught_paper(db: AsyncSession, paper_id: str, user_id: str) -> tuple[ModelPaper, PaperDefinition | None]:
    result = await db.execute(
        select(ModelPaper, PaperDefinition)
        .outerjoin(PaperDefinition, PaperDefinition.paper_id == ModelPaper.id)
        .where(
            ModelPaper.id == paper_id,
            (ModelPaper.student_id == user_id) | (PaperDefinition.teacher_id == user_id),
        )
    )
    row = result.first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Model paper not found.")
    return row[0], row[1]


@router.get("/{paper_id}")
async def get_paper(
    paper_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    paper, definition = await _owned_or_taught_paper(db, paper_id, current_user.id)
    return {
        **ModelPaperResponse.model_validate(paper).model_dump(),
        "available_from": _as_utc(paper.available_from),
        "due_at": _as_utc(paper.due_at),
        "questions": definition.questions if definition else [],
        "is_teacher": current_user.role == "teacher" or (definition and definition.teacher_id == current_user.id),
    }


@router.patch("/{paper_id}/schedule")
async def update_paper_schedule(
    paper_id: str,
    data: PaperScheduleUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    _require_teacher(current_user)
    paper, definition = await _owned_or_taught_paper(db, paper_id, current_user.id)
    owns_paper = paper.student_id == current_user.id or (definition is not None and definition.teacher_id == current_user.id)
    if not owns_paper:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the paper's teacher can set its time window.")
    if definition is not None and definition.teacher_id is None and paper.student_id == current_user.id:
        definition.teacher_id = current_user.id
    opens = _as_utc(data.available_from)
    closes = _as_utc(data.due_at)
    if opens and closes and closes <= opens:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "The finish time must be after the start time.")
    paper.available_from = opens
    paper.due_at = closes
    await db.commit()
    return {"available_from": _as_utc(paper.available_from), "due_at": _as_utc(paper.due_at)}


@router.patch("/{paper_id}/questions")
async def update_paper_questions(
    paper_id: str,
    data: QuestionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    paper, definition = await _owned_or_taught_paper(db, paper_id, current_user.id)
    if definition is None and data.questions is not None:
        definition = PaperDefinition(paper_id=paper.id, teacher_id=current_user.id, questions=[], chunks=[])
        db.add(definition)

    if data.questions is not None:
        updated_questions = data.questions
        if data.approve_all:
            for q in updated_questions:
                q["approved"] = True

        definition.questions = updated_questions
        lines = []
        for i, q in enumerate(updated_questions, 1):
            choices = "\n".join(f"{chr(65+j)}. {o}" for j, o in enumerate(q.get("options", [])))
            ans = f"\nModel Answer / Rubric: {q.get('model_answer') or q.get('rubric') or ''}"
            status_tag = " [APPROVED]" if q.get("approved") else " [PENDING APPROVAL]"
            lines.append(f"{i}. {q.get('text', '')} ({q.get('marks', 1)} marks){status_tag}\n{choices}{ans}".strip())
        paper.content = "\n\n".join(lines)
    if data.content is not None:
        paper.content = data.content
    await db.commit()
    return {"message": "Questions and answers updated successfully.", "questions": definition.questions if definition else []}
