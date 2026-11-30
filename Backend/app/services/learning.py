"""Assessment, retrieval and revision steps shared by student and teacher routes."""
import json
import re
from datetime import timedelta
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import dotenv_values
from fastapi import HTTPException
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import func, select
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.models.assessment import ModelPaper, PaperAttempt, StudentMastery, utcnow
from app.models.subject import Subject


async def ai_call(path, body):
    def send():
        token = settings.KNOWLEDGE_API_TOKEN
        if not token and settings.AI_SERVICE_URL.rstrip("/") == "http://127.0.0.1:8001":
            token = dotenv_values(Path(__file__).resolve().parents[3] / "AI API" / ".env").get("KNOWLEDGE_API_TOKEN")
        req = Request(settings.AI_SERVICE_URL.rstrip("/") + "/api/practice/" + path,
                      data=json.dumps(body).encode(), headers={"Content-Type": "application/json",
                      "X-Knowledge-Token": token or ""})
        try:
            with urlopen(req, timeout=180) as response:
                return json.load(response)
        except HTTPError as e:
            raise HTTPException(502 if e.code >= 500 else e.code, "AI service could not process the request (" + str(e.code) + ").") from e
        except (URLError, TimeoutError, ValueError) as e:
            raise HTTPException(503, "AI service unavailable. Please retry.") from e
    return await run_in_threadpool(send)


def retrieve(chunks, query, limit=3):
    terms = set(re.findall(r"\w{3,}", query.casefold()))
    def relevance(chunk):
        words = set(re.findall(r"\w{3,}", chunk["excerpt"].casefold()))
        return len(terms & words) / max(1, len(words) ** 0.5)
    ranked = sorted(chunks, key=relevance, reverse=True)
    return [chunk for chunk in ranked if relevance(chunk) > 0][:limit]


def learning_content(chunks):
    """Drop obvious book front matter and title-only chunks before question generation."""
    blocked = re.compile(
        r"\b(table of contents|contents|preface|foreword|acknowledg(?:e)?ments?|copyright|"
        r"resource book|g\.c\.e\.|general certificate of education|advanced level biology|"
        r"syllabus objectives|learning outcomes|how to use this book)\b", re.I)
    eligible = []
    for chunk in chunks:
        text = re.sub(r"\s+", " ", str(chunk.get("excerpt", ""))).strip()
        words = re.findall(r"\b\w+\b", text)
        if len(text) < 120 or len(words) < 20 or blocked.search(text):
            continue
        eligible.append({**chunk, "excerpt": text})
    return eligible


class SuggestedMark(BaseModel):
    suggested_score: float = Field(ge=0, allow_inf_nan=False)
    reason: str = Field(min_length=1, max_length=5000)


class Guidance(BaseModel):
    explanation: str = Field(min_length=1, max_length=5000)
    exercises: list[str] = Field(min_length=1, max_length=3)


async def suggest(question, answer, maximum, rubric):
    try:
        raw = await ai_call("run", {"operation":"assess", "context":{
            "question":question, "answer":answer, "maximum_marks":maximum, "rubric":rubric}})
        mark = SuggestedMark.model_validate(raw)
        if mark.suggested_score <= maximum:
            return f"Suggested {mark.suggested_score:g}/{maximum:g}. {mark.reason}"
    except (HTTPException, ValidationError):
        pass
    return "No valid AI suggestion available. Teacher marking required."


async def guide(paper, chunks, weak, outcome):
    passages = retrieve(chunks, weak)
    try:
        raw = await ai_call("run", {"operation":"learn", "context":{
            "subject":paper.subject_name, "concept":weak[:4000], "result":outcome[:4000], "passages":passages}})
        guidance = Guidance.model_validate(raw).model_dump()
    except (HTTPException, ValidationError):
        guidance = {"explanation":"Review the cited sections and revisit the question.",
                    "exercises":["Summarize the relevant principle in your own words.",
                                 "Use a cited passage to justify your answer."]}
    return {**guidance, "sources":passages}


async def revise(db, paper, student_id=None):
    student_id = student_id or paper.student_id
    if not student_id:
        raise ValueError("A student ID is required to update mastery.")
    # Serialize updates to a subject even before its first mastery row exists.
    await db.execute(select(Subject.id).where(Subject.id == paper.subject_id).with_for_update())
    await db.flush()
    earned, possible = (await db.execute(select(func.sum(PaperAttempt.final_score), func.sum(PaperAttempt.total_score))
        .join(ModelPaper, ModelPaper.id == PaperAttempt.paper_id)
        .where(ModelPaper.subject_id == paper.subject_id, PaperAttempt.student_id == student_id,
               PaperAttempt.review_status == "approved"))).one()
    mastery = await db.scalar(select(StudentMastery).where(StudentMastery.student_id == student_id,
                                                           StudentMastery.subject_id == paper.subject_id))
    if mastery is None:
        mastery = StudentMastery(student_id=student_id, subject_id=paper.subject_id)
        db.add(mastery)
    mastery.mastery_level = earned / possible if possible else 0
    days = next(days for threshold, days in [(0.9,30),(0.75,14),(0.5,7),(0.25,3),(0,1)] if mastery.mastery_level >= threshold)
    mastery.next_review_due = utcnow() + timedelta(days=days)
    return mastery

