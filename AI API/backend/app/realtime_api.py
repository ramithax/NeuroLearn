"""Server-side OpenAI Realtime SDP exchange. The OpenAI secret never reaches the browser."""
import json
import logging

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.config import get_settings
from app.knowledge_api import authorize

router = APIRouter(prefix="/api/companion", tags=["companion voice"])
logger = logging.getLogger(__name__)


class RealtimeOffer(BaseModel):
    sdp: str = Field(min_length=1, max_length=150_000)
    instructions: str = Field(min_length=1, max_length=12_000)


@router.post("/realtime-session", dependencies=[Depends(authorize)])
async def create_realtime_session(body: RealtimeOffer):
    settings = get_settings()
    if not settings.openai_api_key:
        raise HTTPException(503, "Realtime voice is unavailable: OpenAI is not configured on the AI service.")
    session = {
        "type": "realtime",
        "model": settings.openai_realtime_model,
        "instructions": body.instructions,
        "audio": {
            "input": {"transcription": {"model": "gpt-live-transcribe"}},
            "output": {"voice": "marin"},
        },
    }
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                f"{settings.openai_realtime_base_url.rstrip('/')}/realtime/calls",
                headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                files={
                    "sdp": ("offer.sdp", body.sdp, "application/sdp"),
                    "session": (None, json.dumps(session), "application/json"),
                },
            )
        if response.status_code >= 400:
            # Keep the upstream status and short error text so the client can
            # distinguish credentials, model access, quota, and SDP problems.
            # OpenAI's error response does not contain the API credential.
            try:
                upstream = response.json()
                upstream_message = upstream.get("error", {}).get("message", "")
                upstream_code = upstream.get("error", {}).get("code")
            except (ValueError, AttributeError):
                upstream_message, upstream_code = "", None
            logger.warning("OpenAI Realtime rejected session setup (HTTP %s, code=%s): %s",
                           response.status_code, upstream_code, upstream_message[:300])
            detail = f"OpenAI Realtime rejected the connection (HTTP {response.status_code})"
            if upstream_code:
                detail += f" [{str(upstream_code)[:80]}]"
            if upstream_message:
                detail += f": {upstream_message[:300]}"
            raise HTTPException(502, detail)
        return {"sdp": response.text}
    except httpx.TimeoutException as error:
        raise HTTPException(504, "Voice session setup timed out. Please reconnect.") from error
    except httpx.HTTPError as error:
        raise HTTPException(503, "OpenAI Realtime is unavailable. Please use text chat or retry.") from error
