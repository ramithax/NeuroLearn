import json
import re
import unicodedata
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.assessment import CourseMaterial, ModelPaper, PaperAttempt, PaperDefinition
from app.models.companion import (
    StudentKnowledgeGap,
    StudentLearningActivity,
    StudentTopicMastery,
)
from app.models.subject import Lesson, Subject


def normalize_topic(value: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", value).casefold()).strip()[:240]


def _answer_list(raw: str) -> list:
    try:
        parsed = json.loads(raw)
    except (TypeError, ValueError):
        return []
    return parsed if isinstance(parsed, list) else []


async def build_learning_snapshot(db: AsyncSession, student_id: str) -> dict:
    subject_rows = await db.execute(select(Subject).where(Subject.user_id == student_id).order_by(Subject.name))
    subjects = list(subject_rows.scalars().all())
    subject_ids = [subject.id for subject in subjects]
    subject_by_id = {subject.id: subject for subject in subjects}
    lesson_rows = await db.execute(select(Lesson).where(Lesson.subject_id.in_(subject_ids)).order_by(Lesson.order_index, Lesson.title))
    lessons = list(lesson_rows.scalars().all())
    lesson_by_id = {lesson.id: lesson for lesson in lessons}
    material_rows = await db.execute(select(CourseMaterial).where(
        CourseMaterial.subject_id.in_(subject_ids), CourseMaterial.is_published.is_(True)
    ))
    materials = list(material_rows.scalars().all())
    attempt_rows = await db.execute(select(PaperAttempt).where(PaperAttempt.student_id == student_id).order_by(PaperAttempt.created_at))
    student_attempts = list(attempt_rows.scalars().all())
    attempted_paper_ids = {attempt.paper_id for attempt in student_attempts}
    paper_query = select(ModelPaper).where(ModelPaper.student_id == student_id)
    if attempted_paper_ids:
        paper_query = select(ModelPaper).where(
            (ModelPaper.student_id == student_id) | ModelPaper.id.in_(attempted_paper_ids)
        )
    paper_rows = await db.execute(paper_query.order_by(ModelPaper.created_at.desc()))
    papers = list(paper_rows.scalars().all())
    paper_by_id = {paper.id: paper for paper in papers}
    definition_rows = await db.execute(select(PaperDefinition).where(PaperDefinition.paper_id.in_([p.id for p in papers]))) if papers else None
    definitions = {item.paper_id: item for item in definition_rows.scalars().all()} if definition_rows else {}
    attempts = [item for item in student_attempts if item.paper_id in paper_by_id]

    evidence_by_topic = defaultdict(lambda: {"attempted": 0, "correct": 0, "wrong": 0, "recent": None, "subject_id": None, "subject_name": None, "sources": set()})
    trend_stats = defaultdict(lambda: {"recent_correct": 0, "recent_total": 0, "previous_correct": 0, "previous_total": 0})
    trend_now = datetime.now(timezone.utc)
    topics = {}

    def register_topic(subject_id: str | None, name: str, source: str, *, assessed: bool = False,
                       subject_name_override: str | None = None):
        label = re.sub(r"\s+", " ", str(name or "")).strip()[:240]
        norm = normalize_topic(label)
        if not norm:
            return None
        key = (subject_id, norm)
        if key not in topics:
            subject = subject_by_id.get(subject_id)
            topics[key] = {
                "topic": label,
                "normalized_topic": norm,
                "subject_id": subject_id,
                "subject_name": subject.name if subject else (subject_name_override or "General learning"),
                "status": "not_studied",
                "confidence": 0.0,
                "accuracy": None,
                "attempted_questions": 0,
                "correct_answers": 0,
                "mistakes": 0,
                "evidence": [],
            }
        entry = topics[key]
        if subject_name_override and entry["subject_name"] == "General learning":
            entry["subject_name"] = subject_name_override
        if source not in entry["evidence"]:
            entry["evidence"].append(source)
        if source in {"opened_material", "requested_explanation", "student_reported_learning", "follow_up_check"} and not assessed:
            entry["status"] = "not_assessed"
        if assessed:
            entry["status"] = "learning"
        return key

    for lesson in lessons:
        register_topic(lesson.subject_id, lesson.title, "lesson_outline")
        map_data = lesson.concept_map if isinstance(lesson.concept_map, dict) else {}
        for node in map_data.get("nodes", []) if isinstance(map_data.get("nodes"), list) else []:
            if isinstance(node, dict) and node.get("title"):
                register_topic(lesson.subject_id, node["title"], "lesson_concept_map")

    for material in materials:
        lesson = lesson_by_id.get(material.lesson_id)
        if lesson:
            register_topic(material.subject_id, lesson.title, "uploaded_learning_material")

    for paper in papers:
        definition = definitions.get(paper.id)
        questions = definition.questions if definition and isinstance(definition.questions, list) else []
        for question in questions:
            if isinstance(question, dict):
                register_topic(paper.subject_id, question.get("topic") or question.get("concept") or paper.prompt, "generated_assessment")

    for attempt in attempts:
        paper = paper_by_id[attempt.paper_id]
        definition = definitions.get(paper.id)
        questions = definition.questions if definition and isinstance(definition.questions, list) else []
        answers = _answer_list(attempt.answer)
        for index, question in enumerate(questions):
            if not isinstance(question, dict) or index >= len(answers):
                continue
            options = question.get("options")
            key_value = question.get("key")
            answer = answers[index]
            if not isinstance(options, list) or not options or type(answer) is not int or type(key_value) is not int:
                continue
            if not (0 <= answer < len(options) and 0 <= key_value < len(options)):
                continue
            topic_name = question.get("topic") or question.get("concept") or paper.prompt or "General concepts"
            topic_key = register_topic(paper.subject_id, topic_name, "submitted_assessment", assessed=True,
                                       subject_name_override=paper.subject_name)
            if topic_key is None:
                continue
            stat = evidence_by_topic[topic_key]
            stat["attempted"] += 1
            correct = answer == key_value
            stat["correct"] += int(correct)
            stat["wrong"] += int(not correct)
            stat["recent"] = attempt.created_at
            stat["subject_id"] = paper.subject_id
            stat["subject_name"] = paper.subject_name
            attempt_time = attempt.created_at
            if attempt_time and attempt_time.tzinfo is None:
                attempt_time = attempt_time.replace(tzinfo=timezone.utc)
            if attempt_time:
                age = trend_now - attempt_time
                trend = trend_stats[(paper.subject_id, paper.subject_name)]
                if age <= timedelta(days=30):
                    trend["recent_total"] += 1
                    trend["recent_correct"] += int(correct)
                elif age <= timedelta(days=60):
                    trend["previous_total"] += 1
                    trend["previous_correct"] += int(correct)

    activity_rows = await db.execute(select(StudentLearningActivity).where(
        StudentLearningActivity.student_id == student_id,
        StudentLearningActivity.topic.is_not(None),
    ).order_by(StudentLearningActivity.created_at.desc()).limit(150))
    activities = list(activity_rows.scalars().all())
    for activity in activities:
        if activity.topic:
            topic_label = activity.topic
            if activity.activity_type == "opened_material" and activity.lesson_id in lesson_by_id:
                topic_label = lesson_by_id[activity.lesson_id].title
            key = register_topic(activity.subject_id, topic_label, activity.activity_type, assessed=False)
            if key:
                topics[key]["last_activity_at"] = activity.created_at.isoformat()

    result_topics = []
    for key, item in topics.items():
        stat = evidence_by_topic.get(key, {})
        attempted = stat.get("attempted", 0)
        correct = stat.get("correct", 0)
        mistakes = stat.get("wrong", 0)
        accuracy = round(correct * 100 / attempted, 1) if attempted else None
        confidence = round(min(0.95, attempted / (attempted + 4)), 2) if attempted else 0.0
        if attempted:
            if mistakes >= 2 or (accuracy is not None and accuracy < 60):
                status = "needs_practice"
            elif accuracy is not None and accuracy >= 85 and attempted >= 5:
                status = "mastered"
            else:
                status = "learning"
        else:
            status = "not_assessed"
        item.update({
            "status": status,
            "confidence": confidence,
            "accuracy": accuracy,
            "attempted_questions": attempted,
            "correct_answers": correct,
            "mistakes": mistakes,
            "evidence_count": attempted,
        })
        result_topics.append(item)

    topic_lookup = {(item["subject_id"], item["normalized_topic"]): item for item in result_topics}
    prerequisite_gaps = []
    for lesson in lessons:
        map_data = lesson.concept_map if isinstance(lesson.concept_map, dict) else {}
        nodes = map_data.get("nodes", []) if isinstance(map_data.get("nodes"), list) else []
        node_topics = {node.get("id"): normalize_topic(node.get("title", "")) for node in nodes if isinstance(node, dict)}
        for edge in map_data.get("edges", []) if isinstance(map_data.get("edges"), list) else []:
            if not isinstance(edge, dict) or edge.get("relation") != "prerequisite":
                continue
            prerequisite = topic_lookup.get((lesson.subject_id, node_topics.get(edge.get("source"), "")))
            dependent = topic_lookup.get((lesson.subject_id, node_topics.get(edge.get("target"), "")))
            if prerequisite and dependent and dependent["status"] == "needs_practice" and prerequisite["status"] != "mastered":
                prerequisite_gaps.append({
                    "topic": prerequisite["topic"], "subject_name": prerequisite["subject_name"],
                    "status": prerequisite["status"], "dependent_topic": dependent["topic"],
                    "reason": "Concept-map prerequisite for a topic with assessment difficulty; this prerequisite is not yet mastered.",
                })

    # Refresh stored topic status and evidence snapshots for the signed-in student.
    current_rows = await db.execute(select(StudentTopicMastery).where(StudentTopicMastery.student_id == student_id))
    existing_mastery = {(row.subject_id, row.normalized_topic): row for row in current_rows.scalars().all()}
    current_gap_rows = await db.execute(select(StudentKnowledgeGap).where(StudentKnowledgeGap.student_id == student_id))
    existing_gaps = {(row.subject_id, normalize_topic(row.topic)): row for row in current_gap_rows.scalars().all()}
    active_gap_keys = set()
    now = datetime.now(timezone.utc)
    for item in result_topics:
        mastery_key = (item["subject_id"], item["normalized_topic"])
        row = existing_mastery.get(mastery_key)
        if row is None:
            row = StudentTopicMastery(student_id=student_id, subject_id=item["subject_id"], topic=item["topic"], normalized_topic=item["normalized_topic"])
            db.add(row)
        row.topic = item["topic"]
        row.status = item["status"]
        row.confidence = item["confidence"]
        row.evidence_count = item["evidence_count"]
        row.accuracy = item["accuracy"]
        row.evidence = {"sources": item["evidence"], "attempted": item["attempted_questions"], "mistakes": item["mistakes"]}
        row.updated_at = now
        if item["status"] == "needs_practice":
            gap_key = (item["subject_id"], item["normalized_topic"])
            active_gap_keys.add(gap_key)
            gap = existing_gaps.get(gap_key)
            reason = "Repeated incorrect answers" if item["mistakes"] >= 2 else "Assessment accuracy below 60%"
            if gap is None:
                gap = StudentKnowledgeGap(student_id=student_id, subject_id=item["subject_id"], topic=item["topic"], reason=reason, confidence=item["confidence"])
                db.add(gap)
            gap.topic = item["topic"]
            gap.reason = reason
            gap.confidence = item["confidence"]
            gap.evidence = {"attempted": item["attempted_questions"], "correct": item["correct_answers"], "mistakes": item["mistakes"], "accuracy": item["accuracy"]}
            gap.is_active = True
            gap.updated_at = now
    for key, gap in existing_gaps.items():
        if key not in active_gap_keys:
            gap.is_active = False
            gap.updated_at = now
    await db.flush()

    gap_list = [
        {"topic": item["topic"], "subject_id": item["subject_id"], "subject_name": item["subject_name"],
         "reason": "Repeated incorrect answers" if item["mistakes"] >= 2 else "Assessment accuracy below 60%",
         "confidence": item["confidence"], "accuracy": item["accuracy"], "evidence_count": item["attempted_questions"]}
        for item in result_topics if item["status"] == "needs_practice"
    ]
    recommendations = sorted([
        {"topic": item["topic"], "subject": item["subject_name"],
         "reason": "Assessment evidence shows repeated difficulty."
         if item["status"] == "needs_practice" else "This topic has not been assessed yet.",
         "status": item["status"],
         "priority": 0 if item["status"] == "needs_practice" else 1}
        for item in result_topics if item["status"] in {"needs_practice", "not_assessed", "not_studied"}
    ], key=lambda item: (item["priority"], item["topic"].casefold()))[:8]
    for item in prerequisite_gaps:
        recommendations.insert(0, {"topic": item["topic"], "subject": item["subject_name"],
                                   "reason": item["reason"], "status": item["status"], "priority": -1})
    recommendations = recommendations[:8]
    performance_trends = []
    for (subject_id, subject_name), values in trend_stats.items():
        recent_accuracy = round(values["recent_correct"] * 100 / values["recent_total"], 1) if values["recent_total"] else None
        previous_accuracy = round(values["previous_correct"] * 100 / values["previous_total"], 1) if values["previous_total"] else None
        change = round(recent_accuracy - previous_accuracy, 1) if recent_accuracy is not None and previous_accuracy is not None else None
        performance_trends.append({"subject_id": subject_id, "subject_name": subject_name,
                                   "recent_accuracy": recent_accuracy, "previous_accuracy": previous_accuracy,
                                   "change_points": change,
                                   "direction": "improving" if change is not None and change >= 5 else
                                               "declining" if change is not None and change <= -5 else
                                               "steady" if change is not None else "insufficient_history"})
    return {
        "subjects": [{
            "id": subject.id,
            "name": subject.name,
            "description": subject.description,
            "lesson_count": sum(1 for lesson in lessons if lesson.subject_id == subject.id),
            "material_count": sum(1 for material in materials if material.subject_id == subject.id),
        } for subject in subjects],
        "topics": sorted(result_topics, key=lambda item: (item["subject_name"].casefold(), item["topic"].casefold())),
        "knowledge_gaps": gap_list,
        "prerequisite_gaps": prerequisite_gaps,
        "performance_trends": performance_trends,
        "recommendations": recommendations,
        "summary": {
            "assessed_topics": sum(1 for item in result_topics if item["attempted_questions"]),
            "mastered_topics": sum(1 for item in result_topics if item["status"] == "mastered"),
            "topics_needing_practice": len(gap_list),
            "available_subjects": len(subjects),
        },
        "evidence_note": "Mastery and gaps use submitted, topic-tagged multiple-choice answers. Uploaded or viewed resources are not treated as proof of understanding. Topics without enough assessment evidence remain unassessed.",
    }


async def find_relevant_materials(db: AsyncSession, student_id: str, query: str, subject_id: str | None = None, limit: int = 4) -> list[dict]:
    conditions = [Subject.user_id == student_id, CourseMaterial.is_published.is_(True)]
    if subject_id:
        conditions.append(Subject.id == subject_id)
    rows = await db.execute(select(CourseMaterial, Subject.name, Lesson.title).join(
        Subject, Subject.id == CourseMaterial.subject_id
    ).outerjoin(Lesson, Lesson.id == CourseMaterial.lesson_id).where(*conditions))
    terms = set(re.findall(r"\w{3,}", normalize_topic(query)))
    ranked = []
    for material, subject_name, lesson_title in rows.all():
        for chunk in material.chunks or []:
            if not isinstance(chunk, dict):
                continue
            text = str(chunk.get("excerpt") or chunk.get("text") or "").strip()
            if not text:
                continue
            words = set(re.findall(r"\w{3,}", normalize_topic(text)))
            score = len(terms & words) / max(1, len(terms))
            ranked.append((score, {
                "document": material.title,
                "page": chunk.get("page", 1),
                "excerpt": text[:1200],
                "subject": subject_name,
                "lesson": lesson_title,
                "score": round(score, 3),
            }))
    ranked.sort(key=lambda row: row[0], reverse=True)
    return [item for score, item in ranked[:limit] if score > 0]
