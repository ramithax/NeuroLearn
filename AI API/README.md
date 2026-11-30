# NeuroLearn AI API

AI provider routing and PDF knowledge services for NeuroLearn.

## Project layout

- `Frontend/` contains the React application, served on port 5173.
- `Backend/` contains the main FastAPI application, served on port 8000.
- `AI API/` contains this AI service, served on port 8001.

Within this folder, `backend/` contains the API and extraction worker, `docs/` contains knowledge evaluation data, and `legacy_rag/` contains the earlier Chroma/Ollama prototype.

## Run locally

From the repository root in PowerShell:

```powershell
cd "AI API"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
Copy-Item .env.example .env
cd backend
..\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8001
```

Copy the example only when creating a new environment file. Configure credentials in `AI API/.env`. This service loads its own configuration separately from the main backend.

API documentation is available at http://127.0.0.1:8001/docs.

Uploads are processed automatically by the API after the PDF is saved. For a
separate production-style worker, set `AUTO_PROCESS_UPLOADS=false` and run a
second terminal from `AI API/backend`:

```powershell
..\.venv\Scripts\python.exe -m app.worker
```

## Capabilities and configuration

The service supports OpenAI, Groq, OpenRouter, and mock responses. Fast chat defaults to mock mode. Live provider calls require provider keys and settings.

Knowledge ingestion requires a PostgreSQL connection, private Supabase Storage bucket, server-side service-role key, and knowledge API token. Startup initializes knowledge tables. See [WORKFLOW.md](WORKFLOW.md) for endpoint details and extraction setup.

Use a separate virtual environment because dependency versions differ from the main backend.

## Integration status

The main FastAPI backend relays authenticated companion text, audio transcription, and optional Realtime setup requests to this service. For Whisper transcription, set `GROQ_API_KEY` and `GROQ_ASR_MODEL=whisper-large-v3` (or `whisper-large-v3-turbo`). The browser sends recorded audio to this service through the authenticated main backend, and the response contains transcript text only. The Groq credential remains server-side. Groq's speech endpoint and current model/rate-limit details are documented at https://console.groq.com/docs/speech-to-text.

Remaining integration work includes student/teacher authorization, subject access, schema coordination, the plan's 10 MB / 30-page limits, bounded supervisor orchestration, and teacher approval of descriptive marks.
