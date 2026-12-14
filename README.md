# JanSetu AI — Civic Climate Equity & Urban Nature Restoration

**JanSetu AI** (REIMAGINE 2026 · Track 04 RE:CITY · Team ecorithm) connects citizens and urban planners to bring nature back into dense city blocks through multilingual environmental reporting, explainable Climate Equity scoring, GIS hotspot clustering, and participatory green project voting.

> **Prototype & Data Provenance Notice:** Seeded Delhi ward records and socio-economic vulnerability baselines are clearly labelled as demonstration data (`is_demonstration`). Community votes capture participatory prioritization preferences and do not constitute binding municipal budget approvals.

---

## Key Features

- **Editorial Civic Platform (`#/home`):** Mission overview, live ledger snapshot, interactive GIS & Climate Equity preview, structural urban problem context, workflow breakdown, and transparency FAQ.
- **Multilingual Citizen Reporting Studio (`#/report`):** Bilingual English & Hindi (Devanagari) intake, browser voice dictation + optional audio transcription, validated photo upload (`PNG`/`JPEG`/`WebP` magic-byte & size checks), explicit opt-in GPS or manual OpenStreetMap Leaflet pin placement, and live AI + Climate Equity preview.
- **Interactive GIS Explorer (`#/map`):** OpenStreetMap Leaflet map with filterable environmental reports, AI complaint clusters, proposed restoration pilots, and detailed report inspector modal.
- **Explainable Climate Equity Engine:** Computes `0.35V + 0.30C + 0.20U + 0.15E` (Vulnerability, Cluster Severity, Urgency, Eco-Impact) with component breakdowns, plain-language rationale, data provenance, and methodology limitation notes.
- **Participatory Green Proposals & Voting (`#/projects`):** Ranks community restoration proposals (Rain Gardens, Permeable Pathways, Urban Forestry, Bioswale & Sponge Strips) with duplicate-vote prevention across authenticated accounts and prototype sessions.
- **Citizen Hub (`#/citizen`):** Personal submitted reports ledger, voting history, and recent neighbourhood issues.
- **Municipal Planner Console (`#/admin`):** Role-protected (`role: "admin"`) analytics, cluster-to-proposal creation, workflow status transitions with immutable `status_history` audit notes, and proposal lifecycle management.

---

## Architecture & Stack

- **Backend:** FastAPI + Uvicorn + Pydantic (`server/main.py`, `server/schemas.py`, `server/security.py`, `server/ai_service.py`, `server/equity_engine.py`, `server/db.py`, `server/seed.py`)
- **Database:** Dual-backend layer (`server/db.py`) supporting **Supabase PostgreSQL** (`DATABASE_URL` + `supabase/schema.sql`) and zero-setup **SQLite** fallback (`data/jansetu.db`)
- **Frontend:** Modular React 18 + HTM + Tailwind CSS + Leaflet (`frontend/index.html`, `frontend/static/js/`) served directly by FastAPI with vendored local assets (`frontend/vendor/`)
- **AI & Voice Layer:** Optional Google Gemini (`GEMINI_API_KEY`) for bilingual AI triage and OpenAI Whisper (`OPENAI_API_KEY`) for audio transcription, with transparent rule-based fallback (`provider_mode: "deterministic_demo"`) when credentials are not configured.

---

## Quick Start (Local Development)

### 1. Prerequisites
- Python 3.12+ (tested on Python 3.14.7)
- Virtual environment `.venv` with dependencies from `requirements.txt`

### 2. Install Dependencies (if setting up fresh)
```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Configure Environment (Optional)
Copy `.env.example` to `.env` if you want to enable PostgreSQL or live AI API keys:
```bash
cp .env.example .env
```
Without `.env`, the app runs immediately in **SQLite + Deterministic Demo AI** mode.

### 4. Run the Application
```bash
.\.venv\Scripts\python.exe run_server.py
```
Then open `http://127.0.0.1:8000` in your browser.

### Evaluation Demo Accounts
- **Citizen:** `citizen@jansetu.demo` / `CitizenDemo2026!`
- **Planner / Admin:** `planner@jansetu.demo` / `PlannerDemo2026!`

---

## Running Automated Tests

```bash
.\.venv\Scripts\python.exe -m pytest tests\test_api.py -v
```
