"""FastAPI application for JanSetu AI — Civic Climate Equity & Urban Nature Restoration."""

from __future__ import annotations

import json
import secrets
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile, status
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

from .ai_service import CATEGORY_PROFILES, analyze_report, match_or_create_cluster, transcribe_audio
from .config import Settings, get_settings
from .db import Database
from .equity_engine import compute_climate_equity_score, format_breakdown_dict
from .schemas import (
    AIPreviewRequest,
    LoginRequest,
    ProposalCreateRequest,
    ProposalStatusUpdateRequest,
    RegisterRequest,
    StatusUpdateRequest,
    VoteRequest,
)
from .security import (
    SESSION_COOKIE_NAME,
    SlidingWindowRateLimiter,
    create_session_token,
    detect_image_extension,
    hash_password,
    verify_password,
    verify_session_token,
)
from .seed import DEMO_WARDS, ensure_seeded

VOTER_COOKIE_NAME = "jansetu_voter"

WARD_VULNERABILITY_INDEX = {w["ward_name"]: w for w in DEMO_WARDS}


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "unknown"


def _infer_ward_baseline(ward_name: str) -> tuple[float, str, str]:
    if ward_name in WARD_VULNERABILITY_INDEX:
        w = WARD_VULNERABILITY_INDEX[ward_name]
        return (
            float(w["vulnerability_estimate"]),
            str(w["vulnerability_source_note"]),
            str(w["population_density_band"]),
        )
    return (
        62.0,
        "Default estimated urban ward baseline (user-submitted locality; formal socio-economic survey pending)",
        "Estimated Moderate-High",
    )


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    settings = custom_settings or get_settings()
    db = Database(settings)
    db.init_schema()
    ensure_seeded(db, settings)
    limiter = SlidingWindowRateLimiter()

    app = FastAPI(
        title="JanSetu AI API",
        description="Civic Climate Equity & Urban Nature Restoration Platform (REIMAGINE 2026 — Team ecorithm)",
        version="2.0.0",
    )
    app.state.settings = settings
    app.state.db = db
    app.state.limiter = limiter

    def enforce_rate_limit(request: Request, bucket: str, max_requests: int, window_seconds: int) -> None:
        key = f"{bucket}:{_client_ip(request)}"
        if not limiter.allow(key, max_requests, window_seconds):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please wait a moment and try again.",
            )

    def get_current_user(request: Request) -> dict[str, Any] | None:
        token = request.cookies.get(SESSION_COOKIE_NAME)
        if not token:
            return None
        payload = verify_session_token(token, settings.session_secret)
        if not payload:
            return None
        uid = int(payload["uid"])
        with db.connect() as conn:
            user = db.fetchone(
                conn,
                "SELECT id, full_name, email, role, preferred_language, ward_name, created_at FROM users WHERE id = %s",
                (uid,),
            )
        return user

    def require_user(user: dict[str, Any] | None = Depends(get_current_user)) -> dict[str, Any]:
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
        return user

    def require_admin(user: dict[str, Any] = Depends(require_user)) -> dict[str, Any]:
        if user["role"] != "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Municipal planner/admin role required.")
        return user

    def _serialize_report_row(conn: Any, row: dict[str, Any]) -> dict[str, Any]:
        evidence = db.fetchall(
            conn,
            "SELECT id, storage_path, mime_type, byte_size, caption, uploaded_at FROM report_evidence WHERE report_id = %s",
            (row["id"],),
        )
        history = db.fetchall(
            conn,
            """
            SELECT id, previous_status, new_status, changed_by_role, note, changed_at
            FROM status_history
            WHERE report_id = %s
            ORDER BY id ASC
            """,
            (row["id"],),
        )
        score_row = db.fetchone(
            conn,
            "SELECT * FROM climate_equity_scores WHERE report_id = %s",
            (row["id"],),
        )
        ai_row = db.fetchone(
            conn,
            "SELECT * FROM ai_processing_results WHERE report_id = %s",
            (row["id"],),
        )
        cluster_row = None
        if row.get("cluster_id"):
            cluster_row = db.fetchone(
                conn,
                "SELECT id, cluster_code, cluster_name, area_name, report_count, cluster_severity_score, explainability_summary FROM complaint_clusters WHERE id = %s",
                (row["cluster_id"],),
            )
        linked_proposal = None
        if row.get("cluster_id"):
            linked_proposal = db.fetchone(
                conn,
                "SELECT id, proposal_code, title, intervention_type, status FROM restoration_proposals WHERE cluster_id = %s LIMIT 1",
                (row["cluster_id"],),
            )

        keywords: list[str] = []
        if ai_row and ai_row.get("extracted_keywords_json"):
            try:
                keywords = json.loads(ai_row["extracted_keywords_json"])
            except Exception:
                keywords = []

        return {
            "id": row["id"],
            "reference_code": row["reference_code"],
            "title": row["title"],
            "description": row["description"],
            "category_slug": row["category_slug"],
            "category_name_en": row.get("category_name_en", row["category_slug"]),
            "category_name_hi": row.get("category_name_hi", ""),
            "category_color": row.get("color_hex", "#1E6B4B"),
            "language": row["language"],
            "input_mode": row["input_mode"],
            "voice_transcript_raw": row["voice_transcript_raw"],
            "status": row["status"],
            "support_count": int(row["support_count"]),
            "is_demonstration": bool(row["is_demonstration"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "location": {
                "ward_name": row["ward_name"],
                "locality_name": row["locality_name"],
                "latitude": float(row["latitude"]),
                "longitude": float(row["longitude"]),
                "location_source": row["location_source"],
                "is_demonstration": bool(row["loc_is_demo"]),
                "population_density_band": row["population_density_band"],
            },
            "ai_processing": (
                {
                    "provider_mode": ai_row["provider_mode"],
                    "model_name": ai_row["model_name"],
                    "detected_language": ai_row["detected_language"],
                    "ai_summary_en": ai_row["ai_summary_en"],
                    "ai_summary_hi": ai_row["ai_summary_hi"],
                    "predicted_category_slug": ai_row["predicted_category_slug"],
                    "extracted_keywords": keywords,
                    "uncertainty_notes": ai_row["uncertainty_notes"],
                    "confidence_score": float(ai_row["confidence_score"]),
                    "classification_rationale": ai_row["classification_rationale"],
                }
                if ai_row
                else None
            ),
            "climate_equity": format_breakdown_dict(score_row) if score_row else None,
            "cluster": cluster_row,
            "linked_proposal": linked_proposal,
            "evidence": [
                {
                    "id": ev["id"],
                    "url": f"/uploads/{Path(ev['storage_path']).name}",
                    "mime_type": ev["mime_type"],
                    "byte_size": int(ev["byte_size"]),
                    "caption": ev["caption"],
                }
                for ev in evidence
            ],
            "status_history": history,
        }

    # --- Health & System Status ---
    @app.get("/api/health")
    def health_check() -> dict[str, Any]:
        return {
            "status": "ok",
            "database_mode": db.backend_name,
            "database_url_configured": db.database_url_configured,
            "postgres_driver_available": db.postgres_driver_available,
            "ai_mode": "live_gemini" if settings.gemini_api_key else "deterministic_demo",
            "whisper_configured": bool(settings.openai_api_key),
        }

    @app.get("/api/system-status")
    def system_status() -> dict[str, Any]:
        with db.connect() as conn:
            reports_cnt = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM citizen_reports")["cnt"]
            clusters_cnt = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM complaint_clusters")["cnt"]
            proposals_cnt = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM restoration_proposals")["cnt"]
            votes_cnt = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM community_votes")["cnt"]
        return {
            "project": "JanSetu AI",
            "team": "Team ecorithm",
            "event": "REIMAGINE 2026 — Track 04: RE:CITY",
            "database_mode": db.backend_name,
            "ai_mode": "live_gemini" if settings.gemini_api_key else "deterministic_demo",
            "whisper_configured": bool(settings.openai_api_key),
            "counts": {
                "reports": int(reports_cnt),
                "clusters": int(clusters_cnt),
                "proposals": int(proposals_cnt),
                "votes": int(votes_cnt),
            },
            "notices": {
                "demonstration_data": "Seeded ward records are demonstration examples and not live municipal complaints.",
                "voting_disclaimer": "Community votes reflect participatory preference collection, not official municipal budget approval.",
            },
        }

    # --- Authentication ---
    @app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
    def register(payload: RegisterRequest, request: Request, response: Response) -> dict[str, Any]:
        enforce_rate_limit(request, "register", max_requests=10, window_seconds=60)
        with db.connect() as conn:
            existing = db.fetchone(conn, "SELECT id FROM users WHERE email = %s", (payload.email,))
            if existing:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
            user_id = db.insert_returning_id(
                conn,
                """
                INSERT INTO users (full_name, email, password_hash, role, preferred_language, ward_name)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    payload.full_name.strip(),
                    payload.email,
                    hash_password(payload.password),
                    "citizen",
                    payload.preferred_language,
                    payload.ward_name.strip(),
                ),
            )
            user = db.fetchone(
                conn,
                "SELECT id, full_name, email, role, preferred_language, ward_name, created_at FROM users WHERE id = %s",
                (user_id,),
            )
        token = create_session_token(user_id, "citizen", settings.session_secret, settings.session_ttl_seconds)
        response.set_cookie(
            key=SESSION_COOKIE_NAME,
            value=token,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure,
            max_age=settings.session_ttl_seconds,
        )
        return {"user": user}

    @app.post("/api/auth/login")
    def login(payload: LoginRequest, request: Request, response: Response) -> dict[str, Any]:
        enforce_rate_limit(request, "login", max_requests=15, window_seconds=60)
        email = payload.email.strip().lower()
        with db.connect() as conn:
            row = db.fetchone(conn, "SELECT * FROM users WHERE email = %s", (email,))
        if not row or not verify_password(payload.password, row["password_hash"]):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
        token = create_session_token(int(row["id"]), row["role"], settings.session_secret, settings.session_ttl_seconds)
        response.set_cookie(
            key=SESSION_COOKIE_NAME,
            value=token,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure,
            max_age=settings.session_ttl_seconds,
        )
        return {
            "user": {
                "id": row["id"],
                "full_name": row["full_name"],
                "email": row["email"],
                "role": row["role"],
                "preferred_language": row["preferred_language"],
                "ward_name": row["ward_name"],
            }
        }

    @app.post("/api/auth/logout")
    def logout(response: Response) -> dict[str, str]:
        response.delete_cookie(SESSION_COOKIE_NAME)
        return {"status": "logged_out"}

    @app.get("/api/auth/me")
    def auth_me(user: dict[str, Any] | None = Depends(get_current_user)) -> dict[str, Any]:
        return {"user": user}

    # --- Categories ---
    @app.get("/api/categories")
    def list_categories() -> dict[str, Any]:
        with db.connect() as conn:
            rows = db.fetchall(conn, "SELECT * FROM complaint_categories ORDER BY slug ASC")
        return {"categories": rows}

    # --- AI Preview & Voice Transcription ---
    @app.post("/api/ai/analyze-preview")
    def ai_analyze_preview(payload: AIPreviewRequest, request: Request) -> dict[str, Any]:
        enforce_rate_limit(request, "ai_preview", max_requests=30, window_seconds=60)
        ai_out = analyze_report(
            settings,
            payload.title,
            payload.description,
            payload.category_slug,
            payload.preferred_language,
            has_photo=payload.has_photo,
        )
        eq = compute_climate_equity_score(
            category_slug=ai_out.predicted_category_slug,
            vulnerability_estimate=payload.ward_vulnerability,
            vulnerability_source_note="Selected ward estimated baseline (preview)",
            cluster_report_count=1,
            support_count=1,
            title=payload.title,
            description=payload.description,
            is_demonstration=False,
        )
        return {
            "ai_processing": {
                "provider_mode": ai_out.provider_mode,
                "model_name": ai_out.model_name,
                "detected_language": ai_out.detected_language,
                "ai_summary_en": ai_out.ai_summary_en,
                "ai_summary_hi": ai_out.ai_summary_hi,
                "predicted_category_slug": ai_out.predicted_category_slug,
                "extracted_keywords": ai_out.extracted_keywords,
                "uncertainty_notes": ai_out.uncertainty_notes,
                "confidence_score": ai_out.confidence_score,
                "classification_rationale": ai_out.classification_rationale,
            },
            "climate_equity_preview": {
                "vulnerability_v": eq.vulnerability_v,
                "cluster_severity_c": eq.cluster_severity_c,
                "urgency_u": eq.urgency_u,
                "eco_impact_e": eq.eco_impact_e,
                "overall_score": eq.overall_score,
                "priority_tier": eq.priority_tier,
                "weighted_contributions": eq.weighted_contributions,
                "explanation_text": eq.explanation_text,
            },
        }

    @app.post("/api/ai/transcribe")
    async def ai_transcribe(
        request: Request,
        audio: UploadFile = File(...),
        language_hint: str = Form("hi"),
    ) -> dict[str, Any]:
        enforce_rate_limit(request, "transcribe", max_requests=10, window_seconds=60)
        raw = await audio.read()
        if len(raw) > 5 * 1024 * 1024:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio file exceeds 5 MB limit.")
        return transcribe_audio(settings, raw, audio.filename or "voice-note.webm", language_hint)

    # --- Reports ---
    @app.get("/api/reports")
    def list_reports(
        category: str | None = None,
        status_filter: str | None = None,
        priority: str | None = None,
        q: str | None = None,
        cluster_id: int | None = None,
        mine: bool = False,
        user: dict[str, Any] | None = Depends(get_current_user),
    ) -> dict[str, Any]:
        clauses: list[str] = []
        params: list[Any] = []
        if category and category != "all":
            clauses.append("r.category_slug = %s")
            params.append(category)
        if status_filter and status_filter != "all":
            clauses.append("r.status = %s")
            params.append(status_filter)
        if priority and priority != "all":
            clauses.append("ces.priority_tier = %s")
            params.append(priority)
        if cluster_id is not None:
            clauses.append("r.cluster_id = %s")
            params.append(cluster_id)
        if mine:
            if not user:
                return {"reports": []}
            clauses.append("r.user_id = %s")
            params.append(user["id"])
        if q and q.strip():
            term = f"%{q.strip().lower()}%"
            clauses.append("(LOWER(r.title) LIKE %s OR LOWER(r.description) LIKE %s OR LOWER(l.ward_name) LIKE %s OR LOWER(l.locality_name) LIKE %s)")
            params.extend([term, term, term, term])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql = f"""
            SELECT
                r.*,
                c.name_en AS category_name_en,
                c.name_hi AS category_name_hi,
                c.color_hex,
                l.ward_name,
                l.locality_name,
                l.latitude,
                l.longitude,
                l.location_source,
                l.is_demonstration AS loc_is_demo,
                l.population_density_band
            FROM citizen_reports r
            JOIN complaint_categories c ON c.slug = r.category_slug
            JOIN report_locations l ON l.id = r.location_id
            LEFT JOIN climate_equity_scores ces ON ces.report_id = r.id
            {where_sql}
            ORDER BY COALESCE(ces.overall_score, 0) DESC, r.id DESC
        """
        with db.connect() as conn:
            rows = db.fetchall(conn, sql, tuple(params))
            items = [_serialize_report_row(conn, row) for row in rows]
        return {"reports": items}

    @app.get("/api/reports/{report_id}")
    def get_report(report_id: int) -> dict[str, Any]:
        with db.connect() as conn:
            row = db.fetchone(
                conn,
                """
                SELECT
                    r.*,
                    c.name_en AS category_name_en,
                    c.name_hi AS category_name_hi,
                    c.color_hex,
                    l.ward_name,
                    l.locality_name,
                    l.latitude,
                    l.longitude,
                    l.location_source,
                    l.is_demonstration AS loc_is_demo,
                    l.population_density_band
                FROM citizen_reports r
                JOIN complaint_categories c ON c.slug = r.category_slug
                JOIN report_locations l ON l.id = r.location_id
                WHERE r.id = %s
                """,
                (report_id,),
            )
            if not row:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
            return {"report": _serialize_report_row(conn, row)}

    @app.post("/api/reports", status_code=status.HTTP_201_CREATED)
    async def create_report(
        request: Request,
        title: str = Form(..., min_length=4, max_length=160),
        description: str = Form(..., min_length=10, max_length=2000),
        category_slug: str = Form(...),
        language: str = Form("en"),
        ward_name: str = Form(...),
        locality_name: str = Form(...),
        latitude: float = Form(...),
        longitude: float = Form(...),
        location_source: str = Form("manual_map"),
        location_consent: bool = Form(False),
        input_mode: str = Form("text"),
        voice_transcript_raw: str = Form(""),
        photo: UploadFile | None = File(None),
        user: dict[str, Any] | None = Depends(get_current_user),
    ) -> dict[str, Any]:
        enforce_rate_limit(request, "create_report", max_requests=12, window_seconds=60)

        if category_slug not in CATEGORY_PROFILES:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported environmental category.")
        if language not in ("en", "hi"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Supported languages are 'en' and 'hi'.")
        if not (-90.0 <= latitude <= 90.0 and -180.0 <= longitude <= 180.0):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid geographic coordinates.")
        if location_source not in ("gps_consented", "manual_map"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid location source.")
        if location_source == "gps_consented" and not location_consent:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Explicit consent is required before using device GPS coordinates.",
            )
        if input_mode not in ("text", "voice"):
            input_mode = "text"

        saved_photo_meta: tuple[str, str, int] | None = None
        if photo is not None and photo.filename:
            raw_bytes = await photo.read()
            if len(raw_bytes) == 0:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty.")
            if len(raw_bytes) > settings.max_upload_bytes:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"Image exceeds maximum allowed size of {settings.max_upload_bytes // (1024 * 1024)} MB.",
                )
            ext = detect_image_extension(raw_bytes)
            if not ext:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Unsupported image format. Only PNG, JPEG, and WEBP files are accepted.",
                )
            mime_map = {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}
            fname = f"{secrets.token_hex(16)}{ext}"
            dest = settings.upload_dir / fname
            dest.write_bytes(raw_bytes)
            saved_photo_meta = (str(dest), mime_map[ext], len(raw_bytes))

        vuln_est, vuln_note, density_band = _infer_ward_baseline(ward_name.strip())
        ai_out = analyze_report(
            settings,
            title.strip(),
            description.strip(),
            category_slug,
            language,
            has_photo=saved_photo_meta is not None,
        )

        with db.connect() as conn:
            loc_id = db.insert_returning_id(
                conn,
                """
                INSERT INTO report_locations (
                    ward_name, locality_name, latitude, longitude, location_source,
                    is_demonstration, vulnerability_estimate, vulnerability_source_note,
                    population_density_band
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    ward_name.strip(),
                    locality_name.strip(),
                    round(latitude, 6),
                    round(longitude, 6),
                    location_source,
                    False if db.use_postgres else 0,
                    vuln_est,
                    vuln_note,
                    density_band,
                ),
            )

            existing_clusters = db.fetchall(conn, "SELECT * FROM complaint_clusters")
            cluster_plan = match_or_create_cluster(
                existing_clusters,
                latitude,
                longitude,
                category_slug,
                ward_name.strip(),
                locality_name.strip(),
                title.strip(),
                description.strip(),
            )

            if cluster_plan["action"] == "attach":
                cluster_id = cluster_plan["cluster_id"]
                db.execute(
                    conn,
                    """
                    UPDATE complaint_clusters
                    SET centroid_lat = %s, centroid_lng = %s, report_count = %s,
                        cluster_severity_score = %s, explainability_summary = %s
                    WHERE id = %s
                    """,
                    (
                        cluster_plan["centroid_lat"],
                        cluster_plan["centroid_lng"],
                        cluster_plan["report_count"],
                        cluster_plan["cluster_severity_score"],
                        cluster_plan["explainability_summary"],
                        cluster_id,
                    ),
                )
                cluster_n = int(cluster_plan["report_count"])
            else:
                cnt_row = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM complaint_clusters")
                next_clu_num = int(cnt_row["cnt"]) + 1 if cnt_row else 1
                cluster_code = f"CLU-2026-{next_clu_num:03d}"
                cluster_id = db.insert_returning_id(
                    conn,
                    """
                    INSERT INTO complaint_clusters (
                        cluster_code, cluster_name, area_name, category_slug,
                        centroid_lat, centroid_lng, report_count, cluster_severity_score,
                        main_concern, explainability_summary, is_demonstration
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        cluster_code,
                        cluster_plan["cluster_name"],
                        cluster_plan["area_name"],
                        category_slug,
                        cluster_plan["centroid_lat"],
                        cluster_plan["centroid_lng"],
                        1,
                        cluster_plan["cluster_severity_score"],
                        cluster_plan["main_concern"],
                        cluster_plan["explainability_summary"],
                        False if db.use_postgres else 0,
                    ),
                )
                cluster_n = 1

            max_id_row = db.fetchone(conn, "SELECT COALESCE(MAX(id), 0) AS max_id FROM citizen_reports")
            next_num = (int(max_id_row["max_id"]) + 1) if max_id_row else 1
            ref_code = f"JST-2026-{next_num:04d}"

            rep_id = db.insert_returning_id(
                conn,
                """
                INSERT INTO citizen_reports (
                    reference_code, user_id, category_slug, location_id, cluster_id,
                    title, description, language, input_mode, voice_transcript_raw,
                    status, support_count, is_demonstration
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    ref_code,
                    user["id"] if user else None,
                    category_slug,
                    loc_id,
                    cluster_id,
                    title.strip(),
                    description.strip(),
                    language,
                    input_mode,
                    voice_transcript_raw.strip(),
                    "Submitted",
                    1,
                    False if db.use_postgres else 0,
                ),
            )

            if saved_photo_meta is not None:
                storage_path, mime_type, byte_size = saved_photo_meta
                db.execute(
                    conn,
                    """
                    INSERT INTO report_evidence (report_id, storage_path, mime_type, byte_size, caption)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (rep_id, storage_path, mime_type, byte_size, "Citizen uploaded site photograph"),
                )

            db.execute(
                conn,
                """
                INSERT INTO ai_processing_results (
                    report_id, provider_mode, model_name, detected_language,
                    ai_summary_en, ai_summary_hi, predicted_category_slug,
                    extracted_keywords_json, uncertainty_notes, confidence_score,
                    classification_rationale
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    rep_id,
                    ai_out.provider_mode,
                    ai_out.model_name,
                    ai_out.detected_language,
                    ai_out.ai_summary_en,
                    ai_out.ai_summary_hi,
                    ai_out.predicted_category_slug,
                    json.dumps(ai_out.extracted_keywords, ensure_ascii=False),
                    ai_out.uncertainty_notes,
                    ai_out.confidence_score,
                    ai_out.classification_rationale,
                ),
            )

            eq = compute_climate_equity_score(
                category_slug=category_slug,
                vulnerability_estimate=vuln_est,
                vulnerability_source_note=vuln_note,
                cluster_report_count=cluster_n,
                support_count=1,
                title=title.strip(),
                description=description.strip(),
                is_demonstration=False,
            )
            db.execute(
                conn,
                """
                INSERT INTO climate_equity_scores (
                    report_id, cluster_id, vulnerability_v, cluster_severity_c,
                    urgency_u, eco_impact_e, overall_score, priority_tier,
                    explanation_text, data_provenance_note, limitation_note
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    rep_id,
                    cluster_id,
                    eq.vulnerability_v,
                    eq.cluster_severity_c,
                    eq.urgency_u,
                    eq.eco_impact_e,
                    eq.overall_score,
                    eq.priority_tier,
                    eq.explanation_text,
                    eq.data_provenance_note,
                    eq.limitation_note,
                ),
            )

            db.execute(
                conn,
                """
                INSERT INTO status_history (
                    report_id, previous_status, new_status, changed_by_user_id, changed_by_role, note
                ) VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    rep_id,
                    "",
                    "Submitted",
                    user["id"] if user else None,
                    user["role"] if user else "citizen",
                    "Report submitted and queued for AI triage & Climate Equity scoring.",
                ),
            )

            created_row = db.fetchone(
                conn,
                """
                SELECT
                    r.*, c.name_en AS category_name_en, c.name_hi AS category_name_hi, c.color_hex,
                    l.ward_name, l.locality_name, l.latitude, l.longitude, l.location_source,
                    l.is_demonstration AS loc_is_demo, l.population_density_band
                FROM citizen_reports r
                JOIN complaint_categories c ON c.slug = r.category_slug
                JOIN report_locations l ON l.id = r.location_id
                WHERE r.id = %s
                """,
                (rep_id,),
            )
            assert created_row is not None
            return {"report": _serialize_report_row(conn, created_row)}

    @app.post("/api/reports/{report_id}/support")
    def support_report(report_id: int, request: Request) -> dict[str, Any]:
        enforce_rate_limit(request, "support_report", max_requests=30, window_seconds=60)
        with db.connect() as conn:
            row = db.fetchone(conn, "SELECT * FROM citizen_reports WHERE id = %s", (report_id,))
            if not row:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
            new_support = int(row["support_count"]) + 1
            db.execute(conn, "UPDATE citizen_reports SET support_count = %s WHERE id = %s", (new_support, report_id))
            loc = db.fetchone(conn, "SELECT * FROM report_locations WHERE id = %s", (row["location_id"],))
            cl = db.fetchone(conn, "SELECT * FROM complaint_clusters WHERE id = %s", (row["cluster_id"],)) if row["cluster_id"] else None
            if loc:
                eq = compute_climate_equity_score(
                    category_slug=row["category_slug"],
                    vulnerability_estimate=float(loc["vulnerability_estimate"]),
                    vulnerability_source_note=str(loc["vulnerability_source_note"]),
                    cluster_report_count=int(cl["report_count"]) if cl else 1,
                    support_count=new_support,
                    title=row["title"],
                    description=row["description"],
                    is_demonstration=bool(row["is_demonstration"]),
                )
                db.execute(
                    conn,
                    """
                    UPDATE climate_equity_scores
                    SET cluster_severity_c = %s, overall_score = %s, priority_tier = %s, explanation_text = %s
                    WHERE report_id = %s
                    """,
                    (eq.cluster_severity_c, eq.overall_score, eq.priority_tier, eq.explanation_text, report_id),
                )
        return {"report_id": report_id, "support_count": new_support}

    # --- Clusters ---
    @app.get("/api/clusters")
    def list_clusters() -> dict[str, Any]:
        with db.connect() as conn:
            clusters = db.fetchall(
                conn,
                """
                SELECT cl.*, c.name_en AS category_name_en, c.name_hi AS category_name_hi, c.color_hex
                FROM complaint_clusters cl
                JOIN complaint_categories c ON c.slug = cl.category_slug
                ORDER BY cl.cluster_severity_score DESC, cl.report_count DESC
                """,
            )
            results: list[dict[str, Any]] = []
            for cl in clusters:
                scores = db.fetchall(
                    conn,
                    "SELECT * FROM climate_equity_scores WHERE cluster_id = %s ORDER BY overall_score DESC",
                    (cl["id"],),
                )
                reports = db.fetchall(
                    conn,
                    "SELECT id, reference_code, title, status, support_count FROM citizen_reports WHERE cluster_id = %s",
                    (cl["id"],),
                )
                proposal = db.fetchone(
                    conn,
                    "SELECT id, proposal_code, title, intervention_type, status FROM restoration_proposals WHERE cluster_id = %s LIMIT 1",
                    (cl["id"],),
                )
                top_score = format_breakdown_dict(scores[0]) if scores else None
                results.append(
                    {
                        **cl,
                        "is_demonstration": bool(cl["is_demonstration"]),
                        "climate_equity": top_score,
                        "supporting_reports": reports,
                        "linked_proposal": proposal,
                    }
                )
        results.sort(
            key=lambda x: (x["climate_equity"]["overall_score"] if x["climate_equity"] else 0.0),
            reverse=True,
        )
        return {"clusters": results}

    # --- Proposals & Participatory Voting ---
    @app.get("/api/proposals")
    def list_proposals(
        request: Request,
        user: dict[str, Any] | None = Depends(get_current_user),
    ) -> dict[str, Any]:
        voter_cookie = request.cookies.get(VOTER_COOKIE_NAME, "")
        voter_key = f"user:{user['id']}" if user else (f"proto:{voter_cookie}" if voter_cookie else "")

        with db.connect() as conn:
            rows = db.fetchall(
                conn,
                """
                SELECT
                    p.*,
                    cl.cluster_code,
                    cl.cluster_name,
                    cl.report_count AS cluster_report_count
                FROM restoration_proposals p
                LEFT JOIN complaint_clusters cl ON cl.id = p.cluster_id
                ORDER BY p.id ASC
                """,
            )
            total_votes_all = 0
            enriched: list[dict[str, Any]] = []
            for row in rows:
                cnt_row = db.fetchone(
                    conn,
                    "SELECT COUNT(*) AS cnt FROM community_votes WHERE proposal_id = %s",
                    (row["id"],),
                )
                votes = int(cnt_row["cnt"]) if cnt_row else 0
                total_votes_all += votes

                has_voted = False
                if voter_key:
                    existing_vote = db.fetchone(
                        conn,
                        "SELECT id FROM community_votes WHERE proposal_id = %s AND voter_key = %s",
                        (row["id"], voter_key),
                    )
                    has_voted = existing_vote is not None

                top_eq = None
                if row["cluster_id"]:
                    sc = db.fetchone(
                        conn,
                        "SELECT * FROM climate_equity_scores WHERE cluster_id = %s ORDER BY overall_score DESC LIMIT 1",
                        (row["cluster_id"],),
                    )
                    if sc:
                        top_eq = format_breakdown_dict(sc)

                enriched.append(
                    {
                        **row,
                        "is_official_decision": bool(row["is_official_decision"]),
                        "is_demonstration": bool(row["is_demonstration"]),
                        "vote_count": votes,
                        "user_has_voted": has_voted,
                        "cluster_equity": top_eq,
                    }
                )

            for item in enriched:
                item["vote_share_pct"] = round((item["vote_count"] / total_votes_all) * 100, 1) if total_votes_all else 0.0

        enriched.sort(key=lambda x: x["vote_count"], reverse=True)
        return {
            "proposals": enriched,
            "total_votes": total_votes_all,
            "voting_mode": "authenticated" if user else "prototype_session",
            "disclaimer": "Participatory community preference prototype — votes inform restoration prioritization and do not represent an official municipal budget decision.",
        }

    @app.post("/api/proposals", status_code=status.HTTP_201_CREATED)
    def create_proposal(
        payload: ProposalCreateRequest,
        admin: dict[str, Any] = Depends(require_admin),
    ) -> dict[str, Any]:
        with db.connect() as conn:
            cnt_row = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM restoration_proposals")
            next_num = (int(cnt_row["cnt"]) + 1) if cnt_row else 1
            code = f"PRP-2026-{next_num:03d}"
            pid = db.insert_returning_id(
                conn,
                """
                INSERT INTO restoration_proposals (
                    proposal_code, cluster_id, title, title_hi, intervention_type,
                    ward_name, locality_name, latitude, longitude,
                    problem_addressed, proposed_intervention_detail, expected_ecological_benefits,
                    estimated_cost_inr, cost_estimate_basis, status, is_official_decision, is_demonstration
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    code,
                    payload.cluster_id,
                    payload.title.strip(),
                    payload.title_hi.strip(),
                    payload.intervention_type,
                    payload.ward_name.strip(),
                    payload.locality_name.strip(),
                    round(payload.latitude, 6),
                    round(payload.longitude, 6),
                    payload.problem_addressed.strip(),
                    payload.proposed_intervention_detail.strip(),
                    payload.expected_ecological_benefits.strip(),
                    payload.estimated_cost_inr.strip(),
                    payload.cost_estimate_basis.strip(),
                    "Proposed",
                    False if db.use_postgres else 0,
                    False if db.use_postgres else 0,
                ),
            )
            created = db.fetchone(conn, "SELECT * FROM restoration_proposals WHERE id = %s", (pid,))
        return {"proposal": created}

    @app.post("/api/proposals/{proposal_id}/vote")
    def vote_for_proposal(
        proposal_id: int,
        payload: VoteRequest,
        request: Request,
        response: Response,
        user: dict[str, Any] | None = Depends(get_current_user),
    ) -> dict[str, Any]:
        enforce_rate_limit(request, "vote", max_requests=25, window_seconds=60)

        if user:
            voter_key = f"user:{user['id']}"
            voter_mode = "authenticated"
            user_id = int(user["id"])
        else:
            cookie_val = request.cookies.get(VOTER_COOKIE_NAME, "").strip()
            if not cookie_val or len(cookie_val) < 16:
                cookie_val = secrets.token_hex(16)
                response.set_cookie(
                    key=VOTER_COOKIE_NAME,
                    value=cookie_val,
                    httponly=True,
                    samesite="lax",
                    secure=settings.cookie_secure,
                    max_age=30 * 24 * 3600,
                )
            voter_key = f"proto:{cookie_val}"
            voter_mode = "prototype_session"
            user_id = None

        with db.connect() as conn:
            prop = db.fetchone(conn, "SELECT id, title FROM restoration_proposals WHERE id = %s", (proposal_id,))
            if not prop:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restoration proposal not found.")
            dup = db.fetchone(
                conn,
                "SELECT id FROM community_votes WHERE proposal_id = %s AND voter_key = %s",
                (proposal_id, voter_key),
            )
            if dup:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="You have already voted for this restoration proposal.",
                )
            db.execute(
                conn,
                """
                INSERT INTO community_votes (proposal_id, voter_key, user_id, voter_mode, rationale_note)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (proposal_id, voter_key, user_id, voter_mode, payload.rationale_note.strip()),
            )
            cnt_row = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM community_votes WHERE proposal_id = %s", (proposal_id,))
        return {
            "proposal_id": proposal_id,
            "vote_count": int(cnt_row["cnt"]) if cnt_row else 1,
            "voter_mode": voter_mode,
            "message": "Vote recorded in participatory community tally.",
        }

    # --- Dashboards & Admin Workflow ---
    @app.get("/api/dashboard/citizen")
    def citizen_dashboard(
        request: Request,
        user: dict[str, Any] | None = Depends(get_current_user),
    ) -> dict[str, Any]:
        voter_cookie = request.cookies.get(VOTER_COOKIE_NAME, "")
        voter_key = f"user:{user['id']}" if user else (f"proto:{voter_cookie}" if voter_cookie else "")

        with db.connect() as conn:
            my_reports: list[dict[str, Any]] = []
            if user:
                rows = db.fetchall(
                    conn,
                    """
                    SELECT r.*, c.name_en AS category_name_en, c.name_hi AS category_name_hi, c.color_hex,
                           l.ward_name, l.locality_name, l.latitude, l.longitude, l.location_source,
                           l.is_demonstration AS loc_is_demo, l.population_density_band
                    FROM citizen_reports r
                    JOIN complaint_categories c ON c.slug = r.category_slug
                    JOIN report_locations l ON l.id = r.location_id
                    WHERE r.user_id = %s
                    ORDER BY r.id DESC
                    """,
                    (user["id"],),
                )
                my_reports = [_serialize_report_row(conn, r) for r in rows]

            recent_rows = db.fetchall(
                conn,
                """
                SELECT r.*, c.name_en AS category_name_en, c.name_hi AS category_name_hi, c.color_hex,
                       l.ward_name, l.locality_name, l.latitude, l.longitude, l.location_source,
                       l.is_demonstration AS loc_is_demo, l.population_density_band
                FROM citizen_reports r
                JOIN complaint_categories c ON c.slug = r.category_slug
                JOIN report_locations l ON l.id = r.location_id
                ORDER BY r.id DESC LIMIT 6
                """,
            )
            nearby_issues = [_serialize_report_row(conn, r) for r in recent_rows]

            voting_history: list[dict[str, Any]] = []
            if voter_key:
                voting_history = db.fetchall(
                    conn,
                    """
                    SELECT v.id, v.created_at, v.voter_mode, v.rationale_note,
                           p.id AS proposal_id, p.proposal_code, p.title, p.intervention_type, p.ward_name, p.status
                    FROM community_votes v
                    JOIN restoration_proposals p ON p.id = v.proposal_id
                    WHERE v.voter_key = %s
                    ORDER BY v.id DESC
                    """,
                    (voter_key,),
                )

        return {
            "user": user,
            "my_reports": my_reports,
            "nearby_issues": nearby_issues,
            "voting_history": voting_history,
        }

    @app.get("/api/dashboard/admin")
    def admin_dashboard(admin: dict[str, Any] = Depends(require_admin)) -> dict[str, Any]:
        with db.connect() as conn:
            total_reports = int(db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM citizen_reports")["cnt"])
            resolved_reports = int(db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM citizen_reports WHERE status = 'Resolved'")["cnt"])
            open_reports = total_reports - resolved_reports
            total_clusters = int(db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM complaint_clusters")["cnt"])
            total_proposals = int(db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM restoration_proposals")["cnt"])
            total_votes = int(db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM community_votes")["cnt"])

            by_category = db.fetchall(
                conn,
                """
                SELECT c.slug, c.name_en, c.color_hex, COUNT(r.id) AS count
                FROM complaint_categories c
                LEFT JOIN citizen_reports r ON r.category_slug = c.slug
                GROUP BY c.slug, c.name_en, c.color_hex
                ORDER BY count DESC
                """,
            )
            by_priority = db.fetchall(
                conn,
                """
                SELECT priority_tier, COUNT(*) AS count
                FROM climate_equity_scores
                GROUP BY priority_tier
                """,
            )
            by_status = db.fetchall(
                conn,
                """
                SELECT status, COUNT(*) AS count
                FROM citizen_reports
                GROUP BY status
                """,
            )
            trend_rows = db.fetchall(
                conn,
                """
                SELECT SUBSTR(created_at, 1, 10) AS day, COUNT(*) AS count
                FROM citizen_reports
                GROUP BY SUBSTR(created_at, 1, 10)
                ORDER BY day ASC
                """,
            ) if not db.use_postgres else db.fetchall(
                conn,
                """
                SELECT TO_CHAR(created_at, 'YYYY-MM-DD') AS day, COUNT(*) AS count
                FROM citizen_reports
                GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD')
                ORDER BY day ASC
                """,
            )

        return {
            "summary": {
                "total_reports": total_reports,
                "open_reports": open_reports,
                "resolved_reports": resolved_reports,
                "total_clusters": total_clusters,
                "total_proposals": total_proposals,
                "total_votes": total_votes,
            },
            "charts": {
                "by_category": by_category,
                "by_priority": by_priority,
                "by_status": by_status,
                "trend": trend_rows,
            },
        }

    @app.patch("/api/admin/reports/{report_id}/status")
    def update_report_status(
        report_id: int,
        payload: StatusUpdateRequest,
        admin: dict[str, Any] = Depends(require_admin),
    ) -> dict[str, Any]:
        with db.connect() as conn:
            row = db.fetchone(conn, "SELECT id, status FROM citizen_reports WHERE id = %s", (report_id,))
            if not row:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
            prev = row["status"]
            if db.use_postgres:
                db.execute(
                    conn,
                    "UPDATE citizen_reports SET status = %s, updated_at = NOW() WHERE id = %s",
                    (payload.status, report_id),
                )
            else:
                db.execute(
                    conn,
                    "UPDATE citizen_reports SET status = %s, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = %s",
                    (payload.status, report_id),
                )
            db.execute(
                conn,
                """
                INSERT INTO status_history (report_id, previous_status, new_status, changed_by_user_id, changed_by_role, note)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    report_id,
                    prev,
                    payload.status,
                    admin["id"],
                    admin["role"],
                    payload.note.strip() or f"Status updated from '{prev}' to '{payload.status}' by planning officer.",
                ),
            )
            history = db.fetchall(
                conn,
                "SELECT id, previous_status, new_status, changed_by_role, note, changed_at FROM status_history WHERE report_id = %s ORDER BY id ASC",
                (report_id,),
            )
        return {"report_id": report_id, "status": payload.status, "status_history": history}

    @app.patch("/api/admin/proposals/{proposal_id}/status")
    def update_proposal_status(
        proposal_id: int,
        payload: ProposalStatusUpdateRequest,
        admin: dict[str, Any] = Depends(require_admin),
    ) -> dict[str, Any]:
        with db.connect() as conn:
            row = db.fetchone(conn, "SELECT id FROM restoration_proposals WHERE id = %s", (proposal_id,))
            if not row:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposal not found.")
            is_official = payload.status in ("Pilot Approved", "In Implementation")
            db.execute(
                conn,
                "UPDATE restoration_proposals SET status = %s, is_official_decision = %s WHERE id = %s",
                (payload.status, is_official if db.use_postgres else int(is_official), proposal_id),
            )
        return {"proposal_id": proposal_id, "status": payload.status, "is_official_decision": is_official}

    # --- Safe Evidence File Serving ---
    @app.get("/uploads/{filename}")
    def serve_upload(filename: str) -> FileResponse:
        safe_name = Path(filename).name
        if safe_name != filename:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename.")
        target = (settings.upload_dir / safe_name).resolve()
        if not str(target).startswith(str(settings.upload_dir.resolve())) or not target.is_file():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Uploaded file not found.")
        return FileResponse(target, headers={"X-Content-Type-Options": "nosniff"})

    # --- Frontend Static Files & SPA Entry ---
    frontend_dir = settings.frontend_dir
    if frontend_dir.exists():
        static_dir = frontend_dir / "static"
        if static_dir.exists():
            app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
        vendor_dir = frontend_dir / "vendor"
        if vendor_dir.exists():
            app.mount("/vendor", StaticFiles(directory=str(vendor_dir)), name="vendor")

    @app.get("/", response_class=HTMLResponse)
    def index() -> HTMLResponse:
        index_path = frontend_dir / "index.html"
        if not index_path.exists():
            return HTMLResponse("<h1>JanSetu AI Backend Running</h1><p>Frontend not yet provisioned.</p>")
        return HTMLResponse(index_path.read_text(encoding="utf-8"))

    return app


app = create_app()
