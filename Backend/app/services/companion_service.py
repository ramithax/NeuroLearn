"""Student-scoped companion context, conversation, and daily check-ins."""
import json
import re
from datetime import date, datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.models.companion import (
    CompanionMessage, CompanionSession, DailyLearningSummary,
    StudentLearningActivity, StudentLearningGoal, StudentLearningProfile,
)
from app.services.companion_memory_service import get_prior_session_messages, retrieve_relevant_memories
from app.services.learning_context_service import build_learning_snapshot, find_relevant_materials


PERSONALITY = """You are the student's personal AI learning companion: a friendly, patient tutor and study partner. Keep conversation natural and easy to scan. For greetings, small talk, or a brief wellbeing reply (for example, 'I'm fine'), answer warmly in one short sentence, then ask one simple question about what they want to do next. Do not respond to small talk with a long learning-history analysis or a list of questions. If they ask what to focus on next, give one clear, evidence-based recommendation in 2-4 short sentences, then offer at most two concise alternatives. Only mention details present in the supplied student context; never infer from a resume, invent past progress, or claim mastery without assessment evidence. If evidence is limited or subjects/topics appear inconsistent, say so briefly and ask which subject they mean instead of guessing. Distinguish uploaded learning material from general knowledge and cite title/page for uploaded sources. Mastery labels are uncertain estimates based on submitted assessed answers. Do not diagnose mental health. If the student seems frustrated, respond gently and offer smaller steps or a break; treat such signals as uncertain. Respect remembered_student_memories (such as explanation style preferences, exam schedules, and notes) and prior_session_messages when relevant, without repeating them awkwardly. Use their profile, learning history, goals, and relevant source excerpts below. If this is a new session, greet them and ask how their day or studies went."""


def extract_discussion_topic(message: str) -> str | None:
    match = re.search(r"\b(?:explain|help me with|question about|i am studying|i'm studying|i learned|i studied|i found)\s+(?:the\s+)?(.{2,100})", message, re.I)
    if not match:
        return None
    topic = re.split(r"[?.!,\n]", match.group(1), maxsplit=1)[0].strip()
    topic = re.sub(r"\s+", " ", topic)
    return topic[:120] or None


async def ensure_profile(db: AsyncSession, student_id: str) -> StudentLearningProfile:
    profile = await db.get(StudentLearningProfile, student_id)
    if profile is None:
        profile = StudentLearningProfile(student_id=student_id)
        db.add(profile)
        await db.flush()
    return profile


async def get_context(
    db: AsyncSession,
    student_id: str,
    query: str = "",
    subject_id: str | None = None,
    session_id: str | None = None,
) -> dict:
    snapshot = await build_learning_snapshot(db, student_id)
    profile = await ensure_profile(db, student_id)
    goals_result = await db.execute(select(StudentLearningGoal).where(
        StudentLearningGoal.student_id == student_id, StudentLearningGoal.is_active.is_(True)
    ).order_by(StudentLearningGoal.created_at.desc()).limit(10))
    goals = list(goals_result.scalars().all())
    activity_result = await db.execute(select(StudentLearningActivity).where(
        StudentLearningActivity.student_id == student_id
    ).order_by(StudentLearningActivity.created_at.desc()).limit(12))
    activities = list(activity_result.scalars().all())
    session_result = await db.execute(select(CompanionSession).where(
        CompanionSession.student_id == student_id, CompanionSession.summary.is_not(None)
    ).order_by(CompanionSession.ended_at.desc()).limit(5))
    previous_summaries = [session.summary for session in session_result.scalars().all() if session.summary]
    memories = await retrieve_relevant_memories(db, student_id, query=query, subject_id=subject_id, limit=8)
    prior_session_messages = await get_prior_session_messages(db, student_id, exclude_session_id=session_id, limit=4)
    materials = await find_relevant_materials(db, student_id, query, subject_id=subject_id) if query else []
    return {
        "snapshot": snapshot,
        "preferred_level": profile.preferred_level,
        "goals": [{"title": goal.title, "subject_id": goal.subject_id,
                   "target_date": goal.target_date.date().isoformat() if goal.target_date else None} for goal in goals],
        "recent_activities": [{"type": activity.activity_type, "topic": activity.topic,
                               "at": activity.created_at.isoformat()} for activity in activities],
        "sources": materials,
        "previous_session_summaries": previous_summaries,
        "memories": memories,
        "prior_session_messages": prior_session_messages,
    }


async def call_text_ai(prompt: str, subject: str | None = None) -> tuple[str, str]:
    """Relay text request to the existing AI API; never call it from the browser."""
    def send():
        token = settings.KNOWLEDGE_API_TOKEN
        body = json.dumps({"question": prompt, "task_type": "chat", "subject": subject, "medium": "en"}).encode()
        req = Request(settings.AI_SERVICE_URL.rstrip("/") + "/api/chat", data=body,
                      headers={"Content-Type": "application/json", "X-Knowledge-Token": token or ""})
        try:
            with urlopen(req, timeout=45) as response:
                result = json.load(response)
                answer = result.get("answer") or result.get("response")
                if not answer:
                    raise HTTPException(503, "AI service returned no answer.")
                return answer, result.get("provider", "configured AI service")
        except HTTPException:
            raise
        except HTTPError as error:
            detail = "AI service is unavailable or not configured."
            if error.code == 503:
                try:
                    response_body = json.loads(error.read().decode("utf-8"))
                    safe_detail = response_body.get("detail")
                    if safe_detail == "Configured AI provider is unavailable. Verify its endpoint is running and try again.":
                        detail = safe_detail
                except (UnicodeDecodeError, ValueError, AttributeError):
                    pass
            raise HTTPException(503, detail) from error
        except (URLError, TimeoutError, ValueError) as error:
            raise HTTPException(503, "AI service is unavailable. Please retry or use text chat later.") from error
    return await run_in_threadpool(send)


def make_prompt(message: str, context: dict, history: list[CompanionMessage]) -> str:
    snapshot = context["snapshot"]
    earlier_digest = [
        row.content[:120]
        for row in history[:-8]
        if row.role == "user"
    ][-4:]
    learning = {
        "subjects": [item["name"] for item in snapshot["subjects"][:8]],
        "topics": [{key: item.get(key) for key in ("topic", "subject_name", "status", "confidence", "accuracy", "attempted_questions")}
                   for item in snapshot["topics"][:18]],
        "knowledge_gaps": [{key: item.get(key) for key in ("topic", "subject_name", "reason", "accuracy", "evidence_count")}
                            for item in snapshot["knowledge_gaps"][:10]],
        "summary": snapshot["summary"],
        "evidence_note": snapshot["evidence_note"],
        "preferred_explanation_level": context.get("preferred_level", "adaptive"),
        "remembered_student_memories": context.get("memories", [])[:8],
        "goals": context["goals"][:6],
        "recent_activities": context["recent_activities"][:5],
        "previous_session_summaries": context["previous_session_summaries"][:3],
        "uploaded_material_passages": [{"document": item["document"], "page": item["page"],
                                          "subject": item["subject"], "excerpt": item["excerpt"][:420]}
                                         for item in context["sources"][:2]],
    }
    if earlier_digest:
        learning["earlier_in_session"] = earlier_digest
    if len(history) < 4 and context.get("prior_session_messages"):
        learning["prior_session_messages"] = context["prior_session_messages"]
    transcript = [{"role": row.role, "content": row.content[:350]} for row in history[-8:]]
    support_hint = context.get("support_hint")
    learning_text = json.dumps(learning, ensure_ascii=False)
    history_text = json.dumps(transcript, ensure_ascii=False)
    message_text = message[:4000]
    header = f"{PERSONALITY}\n\nStudent context (evidence-limited; say when evidence is missing):\n"
    context_block = learning_text
    history_block = f"\n\nRecent conversation:\n{history_text}"
    cue_block = f"\n\nOptional text-only support cue: {support_hint or 'none'}. This cue is uncertain; never present it as a verified emotion."
    message_block = f"\n\nStudent's message:\n{message_text}"
    # The existing AI API limits prompts to 8,000 characters. Preserve the current message and section labels first.
    excess = len(header) + len(context_block) + len(history_block) + len(cue_block) + len(message_block) - 7900
    if excess > 0:
        shave = min(excess, max(0, len(context_block) - 500))
        context_block = context_block[:len(context_block) - shave]
        excess -= shave
    if excess > 0:
        shave = min(excess, max(0, len(history_block) - 100))
        history_block = history_block[:len(history_block) - shave]
        excess -= shave
    if excess > 0:
        message_block = message_block[:max(0, len(message_block) - excess)]
    return header + context_block + history_block + cue_block + message_block


def build_daily_summary(messages: list[CompanionMessage], context: dict) -> dict:
    topics = list(dict.fromkeys([row.metadata_json.get("topic") for row in messages if row.metadata_json.get("topic")]))
    return {
        "topics_discussed": topics[:12],
        "messages_exchanged": len(messages),
        "identified_difficulties": [gap["topic"] for gap in context["snapshot"]["knowledge_gaps"][:8]],
        "recommended_revision": [gap["topic"] for gap in context["snapshot"]["knowledge_gaps"][:5]],
        "next_goals": [goal["title"] for goal in context["goals"][:5]],
        "remembered_notes": [item["content"] for item in context.get("memories", [])[:5]],
        "learning_evidence": context["snapshot"]["evidence_note"],
    }


async def upsert_daily_summary(db: AsyncSession, student_id: str, summary: dict) -> DailyLearningSummary:
    today = date.today()
    row = await db.scalar(select(DailyLearningSummary).where(
        DailyLearningSummary.student_id == student_id, DailyLearningSummary.summary_date == today
    ))
    if row is None:
        row = DailyLearningSummary(student_id=student_id, summary_date=today, summary=summary)
        db.add(row)
    else:
        row.summary = summary
    await db.flush()
    return row
