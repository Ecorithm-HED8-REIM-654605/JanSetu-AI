# JanSetu AI — Environment, Database & Deployment Guide

## 1. Environment Variables

All configuration is read from environment variables (or `.env` in the project root via `server/config.py`):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `HOST` | `127.0.0.1` | Bind host (`0.0.0.0` for container/cloud hosting). |
| `PORT` | `8000` | HTTP/HTTPS listening port. |
| `JANSETU_ENV` | `development` | Set to `production` in deployed environments. |
| `DATABASE_URL` | `""` | PostgreSQL / Supabase connection string. Leave blank to use local SQLite (`data/jansetu.db`). |
| `SUPABASE_DB_URL` | `""` | Alternate env var for PostgreSQL connection string if `DATABASE_URL` is unset. |
| `JANSETU_SESSION_SECRET` | auto-generated in `data/.session_secret` | **Required in production** (32+ byte random secret for HMAC-SHA256 session cookies). |
| `JANSETU_HTTPS` | `false` | Enable local TLS using `.certs/jansetu-local.crt` and `.certs/jansetu-local.key`. |
| `JANSETU_COOKIE_SECURE` | matches `JANSETU_HTTPS` | Set `true` behind HTTPS reverse proxies in production. |
| `GEMINI_API_KEY` | `""` | Optional Google Gemini API key for live bilingual report triage. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID used when `GEMINI_API_KEY` is set. |
| `OPENAI_API_KEY` | `""` | Optional OpenAI API key for server-side Whisper voice transcription. |
| `WHISPER_MODEL` | `whisper-1` | OpenAI Whisper model ID. |
| `MAX_UPLOAD_BYTES` | `2097152` (2 MB) | Maximum accepted photo evidence upload size. |

---

## 2. Database Setup

### Option A: Local SQLite (Zero Config)
- Automatically initializes `data/jansetu.db` on startup (`Database.init_schema()` + `ensure_seeded()`).
- Ideal for local evaluation and automated tests.

### Option B: Supabase PostgreSQL (Production)
1. Create a Supabase project and open the **SQL Editor**.
2. Execute the full schema in `supabase/schema.sql` (creates `users`, `complaint_categories`, `report_locations`, `complaint_clusters`, `citizen_reports`, `report_evidence`, `ai_processing_results`, `climate_equity_scores`, `status_history`, `restoration_proposals`, `community_votes`, and indexes).
3. Set `DATABASE_URL=postgresql://postgres:<PASSWORD>@<HOST>:5432/postgres?sslmode=require` in your deployment environment.
4. Start the FastAPI server; `ensure_seeded()` idempotently seeds categories, demo accounts, and initial demonstration records only if tables are empty.

---

## 3. Production Deployment Checklist

1. Set `JANSETU_ENV=production` and a strong `JANSETU_SESSION_SECRET`.
2. Set `JANSETU_COOKIE_SECURE=true` behind your TLS-terminating reverse proxy (Nginx, Caddy, Render, Railway, or Fly.io).
3. Configure `DATABASE_URL` to Supabase/PostgreSQL and persist `data/uploads/` (or swap to S3/Supabase Storage if scaling horizontally across multiple instances).
4. Start with Uvicorn workers:
   ```bash
   uvicorn server.main:app --host 0.0.0.0 --port 8000 --workers 2
   ```
5. Verify `GET /api/health` returns `{"status": "ok"}` and confirms `database_mode` and `ai_mode`.
