"""Server-side Whisper transcription through Groq's audio transcription API."""
import httpx
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.config import get_settings
from app.knowledge_api import authorize

router = APIRouter(prefix="/api/companion", tags=["companion transcription"])
MAX_AUDIO_BYTES = 12 * 1024 * 1024


@router.post("/transcribe", dependencies=[Depends(authorize)])
async def transcribe_companion_audio(file: UploadFile = File(...)):
    settings = get_settings()
    if not settings.groq_api_key:
        raise HTTPException(503, "Voice transcription is not configured. Set GROQ_API_KEY on the AI API server.")
    audio = await file.read(MAX_AUDIO_BYTES + 1)
    if not audio:
        raise HTTPException(422, "The recording is empty. Please record a short message and try again.")
    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(413, "Recording is too large. Keep voice messages under 12 MB.")
    content_type = (file.content_type or "audio/webm").split(";")[0]
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {settings.groq_api_key}"},
                data={"model": settings.groq_asr_model, "response_format": "json", "temperature": "0"},
                files={"file": (file.filename or "voice-recording.webm", audio, content_type)},
            )
        if response.status_code >= 400:
            try:
                data = response.json()
                error = data.get("error", "") if isinstance(data, dict) else ""
                detail = error.get("message", "") if isinstance(error, dict) else error
            except ValueError:
                detail = ""
            if response.status_code in (401, 403):
                raise HTTPException(503, "Groq rejected GROQ_API_KEY. Check that the key is valid and enabled for audio transcription.")
            if response.status_code == 429:
                raise HTTPException(503, "Groq Whisper free-tier rate limit reached. Wait briefly and try again.")
            raise HTTPException(502, f"Groq Whisper transcription failed (HTTP {response.status_code}). {str(detail)[:240]}")
        result = response.json()
        transcript = result.get("text") if isinstance(result, dict) else result if isinstance(result, str) else None
        if not isinstance(transcript, str) or not transcript.strip():
            raise HTTPException(422, "Whisper could not detect speech. Try recording again.")
        return {"text": transcript.strip(), "model": settings.groq_asr_model}
    except httpx.TimeoutException as error:
        raise HTTPException(504, "Whisper transcription timed out. Try a shorter recording.") from error
    except httpx.HTTPError as error:
        raise HTTPException(503, "Groq transcription service is unavailable. Try again shortly.") from error
