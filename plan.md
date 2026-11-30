# NeuroLearn four-person implementation plan

Prepared on 21 November 2026 from the supplied Submission 2 technical report and the existing project. All unchecked items are planned work. The six-hour schedule is a target, dependent on working Supabase credentials and model API access.

## 1. Goal and agreed stack

Deliver one complete demo for one subject, one teacher, and two seeded students. A teacher uploads a text PDF and supplies assessment criteria. A student answers a question, receives grounded feedback, and gets a next learning action. Approved results update mastery and revision scheduling. Ambiguous descriptive answers reach teacher review.

| Layer | Implementation decision |
| --- | --- |
| Frontend | Existing React JavaScript + Vite + Tailwind application |
| Backend | FastAPI + Pydantic + SQLAlchemy async sessions |
| Database | Supabase PostgreSQL through the backend |
| Files | Private Supabase Storage bucket accessed through backend services |
| Retrieval | PostgreSQL full-text search over page-tagged PDF chunks |
| PDF extraction | PyMuPDF, text PDFs only |
| AI | OpenAI Responses API with the report's proposed `gpt-5-mini`, subject to account access verification |
| Authentication | Extend existing FastAPI JWT authentication with teacher/student permissions |
| Runtime | React development server and one FastAPI process containing the AI workers |

The report proposes SQLite/FTS5 and TypeScript. This plan adapts those choices to the requested Supabase stack and existing JavaScript frontend. It also adapts the report's team split to the requested frontend, backend, database, and AI ownership areas. Person 3 takes document extraction and retrieval to balance the AI workload.

Existing code provides registration, login, current-user lookup, a placeholder student dashboard, and a SQLAlchemy user model. Supabase connectivity and the full learning workflow still require verification. Current branch is `Nraj`; integration should use the team's `Dev` branch.

### MVP boundary

- One subject with a small topic list and teacher-approved text PDFs.
- PDF upload, extraction, retrieval, and source citations.
- MCQ practice with verified answer keys and deterministic scoring.
- Typed-answer suggestions against a teacher rubric, followed by teacher approval.
- Supervisor-selected explanation, practice, revision, or teacher-review action.
- Mastery, predicted retention, revision due dates, and a visible tool trace.
- Local demo with reproducible synthetic data.

Defer handwriting/OCR, voice, billing, full course administration, institutional analytics, vector embeddings, and deployment until the demo passes.

## 2. Ownership and file boundaries

| Person | Area | Primary files | Handoff |
| --- | --- | --- | --- |
| P1 | React frontend | `Frontend/src/` | Screens consuming agreed JSON contracts |
| P2 | FastAPI and integration | `Backend/app/api/`, `app/schemas/`, auth and assessment services, `main.py` | Authenticated endpoints and reliable workflow persistence |
| P3 | Supabase, documents, retrieval | `Backend/app/models/`, `app/core/database.py`, migrations, storage/document/retrieval services, seed script | Schema, private files, source chunks, retrieval results |
| P4 | AI API, supervisor, revision rules | `Backend/app/ai/`, `app/services/revision_service.py` | Validated learning/evaluation results and bounded tool orchestration |

P2 coordinates integration. P2 owns shared configuration and requirements edits after collecting requests from P3/P4. P3 owns schema changes. P4 owns tool contracts with P2 reviewing the authorization boundary. Team members review each other's changes at every integration checkpoint.

## 3. Person 1 — React frontend

### Ordered tasks

- [ ] Extend the existing auth context to expose the server-provided role.
- [ ] Add navigation for student practice/progress and teacher resources/reviews.
- [ ] Build resource upload with subject selection, file validation, progress, and processing status.
- [ ] Build a teacher assessment form for question text, verified MCQ key, or typed-answer rubric and reference answer.
- [ ] Build the practice screen for MCQ choices and typed answers. Keep answer keys hidden until submission.
- [ ] Build feedback showing suggested/final marks, criterion feedback, missing concepts, and resource/page citations.
- [ ] Show loading, pending review, failed processing, retry, and empty states explicitly.
- [ ] Build teacher review with the answer, rubric, AI suggestion, evidence, and approval/correction action.
- [ ] Build progress with mastery versus approved attempt number, estimated retention versus days, and due topics.
- [ ] Add a compact run trace listing tool names, statuses, durations, and returned next action.
- [ ] Connect real endpoints, refresh state after approval, and check the demo at desktop and mobile widths.

### Dependencies and completion

Start with agreed JSON fixtures during hour 1. Use P2's API contracts and P3's fixed demo IDs. Update the existing API client to support multipart uploads and structured errors. Completion means a teacher and student can finish the demo through the UI, including refreshing the page and recovering persisted state.

## 4. Person 2 — FastAPI backend and integration

### Ordered tasks

- [ ] Confirm local startup and secure environment configuration with P3.
- [ ] Preserve existing login/register/me contracts while adding role and subject authorization. Public registration creates students; seed teacher privileges through a controlled setup script.
- [ ] Define Pydantic request/response schemas and publish example payloads to P1/P4.
- [ ] Add subject, topic, resource, question, attempt, review, progress, and run endpoints.
- [ ] Validate uploads at the API boundary and invoke P3's storage/extraction service.
- [ ] Score MCQs using the stored verified key. Persist the result before requesting AI feedback.
- [ ] Persist typed submissions, invoke P4's assessment flow, and keep suggested marks pending teacher approval.
- [ ] Approve/correct typed marks in a transaction and apply revision updates exactly once.
- [ ] Persist the attempt before running AI so timeouts retain the student's answer.
- [ ] Use an idempotency key per submission and a unique progress event per attempt to prevent repeated scoring or mastery updates.
- [ ] Integrate the supervisor with validated service functions and server-derived user/subject scope.
- [ ] Add bounded error handling, recoverable run status, and sanitized logs.
- [ ] Integrate feature branches, document startup, and coordinate the demo freeze.

### Completion

Every endpoint enforces identity and subject access. A duplicate submission returns the original attempt. A repeated approval cannot apply revision twice. A model failure preserves the submitted answer and displays a recoverable status. Students cannot approve grades, fetch another student's attempt, or see answer keys before answering.

## 5. Person 3 — Supabase, documents, and retrieval

### Ordered tasks

- [ ] Configure the Supabase session pooler URL and verify an actual read/write from FastAPI.
- [ ] Keep credentials in ignored `.env`; provide `.env.example` with placeholders.
- [ ] Introduce versioned migrations for the shared schema and adapt the existing user model.
- [ ] Create a private resource bucket. Keep storage credentials on the server.
- [ ] Ensure tables containing credentials, attempts, and grades are inaccessible to anonymous Supabase clients. Review grants/RLS alongside backend authorization.
- [ ] Add synthetic seed data for one teacher, two students, one subject, topics, rubric, and verified questions.
- [ ] Implement PDF extraction with a 10 MB / 30-page limit, preserving page numbers.
- [ ] Reject encrypted, corrupt, scanned, or empty-text PDFs with clear status/errors.
- [ ] Split text into bounded chunks retaining resource ID, page, and chunk order.
- [ ] Implement PostgreSQL text indexing and ranked search, returning at most three authorized chunks.
- [ ] Filter by permitted subject and resource IDs before ranking. Return no-evidence results when nothing relevant matches.
- [ ] Track upload/extraction status and clean up failed file writes or orphaned metadata.
- [ ] Supply repository methods for attempts, review events, progress, and run traces.

### Proposed minimum schema

| Table | Main fields and constraints |
| --- | --- |
| users | Existing ID, email, password hash, role, active flag |
| subjects / subject_memberships | Subject owner; unique subject/user membership with permission |
| topics | Subject ID, name |
| resources | Subject ID, uploader ID, private storage path, filename, status, error |
| resource_chunks | Resource ID, page, sequence, text, searchable index |
| questions | Topic, type, prompt, options, private correct key, max score, source references, approval status |
| rubrics | Question ID, criterion IDs, descriptions, maximum scores, reference answer |
| attempts | Student, question, answer, submission time, unique student/idempotency key, evaluation status |
| evaluations / reviews | Attempt, suggested criterion scores, final score, evidence, reviewer, approval time |
| topic_progress | Unique student/topic, mastery, stability, last successful recall, next due |
| progress_events | Unique attempt ID, applied score, prior/new state, applied time |
| agent_runs / run_steps | Attempt/user context, status, tool names, sanitized results, timestamps, stop reason |

Use foreign keys, bounded scores, and UTC timestamps. Approval, progress state, and progress-event insertion belong in one transaction, locking the relevant progress row to handle concurrent submissions.

### Completion

Another developer can migrate and seed a fresh database. Uploaded resources remain private. A retrieval query returns correct page-tagged evidence within the student's permitted subject. Data survives backend restart.

## 6. Person 4 — AI API, assessment, supervisor, and revision

### Ordered tasks

- [ ] Verify API key/model access and current pricing before making paid calls. Keep the model name configurable.
- [ ] Define typed tool inputs/outputs with P2 and build fixture-based worker responses first.
- [ ] Implement the learning worker using P3's retrieved chunks to produce explanations or practice questions with citations.
- [ ] Validate citations against the chunks actually supplied. Abstain when evidence is insufficient.
- [ ] Implement typed-answer evaluation using the stored rubric, reference answer, and retrieved evidence.
- [ ] Validate criterion score bounds, total score, missing concepts, and review reasons.
- [ ] Implement a supervisor that chooses its next allowed tool after inspecting the prior result.
- [ ] Enforce evaluation before diagnosis and retrieval before grounded generation.
- [ ] Stop ambiguous marking at teacher review. All descriptive marks remain suggestions until a teacher approves them.
- [ ] Implement deterministic mastery/retention/scheduling calculations for P2 to apply after approval.
- [ ] Record tool calls and stop reasons; cap the full run at six tool calls and 60 seconds, including nested worker work.
- [ ] Handle timeout/429 with bounded retries only while time remains. Clearly label any cached demo output.

### Tool contract

| Tool | Input | Output |
| --- | --- | --- |
| retrieve | Query, topic, server-derived allowed resource scope | Up to three excerpts with resource/chunk/page IDs |
| generate | Topic, difficulty, retrieved excerpts | Explanation or question, rationale, citations |
| evaluate | Attempt, stored question/key or rubric | Criterion scores, suggested score, missing concepts, uncertainty |
| analyze | Authorized progress and approved attempts | Weak/due topics and current estimates |
| schedule | Approved result and prior progress | Proposed deterministic updated state and due date |
| flag_review | Attempt and reason | Pending review status |

The model receives no database credentials or unrestricted database tools. Document text is untrusted evidence. Application code validates tool arguments and access scope. Teacher approval remains an authenticated human action.

### Revision rules

- Normalize approved score as `q = final_score / max_score`, within `[0, 1]`.
- First approved result initializes mastery to `q`; later results use `M_new = 0.7 * M_old + 0.3 * q`.
- Start stability `S` at 3 days. Successful recall (`q >= 0.8`) multiplies it by 1.6; failure multiplies it by 0.65. Clamp to `[1, 60]` days.
- Estimate retention as `R(t) = exp(-t / S)`, with elapsed days since successful recall.
- After success, schedule at `-S * ln(0.70)` days after the attempt and update last successful recall. Failure schedules immediate practice.
- With no successful recall, show retention as unavailable and schedule practice. Keep failed-recall history distinct from last successful recall.
- Pending descriptive evaluations do not change mastery, stability, or due dates.
- Apply each approved attempt once. P2/P3 own transactional persistence.
- Display these values as heuristic learning estimates. The constants are engineering choices requiring student validation.

Completion includes two visibly different supervisor traces: an ambiguous answer stops at review; a clear conceptual gap triggers retrieval and targeted practice.

## 7. Shared API contract

All routes use `/api/v1`. IDs are strings and timestamps are UTC ISO 8601. Existing bearer tokens authenticate requests. P2 finalizes exact schemas in the first hour and supplies fixtures to P1.

| Method/path | Purpose | Main response |
| --- | --- | --- |
| Existing `/auth/register`, `/auth/login`, `/auth/me` | Authentication | Token/profile with role |
| GET `/subjects` and `/subjects/{id}/topics` | Permitted learning scope | Subject/topic lists |
| POST `/resources` | Multipart file and subject ID | Resource ID and processing status |
| GET `/resources/{id}` | Read processing status | Status, pages, error if any |
| POST `/questions` | Teacher-created question/key/rubric | Saved question ID |
| POST `/practice` | Request grounded practice for a topic | Question with private key omitted |
| POST `/attempts` | Question ID, answer, idempotency key | Attempt ID, evaluation status, run ID |
| GET `/attempts/{id}` | Feedback and saved answer | Suggested/final score, criteria, citations, next action |
| GET `/reviews` | Teacher review queue | Authorized pending attempts |
| POST `/attempts/{id}/review` | Teacher final criterion scores and comment | Approved result and updated progress |
| GET `/progress?subject_id=...` | Student revision dashboard | Topic mastery, retention, due dates, history |
| GET `/runs/{id}` | Poll AI run | Status, sanitized steps, next action, error |

Run statuses are `queued`, `running`, `completed`, `needs_review`, and `failed`. Assessment status is separate: an AI run can complete with a descriptive mark still `pending_review`. Next actions are `explanation`, `practice`, `revision`, `teacher_review`, and `complete`.

Suggested feedback fields are `attempt_id`, `assessment_status`, `suggested_score`, `final_score`, `max_score`, `criteria`, `missing_concepts`, `citations`, `next_action`, and `run_id`. Use `null` for unapproved final scores. Errors include a stable code, readable message, and retryable flag. Preserve existing auth error compatibility.

## 8. Six-hour delivery schedule

| Time | P1 frontend | P2 backend | P3 Supabase/data | P4 AI |
| --- | --- | --- | --- | --- |
| 0–1 h | Routes, role screens, fixtures | Freeze contracts, permissions | Verify connection, migrations, seed | Verify model access, schemas, rubric fixtures |
| 1–2 h | Upload and question UI | Resource/question endpoints | Storage and extraction | Learning worker and citation checks |
| 2–3 h | Submission and feedback | MCQ scoring and attempts | Retrieval and attempt repositories | Typed marking and supervisor loop |
| 3–4 h | Review and revision views | Approval and progress integration | Progress transactions and traces | Revision formulas and review branch |
| 4–5 h | Connect all screens | Integrate complete workflow | Seed realistic due topics, fix persistence | Error paths and branching traces |
| 5–6 h | Usability fixes and demo | Regression checks, README, freeze | Fresh setup check and evidence | Guardrail checks and rehearsal |

Checkpoints: hour 1 freezes payloads and credentials; hour 3 demonstrates a saved MCQ attempt through React; hour 4 demonstrates typed review and revision updates; hour 5 completes all core paths; hour 6 records the final commit and actual test results.

If the schedule slips, reduce decorative screens and question volume. Preserve teacher review, authorized retrieval, persisted attempts, revision rules, and genuine supervisor decisions. Flag missing model access immediately; cached outputs must be visibly labeled and cannot count as verification of live orchestration.

## 9. Integration and Git workflow

1. Agree which team member occupies P1–P4. Names are intentionally unassigned.
2. Synchronize feature work with `Dev`; use `feature/frontend`, `feature/backend`, `feature/data`, and `feature/ai`, or the team's existing personal branches. The current `Nraj` branch may carry its owner's assigned work.
3. Commit this plan and the shared contracts before large parallel changes. Confirm both are available on the integration branch.
4. Keep changes inside the ownership areas. Coordinate changes to configuration, requirements, schema, and shared response fields with their owner.
5. Merge small reviewed changes at checkpoints. P2 resolves integration issues with the relevant owner.
6. Keep `.env`, keys, passwords, student data, and local database contents out of new commits. Use synthetic seed data.
7. Before the final freeze, record setup commands, required environment variable names, schema migration/seed steps, demo credentials handling, known limitations, and the tested commit hash.

Required configuration will include `DATABASE_URL`, `JWT_SECRET_KEY`, `SUPABASE_URL`, server-side storage credentials, private bucket name, `OPENAI_API_KEY`, and `OPENAI_MODEL`. P2 must add settings support for newly introduced variables. Match the PDF limit to 10 MB and enforce the 30-page cap.

## 10. Acceptance checks and demo

These checks are planned and have not been executed as part of writing this plan.

| Check | Expected result | Owner |
| --- | --- | --- |
| Upload text PDF | Private file, persisted page-tagged chunks, ready status | P3/P2 |
| Wrong MCQ | Exact score and grounded targeted practice | P2/P4 |
| Ambiguous typed answer | Review flag and no progress change | P4/P2 |
| Teacher correction | Final score saved and progress applied once | P2/P3 |
| Retention calculation | S=3 and t=2 gives about 0.51; successful recall gives S=4.8 and interval about 1.71 days | P4 |
| Duplicate submission/approval | Same attempt and one progress event | P2/P3 |
| Concurrent attempts | Consistent ordered progress updates | P2/P3 |
| Cross-user or subject request | Denied with no leaked data | P2/P3 |
| Malicious PDF instructions | No change to tool permissions or evidence scope | P4/P3 |
| Invented citation/out-of-range score | Rejected or routed to review | P4 |
| Timeout/429 | Bounded failure/retry; saved attempt remains accessible | P4/P2 |
| Refresh/restart | Saved attempt, review, and due dates remain available | P1/P3 |
| Scanned/oversized PDF | Clear rejection, no ready index | P3/P1 |

Use focused Python checks for revision math, permissions, idempotency, scoring, and output validation; run a frontend build and exercise the complete UI flow. Record results as pass/fail with the tested commit and any limitations.

### Five-minute demonstration

1. Teacher opens the subject and shows an uploaded resource with page references.
2. Student answers a verified MCQ incorrectly; show exact scoring, retrieval, explanation, and a new recall question.
3. Student submits an ambiguous typed answer; show pending teacher review and unchanged mastery.
4. Teacher approves or corrects the suggested mark; show the final score and one progress update.
5. Open a seeded due topic, show predicted retention, complete successful recall, and show the longer next interval.
6. Show the differing tool traces and explain the six-call/60-second limits.

### Final completion checklist

- [ ] Four owners assigned and contracts shared.
- [ ] Supabase connection, private storage, migrations, and seeds verified.
- [ ] Student and teacher demo paths work through React.
- [ ] Source-grounded feedback and two supervisor branches demonstrated.
- [ ] Approved results update revision state exactly once.
- [ ] Core acceptance checks recorded with actual results.
- [ ] README reproduces the setup and identifies current limitations.
- [ ] Final demo commit recorded and all four members rehearse their part.
