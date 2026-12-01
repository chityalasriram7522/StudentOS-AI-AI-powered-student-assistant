# StudentOS AI

A multi-agent student assistant powered by **LangGraph**, **Google Gemini (`google-genai`)**, **FastAPI**, **MySQL**, **ChromaDB**, and **React + Tailwind CSS**.

## Architecture

- **LangGraph Orchestrator**: `load_memory -> router -> run_agents (sequential) -> synthesizer -> save_memory`
- **Extensible Agent Registry** (`backend/app/agents/registry.py`):
  - **Study Planner Agent**: Gemini syllabus parsing + deterministic Python scheduling (last 20% revision slots, daily capacity, missed-task rescheduling).
  - **Placement Preparation Agent**: Role roadmaps, DSA practice problem interface, stateful turn-by-turn mock interviews (0–10 scoring, feedback, ideal answer), skill-gap tracking.
  - **Learning Assistant Agent**: Custom PDF RAG (`pypdf` -> ~800 token chunks with 100 overlap -> Gemini embeddings -> ChromaDB filtered by `user_id` & `document_id`), citations + similarity threshold, summaries, notes, quizzes, flip flashcards.
  - **Coming Soon**: Coding Mentor, Career Guidance, Opportunity Finder (ready to drop in via `register_agent`).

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

### 3. Run Tests
```bash
cd backend
pytest -v
```

---

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Chat/structured output model (e.g. `gemini-2.5-flash`) |
| `EMBEDDING_MODEL` | Embedding model (e.g. `text-embedding-004`) |
| `DATABASE_URL` | MySQL SQLAlchemy URL (`mysql+pymysql://user:pass@host:3306/studentos`) |
| `JWT_SECRET` | Long random secret for JWT signing |
| `CHROMA_PATH` | Persistent directory for ChromaDB vectors |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |

### Frontend (`frontend/.env.example`)
| Variable | Description |
|---|---|
| `VITE_API_URL` | Deployed backend base URL |

---

## Deployment

### Backend on Render
1. Provision an **external MySQL database** (e.g., Railway, Aiven, PlanetScale, or RDS) — Render does not include managed MySQL.
2. Create a new **Web Service** on Render pointing to `backend/` (uses `backend/Dockerfile` and `backend/render.yaml`).
3. Attach a **Persistent Disk** mounted at `/app/data` and set `CHROMA_PATH=/app/data/chroma` (note: Render free-tier disks are ephemeral; use a paid disk for persistent vectors).
4. Set `GEMINI_API_KEY`, `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGINS` (your Vercel URL) in Render Environment Variables.
5. Health check path is `/health`.

### Frontend on Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. `frontend/vercel.json` handles SPA client-side routing rewrites.
3. Set Environment Variable `VITE_API_URL` to your Render backend URL and deploy.
