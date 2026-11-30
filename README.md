# 🧠 NeuroLearn

### An AI-Powered Personalized Learning Platform

NeuroLearn is an intelligent learning platform designed to transform how students study, practice, and understand their academic subjects. By combining Artificial Intelligence, conversational learning, voice interaction, and personalized performance analytics, NeuroLearn creates an interactive and adaptive learning experience for both students and teachers.

Students can upload their study materials, explore subjects and learning modules, and interact with AI-powered chatbots that understand their learning resources. Through continuous text and voice conversations, students can ask questions, clarify difficult concepts, and learn directly from their uploaded PDF materials.

Beyond content-based learning, NeuroLearn analyzes assessment performance to identify individual learning gaps, highlight weak topics, track progress, and generate personalized practice activities that help students improve.

Teachers can manage classes, distribute learning materials, assign model papers, and review student performance through dedicated teacher tools.

**NeuroLearn brings together conversational AI, voice-enabled learning, learning gap analysis, and personalized education in one platform.**

---

## ✨ Features

### 🎓 Student Features

- **Personalized Student Dashboard:** Register, sign in, and access a personalized dashboard with learning activities and progress information.
- **Subject and Module Management:** Create and browse subjects, organize each subject into lessons, and manage learning materials.
- **PDF and Resource Management:** Upload PDFs and notes to specific lessons and access them as learning resources.
- **Interactive Concept Maps:** Generate interactive topic charts from curriculum content, including topic relationships, learning objectives, source pages, and relative weights.
- **AI-Powered Learning:** Access AI-generated explanations, summaries, and practice questions based on learning materials.
- **Model Paper Practice:** View, answer, and revisit model papers to improve subject knowledge.
- **Tuition Class Integration:** Join tuition classes, access shared learning resources, and view assigned work.
- **Progress Monitoring:** Track learning progress and review topic-level performance through personalized dashboards.

### 💬 Conversational AI Learning

NeuroLearn provides an interactive learning experience where students can learn directly from their uploaded study materials through continuous AI-powered conversations.

Instead of relying only on one-time AI-generated explanations, students can select a specific subject or module and interact with an AI chatbot that uses the relevant PDF documents and curriculum resources as its knowledge source.

Key capabilities:

- **Module-Based Conversations:** Select a specific subject or learning module to start a focused learning conversation.
- **PDF-Grounded Responses:** Ask questions about uploaded learning materials and receive context-aware answers based on relevant document content.
- **Interactive Explanations:** Ask follow-up questions, clarify difficult concepts, and explore topics through ongoing conversations.
- **Contextual Learning:** Maintain a continuous conversation rather than treating every question as an isolated request.
- **Voice-Enabled Interaction:** Communicate with the AI learning assistant using voice input, making the learning experience more natural and accessible.

The system uses PDF text extraction, document chunking, and retrieval-based context selection to provide relevant learning content to the AI model before generating responses.

### 🎙️ Voice-Enabled AI Learning

NeuroLearn supports voice interaction to make learning more natural and accessible.

- Record voice messages and convert speech into text using AI-powered speech recognition.
- Ask questions about learning materials using voice input.
- Interact with the AI learning assistant through conversational workflows.
- Review the transcribed message before sending it to the AI assistant.
- Use browser microphone permissions and consent-based recording.

### 📊 Learning Gap Analysis

NeuroLearn helps students understand not only what they have learned but also what they need to improve.

The platform analyzes student assessment attempts to identify weak topics, recurring misconceptions, and areas where additional practice is needed.

Key capabilities:

- **Topic-Level Performance Tracking:** Monitor accuracy across individual topics and learning areas.
- **Weakness Identification:** Identify topics where students consistently achieve lower scores.
- **Misconception Detection:** Recognize repeated incorrect answer patterns using question topic tags and misconception labels.
- **Learning Gap Reports:** Understand individual learning gaps and areas requiring improvement.
- **Progress Visualization:** Review strengths, weaknesses, and topic-level performance.
- **Personalized Recommendations:** Highlight topics that require additional attention.
- **Adaptive Practice:** Generate targeted practice papers based on identified learning gaps.

### 🤖 AI Personal Learning Companion

NeuroLearn includes a private AI Personal Learning Companion that supports students throughout their learning journey.

Features include:

- Private AI-powered text conversations.
- Consent-based voice interaction.
- Personalized learning goals.
- Topic status and learning focus.
- Assessment-based learning gap suggestions.
- Saved conversation summaries.
- Daily learning summaries.
- Focus timer and study activities.

The companion uses available learning evidence to provide personalized learning insights and help students stay focused on their academic goals.

### 👨‍🏫 Teacher Features

- **Teacher Dashboard:** Access a role-specific dashboard to manage teaching activities.
- **Tuition Class Management:** Create tuition classes, link students, and share learning resources.
- **Learning Material Management:** Upload and manage course materials.
- **Model Paper Management:** Create, generate, and edit model papers.
- **Paper Assignment:** Schedule or assign papers to individual students or entire classes.
- **AI-Assisted Assessment:** Review AI-suggested marks for descriptive answers.
- **Student Feedback:** Provide feedback and approve or adjust assessment results.
- **Student Progress Review:** Review student performance and learning progress.

---

## 🧠 AI and Curriculum Knowledge

NeuroLearn integrates multiple AI services and curriculum knowledge workflows to support intelligent learning experiences.

- Integrate AI models through OpenAI, Groq, OpenRouter, or mock mode.
- Generate AI-powered explanations, summaries, model papers, and practice questions.
- Support subject-specific and module-specific conversational learning.
- Upload PDF and text curriculum sources.
- Extract text from PDF documents, including page-level content.
- Split documents into manageable chunks for retrieval.
- Search published curriculum materials and retrieve relevant content with page citations.
- Provide context-aware responses grounded in relevant learning resources.
- Support continuous conversations about uploaded learning materials.
- Enable voice-based interaction through speech recording and transcription.
- Optionally process scanned PDFs using Tesseract OCR.

---

## 🏗️ Architecture

The NeuroLearn repository contains three main local services:

| Service | Directory | Local Address | Responsibility |
|---|---|---|---|
| Web Application | `Frontend/` | `http://localhost:5173` | React interface for students and teachers |
| Main API | `Backend/` | `http://127.0.0.1:8000` | Authentication, subjects, classes, papers, attempts, reviews, and progress |
| AI API | `AI API/backend/` | `http://127.0.0.1:8001` | AI provider integrations, learning operations, and curriculum knowledge workflows |

### Learning Structure

The platform follows this learning hierarchy:

**Subject → Lesson → PDFs and Notes → Concept Maps, Papers, Diagnostics, and Learning Tools**

Concept maps are generated from the selected lesson's published resources and include:

- Topic relationships.
- Learning objectives.
- Source page references.
- Relative topic weights.

Regenerating a concept map replaces the previous map. Adding or removing lesson resources marks the saved map as stale so it can be generated again.

### Application Communication

The frontend uses Vite development server proxies:

- `/api/v1` → Main API
- `/api` → AI API

The main API uses a local SQLite database by default (`Backend/neurolearn.db`) and can also be configured to use PostgreSQL.

The AI knowledge ingestion workflow uses PostgreSQL and Supabase Storage when enabled. These are separate configuration requirements from running the basic local application.

### Important Code Entry Points

- Main API routes: `Backend/app/api/v1/`
- Main database models: `Backend/app/models/`
- Frontend pages: `Frontend/src/pages/`
- Frontend API clients: `Frontend/src/services/api.js`
- AI API routes and application setup: `AI API/backend/app/`
- Personal Learning Companion UI: `Frontend/src/pages/companion/`
- Companion routes and learning evidence: `Backend/app/api/v1/companion.py` and `Backend/app/services/learning_context_service.py`
- AI knowledge workflow: [`AI API/WORKFLOW.md`](AI%20API/WORKFLOW.md)
- Delivery plan and proposed MVP: [`plan.md`](plan.md)

---

## 🛠️ Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Main Backend | Python, FastAPI |
| AI Backend | Python, FastAPI |
| Database | SQLite, PostgreSQL |
| ORM | SQLAlchemy |
| AI Integration | OpenAI, Groq, OpenRouter |
| Speech Recognition | Groq Whisper (`whisper-large-v3`) |
| Document Processing | PDF text extraction, document chunking, Tesseract OCR |
| Knowledge Storage | Supabase Storage |
| Development Tools | Git, GitHub, npm, Python |

---

## ⚙️ Requirements

Before running NeuroLearn locally, make sure you have:

- Python 3.10 or newer.
- Node.js and npm.
- A configured AI provider API key or compatible endpoint for live model requests.
- PostgreSQL, a private Supabase Storage bucket, and a knowledge API token for curriculum PDF ingestion.
- Tesseract OCR and the required language data for scanned PDF processing (optional).

---

## 🚀 Run Locally

NeuroLearn consists of three services that should be started separately.

Open three terminals from the repository root.

### 1. Start the Main Backend

Open the first terminal:

```powershell
cd Backend

python -m venv venv

.\venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt

uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

On the first startup, the backend initializes its database tables and, when demo accounts are enabled, creates the following local demo users:

| Role | Email | Password |
|---|---|---|
| Student | `student@neurolearn.demo` | `DemoStudent123!` |
| Teacher | `teacher@neurolearn.demo` | `DemoTeacher123!` |

Main API:

`http://127.0.0.1:8000`

Interactive API documentation:

`http://127.0.0.1:8000/docs`

### 2. Start the AI API

Open the second terminal:

```powershell
cd "AI API"

python -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install -r backend/requirements.txt

Copy-Item .env.example .env

cd backend

python -m uvicorn main:app --reload --host 127.0.0.1 --port 8001
```

Configure the environment variables in `AI API/.env` for your chosen AI provider.

The example environment file points to an OpenAI-compatible local endpoint. Configure the endpoint and credentials for your environment or select another supported provider.

Some features, including live model paper generation, require a working hosted or compatible AI model.

Refer to [`AI API/WORKFLOW.md`](AI%20API/WORKFLOW.md) for curriculum knowledge ingestion and worker setup.

### 3. Start the Frontend

Open the third terminal:

```powershell
cd Frontend

npm install

npm run dev
```

Open the application:

`http://localhost:5173`

The frontend uses the Vite proxies configured in `Frontend/vite.config.js` to communicate with both backend services.

If you change API URLs or public `VITE_` settings, restart the Vite development server.

### Convenience Scripts

The repository also includes:

- `start-backend.bat`
- `start-frontend.bat`

These are convenience launchers for environments where the Python virtual environment and Node dependencies have already been installed.

---

## 🔐 Configuration and Security

- Keep AI provider keys, database passwords, and Supabase service-role keys in server-side environment files.
- Never expose secret keys through frontend `VITE_` environment variables because these values are shipped to the browser.
- The main backend includes development defaults, including a development JWT signing key and demo accounts.
- Configure a private JWT secret and disable demo accounts before deploying beyond a local demonstration.
- The AI knowledge API uses a shared knowledge token. Configure the same private value wherever the frontend or main backend sends requests and the AI API validates them.
- Do not reuse public or example tokens in deployed environments.
- Keep Supabase Storage buckets private and store service-role keys only on the server.
- Voice recording requires student consent and browser microphone permission.

---

## 📈 Data and Progress Tracking

The main backend stores the following information through SQLAlchemy:

- Users and authentication data.
- Subjects and lessons.
- Lesson resources and concept maps.
- Model papers and assessment attempts.
- Teacher-student relationships.
- Tuition classes.
- Reviews and progress records.
- Personal Learning Companion data.

The default local database is SQLite, with PostgreSQL also supported.

The first lesson created for an existing subject adopts any older subject-level resources and papers.

AI-suggested marks for descriptive answers are stored for teacher review. Approved results are used for mastery and revision calculations.

The current progress calculation is a practical heuristic based on approved marks and score thresholds, not a validated learning-science model.

### Learning Gap Calculation

Learning-gap reports currently analyze submitted multiple-choice answers against each question's topic tag and optional misconception labels for distractors.

- Questions generated by the current workflow receive topic tags.
- Older untagged questions are grouped by their paper focus.
- Adaptive practice targets up to two topics below the strong threshold.
- Adaptive practice requires readable subject resources and a configured AI provider.
- Written responses are not yet scored by topic in learning-gap reports.

---

## 🤖 AI Personal Learning Companion

The student dashboard provides access to a dedicated companion screen with:

- Private text conversations.
- Saved summaries.
- Learning goals.
- Topic status.
- Assessment-based gap suggestions.
- Focus timer.
- Daily learning activities.

Reading learning material or receiving an explanation is recorded as learning activity, not as proof of mastery.

Topic confidence is estimated only from submitted topic-tagged MCQ attempts. Descriptive responses are not yet included in topic-level mastery calculations.

Profile data, conversations, summaries, activities, goals, and derived topic state are scoped to the authenticated student.

### Voice Processing

Text replies use the existing AI API and its selected provider.

Voice messages are recorded in the browser. When a student stops recording:

1. The audio is sent through the main backend.
2. The backend uses Groq's Whisper transcription endpoint.
3. The configured speech recognition model converts the audio into text.
4. The transcribed text is placed in the chat composer.
5. The student can review and send the message.

Configuration:

- `GROQ_API_KEY` in `AI API/.env`
- `GROQ_ASR_MODEL` can select `whisper-large-v3` or `whisper-large-v3-turbo`.
- `AI_SERVICE_URL` in the main backend.
- The same private `KNOWLEDGE_API_TOKEN` in the main backend and AI API.

Audio is not stored by NeuroLearn.

Voice recording is disabled until the student enables consent and grants browser microphone permission.

### Database Notes

The main backend currently has no Alembic migration setup.

The additional companion tables are registered with SQLAlchemy and created through the existing startup `create_all` mechanism.

Deployments that manage their database schema separately should apply equivalent table definitions before starting the new API.

Focus audio is synthesized locally using soft tones, rain-like noise, or white noise. The implementation does not stream third-party music tracks.

---

## 📚 AI Knowledge Base Workflow

The AI knowledge service maintains a separate source ingestion and retrieval data path.

Uploaded curriculum sources can be:

1. Processed into individual pages.
2. Extracted into searchable text chunks.
3. Reviewed before publication.
4. Published for use in grounded AI responses.
5. Retrieved to provide relevant context for learning conversations.

The service supports document-based learning workflows and requires separate database and private storage configuration.

For detailed setup instructions, see [`AI API/WORKFLOW.md`](AI%20API/WORKFLOW.md).

---

## 🚧 Project Status

NeuroLearn includes working UI and API code for:

- Authentication and role-based access.
- Subject and lesson workspaces.
- PDF and learning resource management.
- Interactive concept maps.
- AI-powered learning and explanations.
- Conversational learning workflows.
- Model paper generation and practice.
- Student assessment attempts.
- Teacher review and feedback.
- Tuition class management.
- Learning gap analysis.
- Personalized progress tracking.
- AI Personal Learning Companion.
- Voice-enabled interaction.
- Curriculum knowledge ingestion and retrieval.

The exact features available depend on configured AI providers, databases, and external services.

The AI knowledge-base workflow requires external Supabase and PostgreSQL configuration. Live AI features require access to the configured model provider.

Some learning analytics are currently based on objective MCQ assessment evidence, and descriptive responses are not yet included in topic-level learning-gap calculations.

For planned features and implementation details, refer to [`plan.md`](plan.md). It includes proposed work and target behavior and should not be treated as a checklist of features that have all been verified in the repository.

No deployment or production-readiness claim is made here.

---

## 🎯 Vision

Our vision is to make learning more personalized, interactive, and accessible by combining AI-powered conversations, voice interaction, intelligent performance analysis, and adaptive learning tools.

**NeuroLearn — Understand More. Learn Smarter. Improve Continuously.**
