"""Dual-backend database layer supporting Supabase PostgreSQL and local SQLite fallback."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from .config import Settings

try:
    import psycopg
    from psycopg.rows import dict_row
except Exception:  # pragma: no cover - optional runtime fallback
    psycopg = None
    dict_row = None


SQLITE_SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin')),
    preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
    ward_name TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS complaint_categories (
    slug TEXT PRIMARY KEY,
    name_en TEXT NOT NULL,
    name_hi TEXT NOT NULL,
    description_en TEXT NOT NULL,
    description_hi TEXT NOT NULL,
    default_intervention_type TEXT NOT NULL,
    color_hex TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS report_locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ward_name TEXT NOT NULL,
    locality_name TEXT NOT NULL,
    latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    location_source TEXT NOT NULL CHECK (location_source IN ('gps_consented', 'manual_map', 'demonstration_seed')),
    is_demonstration INTEGER NOT NULL DEFAULT 0,
    vulnerability_estimate REAL NOT NULL DEFAULT 50 CHECK (vulnerability_estimate BETWEEN 0 AND 100),
    vulnerability_source_note TEXT NOT NULL,
    population_density_band TEXT NOT NULL DEFAULT 'Moderate'
);

CREATE TABLE IF NOT EXISTS complaint_clusters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cluster_code TEXT NOT NULL UNIQUE,
    cluster_name TEXT NOT NULL,
    area_name TEXT NOT NULL,
    category_slug TEXT NOT NULL REFERENCES complaint_categories(slug),
    centroid_lat REAL NOT NULL,
    centroid_lng REAL NOT NULL,
    report_count INTEGER NOT NULL DEFAULT 0 CHECK (report_count >= 0),
    cluster_severity_score REAL NOT NULL DEFAULT 0 CHECK (cluster_severity_score BETWEEN 0 AND 100),
    main_concern TEXT NOT NULL,
    explainability_summary TEXT NOT NULL,
    is_demonstration INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS citizen_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference_code TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    category_slug TEXT NOT NULL REFERENCES complaint_categories(slug),
    location_id INTEGER NOT NULL REFERENCES report_locations(id) ON DELETE RESTRICT,
    cluster_id INTEGER REFERENCES complaint_clusters(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
    input_mode TEXT NOT NULL DEFAULT 'text' CHECK (input_mode IN ('text', 'voice')),
    voice_transcript_raw TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Submitted' CHECK (
        status IN (
            'Submitted',
            'Under Review',
            'Clustered',
            'Prioritized',
            'Restoration Proposed',
            'In Progress',
            'Resolved'
        )
    ),
    support_count INTEGER NOT NULL DEFAULT 0 CHECK (support_count >= 0),
    is_demonstration INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS report_evidence (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL REFERENCES citizen_reports(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL CHECK (byte_size > 0),
    caption TEXT NOT NULL DEFAULT '',
    uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS ai_processing_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL UNIQUE REFERENCES citizen_reports(id) ON DELETE CASCADE,
    provider_mode TEXT NOT NULL CHECK (provider_mode IN ('live_ai', 'deterministic_demo')),
    model_name TEXT NOT NULL,
    detected_language TEXT NOT NULL CHECK (detected_language IN ('en', 'hi')),
    ai_summary_en TEXT NOT NULL,
    ai_summary_hi TEXT NOT NULL,
    predicted_category_slug TEXT NOT NULL REFERENCES complaint_categories(slug),
    extracted_keywords_json TEXT NOT NULL DEFAULT '[]',
    uncertainty_notes TEXT NOT NULL DEFAULT '',
    confidence_score REAL NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    classification_rationale TEXT NOT NULL,
    processed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS climate_equity_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER UNIQUE REFERENCES citizen_reports(id) ON DELETE CASCADE,
    cluster_id INTEGER REFERENCES complaint_clusters(id) ON DELETE CASCADE,
    vulnerability_v REAL NOT NULL CHECK (vulnerability_v BETWEEN 0 AND 100),
    cluster_severity_c REAL NOT NULL CHECK (cluster_severity_c BETWEEN 0 AND 100),
    urgency_u REAL NOT NULL CHECK (urgency_u BETWEEN 0 AND 100),
    eco_impact_e REAL NOT NULL CHECK (eco_impact_e BETWEEN 0 AND 100),
    overall_score REAL NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
    priority_tier TEXT NOT NULL CHECK (priority_tier IN ('Critical', 'High', 'Moderate', 'Low')),
    explanation_text TEXT NOT NULL,
    data_provenance_note TEXT NOT NULL,
    limitation_note TEXT NOT NULL,
    computed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS restoration_proposals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    proposal_code TEXT NOT NULL UNIQUE,
    cluster_id INTEGER REFERENCES complaint_clusters(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    title_hi TEXT NOT NULL DEFAULT '',
    intervention_type TEXT NOT NULL CHECK (
        intervention_type IN ('Rain Garden', 'Permeable Pathway', 'Urban Forestry', 'Bioswale & Sponge Strip')
    ),
    ward_name TEXT NOT NULL,
    locality_name TEXT NOT NULL,
    latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    problem_addressed TEXT NOT NULL,
    proposed_intervention_detail TEXT NOT NULL,
    expected_ecological_benefits TEXT NOT NULL,
    estimated_cost_inr TEXT NOT NULL DEFAULT '',
    cost_estimate_basis TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Proposed' CHECK (
        status IN ('Proposed', 'Community Review', 'Shortlisted for Planning', 'Pilot Approved', 'In Implementation')
    ),
    is_official_decision INTEGER NOT NULL DEFAULT 0,
    is_demonstration INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS community_votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    proposal_id INTEGER NOT NULL REFERENCES restoration_proposals(id) ON DELETE CASCADE,
    voter_key TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    voter_mode TEXT NOT NULL CHECK (voter_mode IN ('authenticated', 'prototype_session')),
    rationale_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    UNIQUE (proposal_id, voter_key)
);

CREATE TABLE IF NOT EXISTS status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL REFERENCES citizen_reports(id) ON DELETE CASCADE,
    previous_status TEXT NOT NULL DEFAULT '',
    new_status TEXT NOT NULL,
    changed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    changed_by_role TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_reports_category ON citizen_reports(category_slug);
CREATE INDEX IF NOT EXISTS idx_reports_status ON citizen_reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_cluster ON citizen_reports(cluster_id);
CREATE INDEX IF NOT EXISTS idx_equity_overall ON climate_equity_scores(overall_score DESC);
CREATE INDEX IF NOT EXISTS idx_votes_proposal ON community_votes(proposal_id);
CREATE INDEX IF NOT EXISTS idx_status_history_report ON status_history(report_id, changed_at);
"""


class Database:
    """Unified synchronous repository wrapper for Supabase PostgreSQL or local SQLite."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.database_url_configured = bool(settings.database_url)
        self.postgres_driver_available = psycopg is not None

        self.use_postgres = bool(
            self.database_url_configured and self.postgres_driver_available
        )

        self.backend_name = "supabase_postgresql" if self.use_postgres else "local_sqlite_demo"
        if not self.use_postgres:
            settings.db_path.parent.mkdir(parents=True, exist_ok=True)
        settings.upload_dir.mkdir(parents=True, exist_ok=True)

    @contextmanager
    def connect(self) -> Iterator[Any]:
        if self.use_postgres:
            assert psycopg is not None
            conn = psycopg.connect(self.settings.database_url, row_factory=dict_row)
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()
        else:
            conn = sqlite3.connect(str(self.settings.db_path), check_same_thread=False)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys = ON;")
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()

    def _adapt_sql(self, sql: str) -> str:
        return sql if self.use_postgres else sql.replace("%s", "?")

    def init_schema(self) -> None:
        if self.use_postgres:
            schema_file = Path(__file__).resolve().parent.parent / "supabase" / "schema.sql"
            ddl = schema_file.read_text(encoding="utf-8")
            with self.connect() as conn:
                with conn.cursor() as cur:
                    cur.execute(ddl)
        else:
            with self.connect() as conn:
                conn.executescript(SQLITE_SCHEMA)

    def fetchall(self, conn: Any, sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
        adapted = self._adapt_sql(sql)
        if self.use_postgres:
            with conn.cursor() as cur:
                cur.execute(adapted, params)
                return [dict(r) for r in cur.fetchall()]
        cur = conn.execute(adapted, params)
        return [dict(r) for r in cur.fetchall()]

    def fetchone(self, conn: Any, sql: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
        adapted = self._adapt_sql(sql)
        if self.use_postgres:
            with conn.cursor() as cur:
                cur.execute(adapted, params)
                row = cur.fetchone()
                return dict(row) if row is not None else None
        cur = conn.execute(adapted, params)
        row = cur.fetchone()
        return dict(row) if row is not None else None

    def execute(self, conn: Any, sql: str, params: tuple[Any, ...] = ()) -> int:
        adapted = self._adapt_sql(sql)
        if self.use_postgres:
            with conn.cursor() as cur:
                cur.execute(adapted, params)
                return cur.rowcount
        cur = conn.execute(adapted, params)
        return cur.rowcount

    def insert_returning_id(self, conn: Any, sql: str, params: tuple[Any, ...] = ()) -> int:
        """Execute an INSERT statement and return the generated primary key."""
        if self.use_postgres:
            stmt = sql if "RETURNING" in sql.upper() else f"{sql.rstrip(';')} RETURNING id"
            with conn.cursor() as cur:
                cur.execute(stmt, params)
                row = cur.fetchone()
                assert row is not None
                return int(row["id"])
        adapted = self._adapt_sql(sql)
        cur = conn.execute(adapted, params)
        assert cur.lastrowid is not None
        return int(cur.lastrowid)
