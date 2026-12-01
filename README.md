# StudentOS AI

**Live Frontend:** [https://student-os-ai-ai-powered-student-as.vercel.app](https://student-os-ai-ai-powered-student-as.vercel.app)

**StudentOS AI** is a full-stack, multi-agent AI learning, coding, and career assistant for students, powered by **LangGraph**, **Google Gemini (`google-genai`)**, **FastAPI**, **SQLAlchemy / MySQL / SQLite**, **ChromaDB**, and **React + Tailwind CSS**.

Instead of relying on one monolithic prompt, StudentOS AI uses a **LangGraph Orchestrator** and an **auto-discovered Agent Registry** to route requests across **6 specialized AI agents**, backed by persistent SQL memory, user-isolated RAG vector search, and deterministic Python scheduling/analytics.

---

## Architecture

### 1. LangGraph Orchestrator (`backend/app/agents/orchestrator.py`)
Every `/chat` request runs through a 5-node `StateGraph(OrchestratorState)`:
1. **`load_memory`** — Loads the student's profile, active study plan, recent chat history, and persisted `MemoryItem` facts from SQL.
2. **`router`** — Classifies intent and selects the required agents (with a JSON repair fallback if the LLM returns malformed JSON).
3. **`run_agents`** — Executes agents in two waves:
   - **Wave 1 (Parallel):** Independent agents (`placement`, `learning`, `coding_mentor`, `career_guidance`, `opportunity_finder`) run concurrently.
   - **Wave 2:** `planner` runs after Wave 1 so it can incorporate outputs (such as identified skill gaps) into the student's study schedule.
4. **`synthesizer`** — Deterministic `<1 ms` Python combiner (no extra LLM round-trip) that merges multi-agent outputs cleanly.
5. **`save_memory`** — Saves conversation turns, `AgentRun` telemetry, and extracted memory facts to SQL.

### 2. Drop-In Agent Registry (`backend/app/agents/registry.py`)
`discover_agents()` automatically scans `*_agent.py` files in `backend/app/agents/` and registers each `AgentSpec` into `AGENT_REGISTRY`. All **6 agents** are auto-discovered at startup.

---

## The 6 Specialized AI Agents

| Agent | Key Capabilities & Guardrails |
| :--- | :--- |
| **1. Study Planner (`planner`)** | Gemini parses raw syllabi into structured topics, then a **deterministic Python scheduler** allocates study blocks respecting daily hour capacity, reserves the **last 20% of days for revision**, and supports missed-task rescheduling with capacity-overflow warnings. |
| **2. Placement Prep (`placement`)** | Single-call structured role roadmaps (`RoadmapResponse`), DSA practice drills (`DSAPracticeProvider`), and stateful turn-by-turn **Mock Interviews** (0–10 score, feedback, ideal answer, adaptive follow-up, final report, and persisted `SkillGap` tracking). |
| **3. AI Coding Mentor (`coding_mentor`)** | Supports **Java, Python, JavaScript, and SQL**. Provides clean empty starter stubs, **safe static analysis only** (never executes arbitrary submitted code on the server), **hints-first** teaching (hiding corrected code until requested when score `< 7`), line-by-line explanations, syntax/logical error diagnosis (`why_it_occurred`), coding quizzes, SQL submission history (`coding_submissions`), and **repeated-mistake detection** (`>= 2` occurrences) with targeted exercises. |
| **4. Career Guidance (`career_guidance`)** | Covers **8 career paths** (`Software Developer`, `Java Developer`, `Frontend Developer`, `Full Stack Developer`, `Data Analyst`, `AI/ML Engineer`, `Generative AI Developer`, `Cloud Engineer`), analyzes educational background, highlights strengths and skill gaps, explains reasoning with a non-employment-guarantee disclaimer, and saves interactive progress-tracked roadmaps (`career_plans`) with projects and certifications. |
| **5. Opportunity Finder (`opportunity_finder`)** | Strictly separates **verified official portals** (`VERIFIED_PORTALS`) and optional live search (`TAVILY_API_KEY` / `LIVE_OPPORTUNITY_SEARCH`) from `ai_recommendations`. Never invents openings or deadlines (explicitly states when live search is disabled) and tracks saved opportunities (`pending`, `applied`, `rejected`) in `saved_opportunities`. |
| **6. AI Learning Assistant (`learning`)** | Custom RAG pipeline (`backend/app/rag/pipeline.py`) supporting **PDF, DOCX, and TXT** uploads: extracts content, chunks into ~800-token sections (100-token overlap), embeds via `gemini-embedding-001`, and stores vectors in **ChromaDB** filtered by `user_id` and `document_id`. Enforces a **`0.35` cosine similarity threshold** (`"not found in your materials"` fallback), plus chapter summaries, beginner-friendly explanations, flip flashcards, and MCQs that update `Topic.mastery_score`. |

---

## Frontend Application (8 Pages)

Built with **React (Vite)**, **React Router**, **Tailwind CSS**, **Axios**, **TanStack Query**, and **Recharts**:
1. **My Dashboard (`/dashboard`)** — Orchestrator command bar, today's tasks, streak counter, upcoming exam countdown, mini calendar, and active skill gaps.
2. **Study Planner (`/planner`)** — Syllabus parser, daily schedule generator, and missed-task rescheduler.
3. **Placement Prep (`/placement`)** — Role roadmaps, DSA drills, and stateful mock interviews.
4. **Coding Practice (`/coding-practice`)** — Multi-language static-analysis teacher, progressive hints (`1/3`), line-by-line explanations, coding quizzes, and repeated-weakness tracker.
5. **Career Guidance (`/career-guidance`)** — Role comparison across 8 tracks, skill gap analysis, and interactive roadmap progress.
6. **Opportunities (`/opportunities`)** — Verified portals, AI-matched programs, application checklists, and status tracker.
7. **AI Learning (`/learning`)** — PDF/DOCX/TXT upload, RAG Q&A with page/section citations, summaries, notes, quizzes, and flip flashcards.
8. **My Progress (`/progress`)** — Recharts analytics for completed study hours, quiz score trends, skill gap severity, and topic mastery.

Global UX includes sticky navigation, natural window scrolling, automatic scroll-to-top on route transitions, and a floating `↑ Top` button (`frontend/src/components/Layout.jsx` & `frontend/src/index.css`).

---

## Performance & Latency Optimizations

- **Fast Model + Singleton Client:** Uses `gemini-3.5-flash-lite` with an `@lru_cache` singleton `genai.Client` and bounded `max_output_tokens`.
- **5-Minute TTL Cache (`backend/app/core/cache.py`):** Caches repeated problem/generation lookups (cold `/coding/problems` ~`2.55 s` → cached ~`3.9 ms`).
- **Parallel Execution:** Wave 1 LangGraph agents execute concurrently; `explain_concept` and `generate_quiz_questions` run in parallel in `learning_agent.py`.
- **Deterministic `<1 ms` Synthesis:** Combines multi-agent responses in Python without an extra LLM synthesis call (multi-agent `/chat` across 3 agents completes in ~`3.49 s`).

---

## Security, Auth & Data Model

- **Authentication & Rate Limiting:** JWT (`PyJWT` + `bcrypt`) with protected routes and `slowapi` rate limiting (`20/minute` default on LLM endpoints).
- **Strict Per-User Isolation:** Enforced on all SQL queries (`user_id`) and ChromaDB vector queries (`user_id` + `document_id` metadata filters).
- **19 SQLAlchemy Models (`backend/app/models/__init__.py`):** `User`, `StudentProfile`, `Syllabus`, `Topic`, `StudyPlan`, `StudyTask`, `Document`, `Quiz`, `QuizQuestion`, `QuizAttempt`, `Flashcard`, `InterviewSession`, `InterviewTurn`, `SkillGap`, `MemoryItem`, `ChatMessage`, `AgentRun`, `CodingSubmission`, `CareerPlan`, and `SavedOpportunity`.

---

## Tech Stack

- **Frontend:** React.js (Vite), React Router, Tailwind CSS, Axios, TanStack Query, Recharts, Lucide Icons
- **Backend:** Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `slowapi`
- **AI & RAG:** LangGraph, `google-genai` (`gemini-3.5-flash-lite`, `gemini-embedding-001`), ChromaDB, `pypdf`, `python-docx`
- **Database:** MySQL (`pymysql` + `cryptography`) or SQLite for local/free-tier deployments

---

## Local Setup

### 1. Backend (Python 3.11+ / FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your GEMINI_API_KEY, DATABASE_URL, and JWT_SECRET
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:8000
npm run dev
```

### 3. Verification & Tests
```bash
cd backend
pytest -v
```
- **Backend test suite:** 11 tests covering JWT auth, cross-user SQL/vector isolation, 6-agent registry discovery, Coding Mentor static analysis & repeated mistakes, deterministic scheduler & rescheduling, router JSON repair, and end-to-end acceptance flows (`11 passed in 11.14s`).
- **Frontend production build:** `cd frontend && npm run build` (`0` errors).

---

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Description |
| :--- | :--- |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Chat/structured output model (e.g., `gemini-3.5-flash-lite`) |
| `EMBEDDING_MODEL` | Embedding model (e.g., `gemini-embedding-001`) |
| `DATABASE_URL` | MySQL (`mysql+pymysql://...`) or SQLite (`sqlite:///./studentos_local.db`) |
| `JWT_SECRET` | Long random secret for JWT signing |
| `CHROMA_PATH` | Persistent directory for ChromaDB vectors |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins (`https://*.vercel.app` is also allowed via regex) |
| `MAX_UPLOAD_MB` | Max document upload size in MB (`10`) |
| `RATE_LIMIT_LLM` | Rate limit for LLM routes (`20/minute`) |
| `TAVILY_API_KEY` / `LIVE_OPPORTUNITY_SEARCH` | Optional live web search for Opportunity Finder |

### Frontend (`frontend/.env.example`)
| Variable | Description |
| :--- | :--- |
| `VITE_API_URL` | Deployed backend base URL (no trailing slash) |

---

## Deployment

### Backend on Render (`backend/Dockerfile` & `backend/render.yaml`)
1. Create a **Web Service** on Render pointing to **Root Directory:** `backend`, **Runtime:** `Docker`, **Health Check Path:** `/health`.
2. Set `GEMINI_API_KEY`, `DATABASE_URL` (e.g. `sqlite:////app/data/studentos.db` for free tier, or external MySQL for production persistence), `JWT_SECRET`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `EMBEDDING_MODEL=gemini-embedding-001`, and `CHROMA_PATH=/app/data/chroma`.
3. Note: For persistent vectors/DB across restarts in production, attach a persistent disk at `/app/data` and use an external MySQL database.

### Frontend on Vercel (`frontend/vercel.json`)
1. Import the repository in Vercel with **Root Directory** set to `frontend`.
2. `frontend/vercel.json` handles SPA client-side routing rewrites.
3. Set `VITE_API_URL` to your Render backend URL and deploy.
