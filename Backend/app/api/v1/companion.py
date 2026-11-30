import json
import re
import uuid
from datetime import date, datetime, timedelta, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.companion import (
    CompanionMemoryItem, CompanionMessage, CompanionSession, DailyLearningSummary, FocusSession,
    StudentLearningActivity, StudentLearningGoal, StudentLearningProfile,
)
from app.models.subject import Subject
from app.models.subject import Lesson
from app.models.user import User
from app.schemas.companion import (
    CompanionMemoryCreate, CompanionMessageCreate, CompanionSessionCreate, FocusSessionCreate,
    CompanionSessionUpdate, FocusSessionFinish, LearningGoalCreate, LearningGoalUpdate,
    PrivacyPreferencesUpdate,
)
from app.services.companion_memory_service import (
    delete_memory, list_memories, save_extracted_memories, serialize_memory, upsert_memory_item,
)
from app.services.companion_service import (
    PERSONALITY, build_daily_summary, call_text_ai, ensure_profile, extract_discussion_topic, get_context,
    make_prompt, upsert_daily_summary,
)
from app.services.emotional_awareness_service import text_support_hint
from app.services.learning_context_service import build_learning_snapshot

DB = Depends(get_db)
AUTH = Depends(get_current_user)


async def require_student(user: User = AUTH) -> None:
    if user.role != "student":
        raise HTTPException(403, "The personal companion is available to student accounts.")


router = APIRouter(dependencies=[Depends(require_student)])


async def owned_session(db: AsyncSession, user: User, session_id: str) -> CompanionSession:
    row = await db.scalar(select(CompanionSession).where(
        CompanionSession.id == session_id, CompanionSession.student_id == user.id
    ))
    if row is None:
        raise HTTPException(404, "Companion session not found.")
    return row


async def owned_subject(db: AsyncSession, user: User, subject_id: str | None) -> None:
    if subject_id and not await db.scalar(select(Subject.id).where(Subject.id == subject_id, Subject.user_id == user.id)):
        raise HTTPException(404, "Subject not found.")


@router.get("/profile")
async def profile(user: User = AUTH, db: AsyncSession = DB):
    if user.role != "student":
        raise HTTPException(403, "The personal companion is available to student accounts.")
    row = await ensure_profile(db, user.id)
    learning = await build_learning_snapshot(db, user.id)
    await db.commit()
    goals_result = await db.execute(select(StudentLearningGoal).where(StudentLearningGoal.student_id == user.id,
        StudentLearningGoal.is_active.is_(True)).order_by(StudentLearningGoal.created_at.desc()).limit(15))
    goals = [{"id": goal.id, "title": goal.title, "subject_id": goal.subject_id,
              "target_date": goal.target_date.date().isoformat() if goal.target_date else None}
             for goal in goals_result.scalars().all()]
    activity_result = await db.execute(select(StudentLearningActivity).where(
        StudentLearningActivity.student_id == user.id
    ).order_by(StudentLearningActivity.created_at.desc()).limit(10))
    recent_activities = [{"activity_type": activity.activity_type, "topic": activity.topic,
                          "created_at": activity.created_at}
                         for activity in activity_result.scalars().all()]
    memories = await list_memories(db, user.id)
    return {"student": {"name": user.full_name}, "preferred_level": row.preferred_level,
            "preferences": {**(row.preferences or {}), "goals": goals}, "privacy": row.privacy or {},
            "recent_activities": recent_activities, "memories": memories, **learning}


@router.put("/profile/preferences")
async def update_preferences(body: PrivacyPreferencesUpdate, user: User = AUTH, db: AsyncSession = DB):
    row = await ensure_profile(db, user.id)
    if body.preferred_level is not None:
        row.preferred_level = body.preferred_level
    privacy = dict(row.privacy or {})
    if body.voice_enabled is not None:
        privacy["voice_enabled"] = body.voice_enabled
    if body.emotional_awareness_enabled is not None:
        privacy["emotional_awareness_enabled"] = body.emotional_awareness_enabled
    row.privacy = privacy
    await db.commit()
    return {"preferred_level": row.preferred_level, "privacy": row.privacy}


@router.post("/sessions")
async def start_session(body: CompanionSessionCreate, user: User = AUTH, db: AsyncSession = DB):
    if user.role != "student":
        raise HTTPException(403, "The personal companion is available to student accounts.")
    await owned_subject(db, user, body.subject_id)
    session = CompanionSession(student_id=user.id, subject_id=body.subject_id)
    db.add(session)
    await db.flush()
    context = await get_context(db, user.id, subject_id=body.subject_id)
    first_name = user.full_name.strip().split()[0] if user.full_name.strip() else "there"
    gap = context["snapshot"]["knowledge_gaps"]
    greeting = f"Hey {first_name}, welcome back! How did your studies go today?"
    if gap:
        greeting += f" I can also help you revisit {gap[0]['topic']} when you’re ready."
    db.add(CompanionMessage(session_id=session.id, student_id=user.id, role="assistant", content=greeting))
    await db.commit()
    return {"id": session.id, "subject_id": session.subject_id, "status": session.status, "started_at": session.started_at,
            "greeting": greeting, "learning_context": context}


@router.get("/sessions")
async def list_sessions(user: User = AUTH, db: AsyncSession = DB):
    result = await db.execute(select(CompanionSession).where(
        CompanionSession.student_id == user.id
    ).order_by(CompanionSession.started_at.desc()).limit(30))
    return [{"id": row.id, "started_at": row.started_at, "ended_at": row.ended_at,
             "status": row.status, "summary": row.summary} for row in result.scalars().all()]


@router.patch("/sessions/{session_id}")
async def update_session(session_id: str, body: CompanionSessionUpdate, user: User = AUTH, db: AsyncSession = DB):
    session = await owned_session(db, user, session_id)
    if session.status != "active":
        raise HTTPException(409, "This companion session has ended.")
    await owned_subject(db, user, body.subject_id)
    session.subject_id = body.subject_id
    await db.commit()
    return {"id": session.id, "subject_id": session.subject_id, "status": session.status}


@router.get("/sessions/{session_id}/messages")
async def messages(session_id: str, user: User = AUTH, db: AsyncSession = DB):
    await owned_session(db, user, session_id)
    result = await db.execute(select(CompanionMessage).where(
        CompanionMessage.session_id == session_id, CompanionMessage.student_id == user.id
    ).order_by(CompanionMessage.created_at).limit(250))
    return [{"id": row.id, "role": row.role, "channel": row.channel, "content": row.content,
             "created_at": row.created_at} for row in result.scalars().all()]


@router.post("/sessions/{session_id}/messages")
async def send_message(session_id: str, body: CompanionMessageCreate, user: User = AUTH, db: AsyncSession = DB):
    session = await owned_session(db, user, session_id)
    if session.status != "active":
        raise HTTPException(409, "This companion session has ended.")
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=30)
    recent_count = await db.scalar(select(func.count(CompanionMessage.id)).where(
        CompanionMessage.student_id == user.id, CompanionMessage.role == "user",
        CompanionMessage.created_at >= cutoff,
    ))
    if recent_count >= 6:
        raise HTTPException(429, "Please wait a moment before sending another message.")
    profile_row = await ensure_profile(db, user.id)
    user_msg = CompanionMessage(session_id=session.id, student_id=user.id, role="user", channel=body.channel,
                                content=body.content.strip(), metadata_json={
                                    "topic": extract_discussion_topic(body.content.strip())
                                })
    db.add(user_msg)
    await db.flush()
    reported = re.search(r"\b(?:i learned|i studied|i covered|i practiced|i practised)\s+(.{2,160})", body.content.strip(), re.I)
    if reported:
        db.add(StudentLearningActivity(student_id=user.id, subject_id=session.subject_id,
            activity_type="student_reported_learning", topic=reported.group(1).strip(" .,!?")[:240],
            evidence={"source": "student_reported", "verified": False}))
    memories_saved = await save_extracted_memories(db, user.id, body.content, subject_id=session.subject_id)
    context = await get_context(db, user.id, body.content, session.subject_id, session_id=session.id)
    if (profile_row.privacy or {}).get("emotional_awareness_enabled"):
        context["support_hint"] = text_support_hint(body.content)
    history_result = await db.execute(select(CompanionMessage).where(
        CompanionMessage.session_id == session.id, CompanionMessage.student_id == user.id
    ).order_by(CompanionMessage.created_at).limit(24))
    history = list(history_result.scalars().all())
    prompt = make_prompt(body.content.strip(), context, history[:-1])
    subject_name = next((row["name"] for row in context["snapshot"]["subjects"]
                         if row["id"] == session.subject_id), None)
    reply, provider = await call_text_ai(prompt, subject_name)
    assistant = CompanionMessage(session_id=session.id, student_id=user.id, role="assistant",
                                 channel=body.channel, content=reply,
                                 metadata_json={"provider": provider, "topic": body.content[:120]})
    db.add(assistant)
    await db.commit()
    sources = [{"document": item["document"], "page": item["page"], "subject": item["subject"]}
               for item in context["sources"]]
    return {"user_message": {"id": user_msg.id, "content": user_msg.content, "created_at": user_msg.created_at},
            "assistant_message": {"id": assistant.id, "content": assistant.content, "created_at": assistant.created_at},
            "sources": sources,
            "memories_saved": memories_saved}


@router.post("/sessions/{session_id}/realtime-session")
async def realtime_session(session_id: str, payload: dict, user: User = AUTH, db: AsyncSession = DB):
    session = await owned_session(db, user, session_id)
    if session.status != "active":
        raise HTTPException(409, "This companion session has ended.")
    profile_row = await ensure_profile(db, user.id)
    if not (profile_row.privacy or {}).get("voice_enabled"):
        raise HTTPException(403, "Enable voice consent before connecting the microphone.")
    recent_voice_sessions = await db.scalar(select(func.count(CompanionSession.id)).where(
        CompanionSession.student_id == user.id,
        CompanionSession.started_at >= datetime.now(timezone.utc) - timedelta(minutes=15),
    ))
    if recent_voice_sessions >= 20:
        raise HTTPException(429, "Voice use is temporarily rate-limited. Try again later.")
    sdp = payload.get("sdp")
    if not isinstance(sdp, str) or len(sdp) > 150_000:
        raise HTTPException(422, "A valid WebRTC offer is required.")
    context = await get_context(db, user.id, subject_id=session.subject_id)
    voice_context = {
        "subjects": [item["name"] for item in context["snapshot"]["subjects"][:8]],
        "topics": [{key: item.get(key) for key in ("topic", "subject_name", "status", "accuracy", "attempted_questions")}
                   for item in context["snapshot"]["topics"][:18]],
        "knowledge_gaps": [{key: item.get(key) for key in ("topic", "subject_name", "reason", "accuracy")}
                            for item in context["snapshot"]["knowledge_gaps"][:8]],
        "goals": context["goals"][:6],
        "remembered_student_memories": context.get("memories", [])[:8],
        "previous_session_summaries": context["previous_session_summaries"][:3],
        "preferred_explanation_level": context["preferred_level"],
    }
    instructions = PERSONALITY + "\nStudent name: " + user.full_name + "\nStudent context: " + json.dumps(voice_context, ensure_ascii=False)[:9000]
    def relay():
        req = Request(settings.AI_SERVICE_URL.rstrip("/") + "/api/companion/realtime-session",
                      data=json.dumps({"sdp": sdp, "instructions": instructions}).encode(),
                      headers={"Content-Type": "application/json", "X-Knowledge-Token": settings.KNOWLEDGE_API_TOKEN or ""})
        try:
            with urlopen(req, timeout=40) as response:
                return json.load(response)
        except HTTPError as error:
            if error.code == 503:
                raise HTTPException(503, "Voice service is not configured. Add OpenAI credentials to the AI API server.") from error
            detail = "Could not connect to OpenAI Realtime."
            try:
                response_body = json.loads(error.read().decode("utf-8"))
                upstream_detail = response_body.get("detail")
                if isinstance(upstream_detail, str) and upstream_detail.startswith("OpenAI Realtime rejected the connection"):
                    detail = upstream_detail[:500]
            except (UnicodeDecodeError, ValueError, AttributeError):
                pass
            raise HTTPException(502, detail) from error
        except (URLError, TimeoutError, ValueError) as error:
            raise HTTPException(503, "Voice service is unavailable. Text chat is still available.") from error
    return await run_in_threadpool(relay)


@router.post("/sessions/{session_id}/transcribe")
async def transcribe_voice_message(session_id: str, file: UploadFile = File(...), user: User = AUTH, db: AsyncSession = DB):
    session = await owned_session(db, user, session_id)
    if session.status != "active":
        raise HTTPException(409, "This companion session has ended.")
    profile_row = await ensure_profile(db, user.id)
    if not (profile_row.privacy or {}).get("voice_enabled"):
        raise HTTPException(403, "Enable voice consent before recording a message.")
    audio = await file.read(12 * 1024 * 1024 + 1)
    if not audio:
        raise HTTPException(422, "The recording is empty. Please record a short message and try again.")
    if len(audio) > 12 * 1024 * 1024:
        raise HTTPException(413, "Recording is too large. Keep voice messages under 12 MB.")
    content_type = (file.content_type or "audio/webm").split(";")[0]
    audio_extension = {
        "audio/flac": ".flac", "audio/mpeg": ".mp3", "audio/mp3": ".mp3",
        "audio/mp4": ".mp4", "audio/x-m4a": ".m4a", "audio/ogg": ".ogg",
        "audio/opus": ".opus", "audio/wav": ".wav", "audio/x-wav": ".wav",
        "audio/webm": ".webm",
    }.get(content_type.lower())
    if not audio_extension:
        raise HTTPException(415, "Unsupported recording format. Record as WebM, MP4, OGG, WAV, MP3, or FLAC.")
    boundary = uuid.uuid4().hex
    multipart = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"voice-recording{audio_extension}\"\r\n"
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode() + audio + f"\r\n--{boundary}--\r\n".encode()

    def relay():
        req = Request(settings.AI_SERVICE_URL.rstrip("/") + "/api/companion/transcribe", data=multipart,
                      headers={"Content-Type": f"multipart/form-data; boundary={boundary}",
                               "X-Knowledge-Token": settings.KNOWLEDGE_API_TOKEN or ""})
        try:
            with urlopen(req, timeout=100) as response:
                return json.load(response)
        except HTTPError as error:
            detail = "Whisper transcription failed. Please retry."
            try:
                response_body = json.loads(error.read().decode("utf-8"))
                if isinstance(response_body.get("detail"), str):
                    detail = response_body["detail"][:500]
            except (UnicodeDecodeError, ValueError, AttributeError):
                pass
            raise HTTPException(error.code if error.code in {413, 415, 422, 503, 504} else 502, detail) from error
        except (URLError, TimeoutError, ValueError) as error:
            raise HTTPException(503, "Whisper transcription service is unavailable. Check the AI API and try again.") from error

    return await run_in_threadpool(relay)


@router.post("/sessions/{session_id}/transcripts")
async def save_voice_transcript(session_id: str, payload: dict, user: User = AUTH, db: AsyncSession = DB):
    session = await owned_session(db, user, session_id)
    profile_row = await ensure_profile(db, user.id)
    if session.status != "active" or not (profile_row.privacy or {}).get("voice_enabled"):
        raise HTTPException(403, "Voice transcript storage is not enabled for this session.")
    role = payload.get("role")
    content = payload.get("content")
    if role not in {"user", "assistant"} or not isinstance(content, str) or not content.strip() or len(content) > 4000:
        raise HTTPException(422, "A valid voice transcript is required.")
    row = CompanionMessage(session_id=session.id, student_id=user.id, role=role, channel="voice",
                          content=content.strip(), metadata_json={
                              "source": "realtime_transcript",
                              "topic": extract_discussion_topic(content.strip()) if role == "user" else None,
                          })
    db.add(row)
    if role == "user":
        await save_extracted_memories(db, user.id, content.strip(), subject_id=session.subject_id)
    await db.commit()
    return {"id": row.id, "role": row.role, "content": row.content, "created_at": row.created_at}


@router.post("/sessions/{session_id}/end")
async def end_session(session_id: str, user: User = AUTH, db: AsyncSession = DB):
    session = await owned_session(db, user, session_id)
    result = await db.execute(select(CompanionMessage).where(
        CompanionMessage.session_id == session_id, CompanionMessage.student_id == user.id
    ).order_by(CompanionMessage.created_at))
    history = list(result.scalars().all())
    context = await get_context(db, user.id)
    summary = build_daily_summary(history, context)
    session.status = "ended"
    session.ended_at = datetime.now(timezone.utc)
    session.summary = summary
    daily = await upsert_daily_summary(db, user.id, summary)
    await db.commit()
    return {"summary": summary, "daily_summary_id": daily.id}


@router.get("/summaries")
async def summaries(user: User = AUTH, db: AsyncSession = DB):
    result = await db.execute(select(DailyLearningSummary).where(
        DailyLearningSummary.student_id == user.id
    ).order_by(DailyLearningSummary.summary_date.desc()).limit(60))
    return [{"id": row.id, "summary_date": row.summary_date, "summary": row.summary,
             "created_at": row.created_at} for row in result.scalars().all()]


@router.post("/goals")
async def create_goal(body: LearningGoalCreate, user: User = AUTH, db: AsyncSession = DB):
    await owned_subject(db, user, body.subject_id)
    goal = StudentLearningGoal(student_id=user.id, subject_id=body.subject_id, title=body.title.strip(),
                               target_date=datetime.combine(body.target_date, datetime.min.time()).replace(tzinfo=timezone.utc) if body.target_date else None)
    db.add(goal)
    await db.commit()
    return {"id": goal.id, "title": goal.title, "subject_id": goal.subject_id, "target_date": body.target_date, "is_active": goal.is_active}


@router.patch("/goals/{goal_id}")
async def update_goal(goal_id: str, body: LearningGoalUpdate, user: User = AUTH, db: AsyncSession = DB):
    goal = await db.scalar(select(StudentLearningGoal).where(StudentLearningGoal.id == goal_id, StudentLearningGoal.student_id == user.id))
    if not goal:
        raise HTTPException(404, "Learning goal not found.")
    if body.subject_id is not None:
        await owned_subject(db, user, body.subject_id)
        goal.subject_id = body.subject_id
    if body.title is not None:
        goal.title = body.title.strip()
    if body.target_date is not None:
        goal.target_date = datetime.combine(body.target_date, datetime.min.time()).replace(tzinfo=timezone.utc)
    if body.is_active is not None:
        goal.is_active = body.is_active
    await db.commit()
    return {"id": goal.id, "title": goal.title, "subject_id": goal.subject_id, "is_active": goal.is_active}


@router.post("/focus-sessions")
async def start_focus(body: FocusSessionCreate, user: User = AUTH, db: AsyncSession = DB):
    if body.session_id != "standalone":
        await owned_session(db, user, body.session_id)
    row = FocusSession(student_id=user.id, session_id=body.session_id, mode=body.mode, planned_minutes=body.planned_minutes)
    db.add(row)
    await db.commit()
    return {"id": row.id, "mode": row.mode, "planned_minutes": row.planned_minutes, "started_at": row.started_at}


@router.post("/focus-sessions/{focus_id}/finish")
async def finish_focus(focus_id: str, body: FocusSessionFinish, user: User = AUTH, db: AsyncSession = DB):
    row = await db.scalar(select(FocusSession).where(FocusSession.id == focus_id, FocusSession.student_id == user.id))
    if row is None:
        raise HTTPException(404, "Focus session not found.")
    row.completed_minutes = body.completed_minutes
    row.ended_at = datetime.now(timezone.utc)
    await db.commit()
    return {"id": row.id, "completed_minutes": row.completed_minutes, "ended_at": row.ended_at}


@router.post("/activity")
async def record_activity(payload: dict, user: User = AUTH, db: AsyncSession = DB):
    activity_type = payload.get("activity_type")
    topic = payload.get("topic")
    subject_id = payload.get("subject_id")
    if activity_type not in {"opened_material", "requested_explanation", "generated_questions", "student_reported_learning", "follow_up_check"}:
        raise HTTPException(422, "Unsupported learning activity.")
    await owned_subject(db, user, subject_id)
    lesson_id = payload.get("lesson_id")
    if lesson_id and not await db.scalar(select(Lesson.id).join(Subject, Subject.id == Lesson.subject_id).where(
        Lesson.id == lesson_id, Subject.user_id == user.id, Subject.id == subject_id
    )):
        raise HTTPException(404, "Lesson not found.")
    row = StudentLearningActivity(student_id=user.id, subject_id=subject_id,
        lesson_id=lesson_id, activity_type=activity_type,
        topic=(str(topic)[:240] if topic else None), evidence={"source": "student_or_platform_activity"})
    db.add(row)
    await db.commit()
    return {"id": row.id, "activity_type": row.activity_type, "created_at": row.created_at}


@router.get("/memory")
async def get_companion_memory(user: User = AUTH, db: AsyncSession = DB):
    return await list_memories(db, user.id)


@router.post("/memory")
async def create_companion_memory(body: CompanionMemoryCreate, user: User = AUTH, db: AsyncSession = DB):
    await owned_subject(db, user, body.subject_id)
    row = await upsert_memory_item(
        db,
        student_id=user.id,
        content=body.content,
        category=body.category,
        subject_id=body.subject_id,
        source="manual",
        confidence=1.0,
    )
    await db.commit()
    return serialize_memory(row)


@router.delete("/memory/{memory_id}", status_code=204)
async def remove_companion_memory(memory_id: str, user: User = AUTH, db: AsyncSession = DB):
    deleted = await delete_memory(db, user.id, memory_id)
    if not deleted:
        raise HTTPException(404, "Memory item not found.")
    await db.commit()
    return Response(status_code=204)


@router.delete("/history", status_code=204)
async def delete_history(user: User = AUTH, db: AsyncSession = DB):
    await db.execute(delete(CompanionMemoryItem).where(CompanionMemoryItem.student_id == user.id))
    await db.execute(delete(CompanionMessage).where(CompanionMessage.student_id == user.id))
    await db.execute(delete(CompanionSession).where(CompanionSession.student_id == user.id))
    await db.execute(delete(StudentLearningActivity).where(StudentLearningActivity.student_id == user.id))
    await db.execute(delete(DailyLearningSummary).where(DailyLearningSummary.student_id == user.id))
    await db.execute(delete(StudentLearningGoal).where(StudentLearningGoal.student_id == user.id))
    from app.models.companion import FocusSession, StudentKnowledgeGap, StudentTopicMastery
    await db.execute(delete(StudentKnowledgeGap).where(StudentKnowledgeGap.student_id == user.id))
    await db.execute(delete(StudentTopicMastery).where(StudentTopicMastery.student_id == user.id))
    await db.execute(delete(StudentLearningProfile).where(StudentLearningProfile.student_id == user.id))
    await db.execute(delete(FocusSession).where(FocusSession.student_id == user.id))
    await db.commit()
    return Response(status_code=204)
