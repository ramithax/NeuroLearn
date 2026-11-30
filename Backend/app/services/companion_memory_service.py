"""Persistent multi-turn and cross-session memory layer for the AI Companion."""
import re
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.companion import CompanionMemoryItem, CompanionMessage, CompanionSession


MAX_ACTIVE_MEMORIES = 50
PRIORITY_CATEGORIES = {"preference": 2.0, "struggle": 1.6, "study_plan": 1.4, "fact": 1.2, "note": 1.0}


def _clean_clause(text: str, max_len: int = 220) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip(" .,;:!?\n\t")
    return cleaned[:max_len]


def _make_memory_key(category: str, content: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", content.lower()).strip("-")
    if not slug:
        slug = "item"
    return f"{category}:{slug}"[:120]


def extract_memories_from_message(message: str) -> list[dict]:
    """Extract durable study preferences, exam dates, struggles, and explicit notes."""
    text = (message or "").strip()
    if len(text) < 6:
        return []

    extracted: list[dict] = []
    seen_keys: set[str] = set()

    def add(category: str, content: str, key_hint: str | None = None, confidence: float = 0.85) -> None:
        cleaned = _clean_clause(content)
        if len(cleaned) < 4:
            return
        key = _make_memory_key(category, key_hint or cleaned)
        if key in seen_keys:
            return
        seen_keys.add(key)
        extracted.append({
            "category": category,
            "memory_key": key,
            "content": cleaned,
            "confidence": confidence,
        })

    # 1. Explicit "remember that / keep in mind / note that" requests
    explicit = re.search(
        r"\b(?:remember(?:\s+that)?|keep\s+in\s+mind(?:\s+that)?|note\s+that|don't\s+forget(?:\s+that)?)\s+(.{4,240})",
        text,
        re.I,
    )
    if explicit:
        clause = re.split(r"[.!?\n]", explicit.group(1), maxsplit=1)[0]
        add("note", clause, confidence=0.95)

    # 2. Explanation & learning style preferences
    pref_patterns = [
        (r"\b(?:i\s+prefer|i\s+like|please\s+(?:always\s+)?explain\s+(?:using|with|in)|give\s+me)\s+(bullet\s*points|short\s+answers|step[- ]by[- ]step(?:\s+examples)?|simple\s+(?:terms|language|words)|visual\s+analogies|real[- ]world\s+examples|practice\s+questions|detailed\s+explanations)\b", "preference-style"),
        (r"\b(i\s+(?:prefer|learn\s+best|study\s+best)\s+(?:with|by|from|using)\s+[^.!?\n]{3,140})", "preference-method"),
    ]
    for pattern, key_hint in pref_patterns:
        match = re.search(pattern, text, re.I)
        if match:
            val = match.group(1)
            phrase = val if val.lower().startswith("i ") else f"Prefers {val}"
            add("preference", phrase, key_hint=f"{key_hint}-{val[:40]}", confidence=0.9)

    # 3. Exam, test, quiz, or deadline timing
    exam_match = re.search(
        r"\b((?:my|our|the)\s+(?:exam|test|quiz|midterm|final|assignment|paper)\s+(?:is|starts?|will\s+be)\s+[^.!?\n]{2,120})",
        text,
        re.I,
    )
    if exam_match:
        add("study_plan", exam_match.group(1), key_hint="upcoming-assessment", confidence=0.9)

    prep_match = re.search(
        r"\b(i(?:'m|\s+am)\s+(?:preparing|studying|revising)\s+for\s+[^.!?\n]{3,120})",
        text,
        re.I,
    )
    if prep_match:
        add("study_plan", prep_match.group(1), key_hint=f"prep-{prep_match.group(1)[:40]}", confidence=0.85)

    # 4. Self-reported struggles or weak areas
    struggle_match = re.search(
        r"\b(?:i\s+(?:struggle\s+with|am\s+confused\s+about|'m\s+confused\s+about|keep\s+forgetting|have\s+trouble\s+with|am\s+weak\s+(?:at|in)|'m\s+weak\s+(?:at|in)))\s+([^.!?\n]{3,140})",
        text,
        re.I,
    )
    if struggle_match:
        topic = _clean_clause(struggle_match.group(1), 140)
        add("struggle", f"Finds {topic} challenging", key_hint=f"struggle-{topic[:50]}", confidence=0.85)

    # 5. Student background facts
    name_match = re.search(r"\b(?:call\s+me|my\s+name\s+is)\s+([A-Za-z][A-Za-z .'-]{1,40})", text, re.I)
    if name_match:
        add("fact", f"Prefers to be called {name_match.group(1).strip()}", key_hint="preferred-name", confidence=0.95)

    grade_match = re.search(r"\b(i(?:'m|\s+am)\s+in\s+(?:grade|year|class|semester)\s+[A-Za-z0-9 /-]{1,40})", text, re.I)
    if grade_match:
        add("fact", grade_match.group(1), key_hint="academic-level", confidence=0.9)

    return extracted


def serialize_memory(row: CompanionMemoryItem) -> dict:
    return {
        "id": row.id,
        "category": row.category,
        "content": row.content,
        "subject_id": row.subject_id,
        "source": row.source,
        "confidence": row.confidence,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


async def upsert_memory_item(
    db: AsyncSession,
    student_id: str,
    content: str,
    category: str = "note",
    subject_id: str | None = None,
    source: str = "auto",
    memory_key: str | None = None,
    confidence: float = 0.85,
) -> CompanionMemoryItem:
    cleaned = _clean_clause(content, 500)
    key = memory_key or _make_memory_key(category, cleaned)
    existing = await db.scalar(
        select(CompanionMemoryItem).where(
            CompanionMemoryItem.student_id == student_id,
            CompanionMemoryItem.memory_key == key,
        )
    )
    now = datetime.now(timezone.utc)
    if existing is not None:
        existing.content = cleaned
        existing.category = category
        existing.subject_id = subject_id if subject_id is not None else existing.subject_id
        existing.source = source
        existing.confidence = max(existing.confidence, confidence)
        existing.is_active = True
        existing.updated_at = now
        await db.flush()
        return existing

    row = CompanionMemoryItem(
        student_id=student_id,
        subject_id=subject_id,
        category=category,
        memory_key=key,
        content=cleaned,
        source=source,
        confidence=confidence,
        is_active=True,
    )
    db.add(row)
    await db.flush()

    # Keep active memory count bounded by pruning oldest low-priority auto items.
    active_result = await db.execute(
        select(CompanionMemoryItem)
        .where(CompanionMemoryItem.student_id == student_id, CompanionMemoryItem.is_active.is_(True))
        .order_by(CompanionMemoryItem.updated_at.desc())
    )
    active_rows = list(active_result.scalars().all())
    if len(active_rows) > MAX_ACTIVE_MEMORIES:
        for stale in active_rows[MAX_ACTIVE_MEMORIES:]:
            if stale.source == "auto":
                stale.is_active = False
        await db.flush()

    return row


async def save_extracted_memories(
    db: AsyncSession,
    student_id: str,
    message: str,
    subject_id: str | None = None,
) -> list[dict]:
    items = extract_memories_from_message(message)
    saved: list[dict] = []
    for item in items:
        row = await upsert_memory_item(
            db,
            student_id=student_id,
            content=item["content"],
            category=item["category"],
            subject_id=subject_id,
            source="auto",
            memory_key=item["memory_key"],
            confidence=item["confidence"],
        )
        saved.append(serialize_memory(row))
    return saved


async def list_memories(db: AsyncSession, student_id: str, limit: int = 30) -> list[dict]:
    result = await db.execute(
        select(CompanionMemoryItem)
        .where(CompanionMemoryItem.student_id == student_id, CompanionMemoryItem.is_active.is_(True))
        .order_by(CompanionMemoryItem.updated_at.desc())
        .limit(limit)
    )
    return [serialize_memory(row) for row in result.scalars().all()]


async def delete_memory(db: AsyncSession, student_id: str, memory_id: str) -> bool:
    row = await db.scalar(
        select(CompanionMemoryItem).where(
            CompanionMemoryItem.id == memory_id,
            CompanionMemoryItem.student_id == student_id,
            CompanionMemoryItem.is_active.is_(True),
        )
    )
    if row is None:
        return False
    await db.delete(row)
    await db.flush()
    return True


async def retrieve_relevant_memories(
    db: AsyncSession,
    student_id: str,
    query: str = "",
    subject_id: str | None = None,
    limit: int = 8,
) -> list[dict]:
    result = await db.execute(
        select(CompanionMemoryItem)
        .where(CompanionMemoryItem.student_id == student_id, CompanionMemoryItem.is_active.is_(True))
        .order_by(CompanionMemoryItem.updated_at.desc())
        .limit(40)
    )
    rows = list(result.scalars().all())
    if not rows:
        return []

    query_tokens = set(re.findall(r"[a-z0-9]{3,}", (query or "").lower()))
    scored: list[tuple[float, CompanionMemoryItem]] = []
    for idx, row in enumerate(rows):
        score = PRIORITY_CATEGORIES.get(row.category, 1.0)
        if row.source == "manual":
            score += 0.6
        if subject_id and row.subject_id == subject_id:
            score += 1.4
        if query_tokens:
            mem_tokens = set(re.findall(r"[a-z0-9]{3,}", row.content.lower()))
            overlap = len(query_tokens & mem_tokens)
            score += overlap * 1.5
        score += max(0.0, 0.5 - idx * 0.02)
        scored.append((score, row))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    selected = [row for _, row in scored[:limit]]
    now = datetime.now(timezone.utc)
    for row in selected:
        row.last_used_at = now
    await db.flush()
    return [{"category": row.category, "content": row.content, "source": row.source} for row in selected]


async def get_prior_session_messages(
    db: AsyncSession,
    student_id: str,
    exclude_session_id: str | None = None,
    limit: int = 6,
) -> list[dict]:
    """Return the most recent conversation snippets from the student's prior session."""
    stmt = select(CompanionSession.id).where(CompanionSession.student_id == student_id)
    if exclude_session_id:
        stmt = stmt.where(CompanionSession.id != exclude_session_id)
    prior_session_id = await db.scalar(stmt.order_by(CompanionSession.started_at.desc()).limit(1))
    if not prior_session_id:
        return []

    msg_result = await db.execute(
        select(CompanionMessage)
        .where(
            CompanionMessage.session_id == prior_session_id,
            CompanionMessage.student_id == student_id,
        )
        .order_by(CompanionMessage.created_at.desc())
        .limit(limit)
    )
    recent = list(reversed(msg_result.scalars().all()))
    # Skip single-message assistant greetings with no user interaction.
    if not any(row.role == "user" for row in recent):
        return []
    return [{"role": row.role, "content": row.content[:240]} for row in recent]
