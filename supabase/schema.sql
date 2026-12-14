"""Supabase PostgreSQL schema for JanSetu AI.

Run this script in the Supabase SQL Editor (or via psql) to provision all tables,
foreign keys, check constraints, and indexes for production deployment.
"""

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin')),
    preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
    ward_name TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
    id BIGSERIAL PRIMARY KEY,
    ward_name TEXT NOT NULL,
    locality_name TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    location_source TEXT NOT NULL CHECK (location_source IN ('gps_consented', 'manual_map', 'demonstration_seed')),
    is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
    vulnerability_estimate DOUBLE PRECISION NOT NULL DEFAULT 50 CHECK (vulnerability_estimate BETWEEN 0 AND 100),
    vulnerability_source_note TEXT NOT NULL,
    population_density_band TEXT NOT NULL DEFAULT 'Moderate'
);

CREATE TABLE IF NOT EXISTS complaint_clusters (
    id BIGSERIAL PRIMARY KEY,
    cluster_code TEXT NOT NULL UNIQUE,
    cluster_name TEXT NOT NULL,
    area_name TEXT NOT NULL,
    category_slug TEXT NOT NULL REFERENCES complaint_categories(slug),
    centroid_lat DOUBLE PRECISION NOT NULL,
    centroid_lng DOUBLE PRECISION NOT NULL,
    report_count INTEGER NOT NULL DEFAULT 0 CHECK (report_count >= 0),
    cluster_severity_score DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (cluster_severity_score BETWEEN 0 AND 100),
    main_concern TEXT NOT NULL,
    explainability_summary TEXT NOT NULL,
    is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS citizen_reports (
    id BIGSERIAL PRIMARY KEY,
    reference_code TEXT NOT NULL UNIQUE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    category_slug TEXT NOT NULL REFERENCES complaint_categories(slug),
    location_id BIGINT NOT NULL REFERENCES report_locations(id) ON DELETE RESTRICT,
    cluster_id BIGINT REFERENCES complaint_clusters(id) ON DELETE SET NULL,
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
    is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS report_evidence (
    id BIGSERIAL PRIMARY KEY,
    report_id BIGINT NOT NULL REFERENCES citizen_reports(id) ON DELETE CASCADE,
    storage_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL CHECK (byte_size > 0),
    caption TEXT NOT NULL DEFAULT '',
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_processing_results (
    id BIGSERIAL PRIMARY KEY,
    report_id BIGINT NOT NULL UNIQUE REFERENCES citizen_reports(id) ON DELETE CASCADE,
    provider_mode TEXT NOT NULL CHECK (provider_mode IN ('live_ai', 'deterministic_demo')),
    model_name TEXT NOT NULL,
    detected_language TEXT NOT NULL CHECK (detected_language IN ('en', 'hi')),
    ai_summary_en TEXT NOT NULL,
    ai_summary_hi TEXT NOT NULL,
    predicted_category_slug TEXT NOT NULL REFERENCES complaint_categories(slug),
    extracted_keywords_json TEXT NOT NULL DEFAULT '[]',
    uncertainty_notes TEXT NOT NULL DEFAULT '',
    confidence_score DOUBLE PRECISION NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    classification_rationale TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS climate_equity_scores (
    id BIGSERIAL PRIMARY KEY,
    report_id BIGINT UNIQUE REFERENCES citizen_reports(id) ON DELETE CASCADE,
    cluster_id BIGINT REFERENCES complaint_clusters(id) ON DELETE CASCADE,
    vulnerability_v DOUBLE PRECISION NOT NULL CHECK (vulnerability_v BETWEEN 0 AND 100),
    cluster_severity_c DOUBLE PRECISION NOT NULL CHECK (cluster_severity_c BETWEEN 0 AND 100),
    urgency_u DOUBLE PRECISION NOT NULL CHECK (urgency_u BETWEEN 0 AND 100),
    eco_impact_e DOUBLE PRECISION NOT NULL CHECK (eco_impact_e BETWEEN 0 AND 100),
    overall_score DOUBLE PRECISION NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
    priority_tier TEXT NOT NULL CHECK (priority_tier IN ('Critical', 'High', 'Moderate', 'Low')),
    explanation_text TEXT NOT NULL,
    data_provenance_note TEXT NOT NULL,
    limitation_note TEXT NOT NULL,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restoration_proposals (
    id BIGSERIAL PRIMARY KEY,
    proposal_code TEXT NOT NULL UNIQUE,
    cluster_id BIGINT REFERENCES complaint_clusters(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    title_hi TEXT NOT NULL DEFAULT '',
    intervention_type TEXT NOT NULL CHECK (
        intervention_type IN ('Rain Garden', 'Permeable Pathway', 'Urban Forestry', 'Bioswale & Sponge Strip')
    ),
    ward_name TEXT NOT NULL,
    locality_name TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    problem_addressed TEXT NOT NULL,
    proposed_intervention_detail TEXT NOT NULL,
    expected_ecological_benefits TEXT NOT NULL,
    estimated_cost_inr TEXT NOT NULL DEFAULT '',
    cost_estimate_basis TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Proposed' CHECK (
        status IN ('Proposed', 'Community Review', 'Shortlisted for Planning', 'Pilot Approved', 'In Implementation')
    ),
    is_official_decision BOOLEAN NOT NULL DEFAULT FALSE,
    is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_votes (
    id BIGSERIAL PRIMARY KEY,
    proposal_id BIGINT NOT NULL REFERENCES restoration_proposals(id) ON DELETE CASCADE,
    voter_key TEXT NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    voter_mode TEXT NOT NULL CHECK (voter_mode IN ('authenticated', 'prototype_session')),
    rationale_note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (proposal_id, voter_key)
);

CREATE TABLE IF NOT EXISTS status_history (
    id BIGSERIAL PRIMARY KEY,
    report_id BIGINT NOT NULL REFERENCES citizen_reports(id) ON DELETE CASCADE,
    previous_status TEXT NOT NULL DEFAULT '',
    new_status TEXT NOT NULL,
    changed_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    changed_by_role TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_category ON citizen_reports(category_slug);
CREATE INDEX IF NOT EXISTS idx_reports_status ON citizen_reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_cluster ON citizen_reports(cluster_id);
CREATE INDEX IF NOT EXISTS idx_equity_overall ON climate_equity_scores(overall_score DESC);
CREATE INDEX IF NOT EXISTS idx_votes_proposal ON community_votes(proposal_id);
CREATE INDEX IF NOT EXISTS idx_status_history_report ON status_history(report_id, changed_at);
