"""Idempotent demonstration seed data for JanSetu AI (Delhi ward context)."""

from __future__ import annotations

import json
from typing import Any

from .ai_service import CATEGORY_PROFILES, analyze_report
from .config import Settings
from .db import Database
from .equity_engine import compute_climate_equity_score
from .security import hash_password

CATEGORIES_SEED = [
    {
        "slug": "waterlogging",
        "name_en": "Waterlogging",
        "name_hi": "जलभराव",
        "description_en": "Monsoon stagnation, flooded lanes, impervious concrete runoff",
        "description_hi": "बारिश के पानी का जमाव, गलियों में जलभराव",
        "default_intervention_type": "Rain Garden",
        "color_hex": "#156570",
    },
    {
        "slug": "poor_drainage",
        "name_en": "Poor drainage",
        "name_hi": "खराब जल निकासी",
        "description_en": "Blocked stormwater drains, choked culverts, sewer overflow",
        "description_hi": "जाम नालियां और बंद जल निकासी मार्ग",
        "default_intervention_type": "Bioswale & Sponge Strip",
        "color_hex": "#0F4C81",
    },
    {
        "slug": "loss_of_green_spaces",
        "name_en": "Loss of green spaces",
        "name_hi": "हरित क्षेत्र की कमी",
        "description_en": "Concretized open plots, vanishing community parks and permeable soil",
        "description_hi": "पार्क और खुले मैदानों का कंक्रीटीकरण",
        "default_intervention_type": "Permeable Pathway",
        "color_hex": "#1E6B4B",
    },
    {
        "slug": "lack_of_trees",
        "name_en": "Lack of trees",
        "name_hi": "पेड़ों की कमी",
        "description_en": "Felled roadside trees, unshaded commuter corridors, empty tree pits",
        "description_hi": "सड़क किनारे छायादार पेड़ों का अभाव",
        "default_intervention_type": "Urban Forestry",
        "color_hex": "#2D7A47",
    },
    {
        "slug": "urban_heat_exposure",
        "name_en": "Urban heat exposure",
        "name_hi": "शहरी गर्मी",
        "description_en": "Severe heat-island pockets, unshaded transit stops, asphalt glare",
        "description_hi": "अत्यधिक लू, बिना छांव वाले बस स्टॉप और तपती सड़कें",
        "default_intervention_type": "Urban Forestry",
        "color_hex": "#B45309",
    },
    {
        "slug": "other_environmental_concerns",
        "name_en": "Other environmental concerns",
        "name_hi": "अन्य पर्यावरणीय समस्याएँ",
        "description_en": "Dust hotspots, degraded roadside soil, ecological edge neglect",
        "description_hi": "धूल, कचरा और अन्य स्थानीय पर्यावरणीय समस्याएँ",
        "default_intervention_type": "Permeable Pathway",
        "color_hex": "#52525B",
    },
]

DEMO_WARDS = [
    {
        "ward_name": "Ward 21E — Laxmi Nagar",
        "locality_name": "Vikas Marg Service Lane",
        "latitude": 28.6304,
        "longitude": 77.2772,
        "vulnerability_estimate": 79.0,
        "vulnerability_source_note": "Estimated high population density & low per-capita park cover (demonstration baseline)",
        "population_density_band": "Very High",
    },
    {
        "ward_name": "Ward 225 — Seelampur",
        "locality_name": "GT Road Transit Fringe",
        "latitude": 28.6692,
        "longitude": 77.2665,
        "vulnerability_estimate": 86.0,
        "vulnerability_source_note": "Estimated socio-economic vulnerability & limited stormwater green buffer (demonstration baseline)",
        "population_density_band": "Very High",
    },
    {
        "ward_name": "Ward 190 — Okhla Phase II",
        "locality_name": "Maa Anandmayee Marg Edge",
        "latitude": 28.5355,
        "longitude": 77.2732,
        "vulnerability_estimate": 74.0,
        "vulnerability_source_note": "Estimated industrial-residential heat & impervious surface exposure (demonstration baseline)",
        "population_density_band": "High",
    },
    {
        "ward_name": "Ward 135 — Dwarka Sector 7",
        "locality_name": "Ramphal Chowk School Corridor",
        "latitude": 28.5844,
        "longitude": 77.0715,
        "vulnerability_estimate": 54.0,
        "vulnerability_source_note": "Estimated moderate vulnerability; high pedestrian school traffic (demonstration baseline)",
        "population_density_band": "Moderate-High",
    },
    {
        "ward_name": "Ward 22 — Rohini Sector 11",
        "locality_name": "Pocket B Concrete Plaza",
        "latitude": 28.7325,
        "longitude": 77.1142,
        "vulnerability_estimate": 62.0,
        "vulnerability_source_note": "Estimated concrete paving & low shade canopy index (demonstration baseline)",
        "population_density_band": "High",
    },
    {
        "ward_name": "Ward 149 — Malviya Nagar",
        "locality_name": "Hauz Rani Market Spine",
        "latitude": 28.5349,
        "longitude": 77.2138,
        "vulnerability_estimate": 71.0,
        "vulnerability_source_note": "Estimated high daytime heat exposure & dense informal transit frontage (demonstration baseline)",
        "population_density_band": "High",
    },
]

DEMO_REPORTS = [
    {
        "reference_code": "JST-2026-0001",
        "ward_idx": 0,
        "lat_offset": 0.0005,
        "lng_offset": -0.0004,
        "category_slug": "waterlogging",
        "language": "en",
        "input_mode": "text",
        "title": "Knee-deep monsoon waterlogging outside Vikas Marg metro exit",
        "description": "Every short spell of rain leaves stagnant floodwater across the service lane and pedestrian crossing, blocking access for elderly commuters and school vans.",
        "status": "Restoration Proposed",
        "support_count": 9,
    },
    {
        "reference_code": "JST-2026-0002",
        "ward_idx": 0,
        "lat_offset": -0.0007,
        "lng_offset": 0.0006,
        "category_slug": "waterlogging",
        "language": "hi",
        "input_mode": "voice",
        "voice_transcript_raw": "लक्ष्मी नगर मुख्य गली में बारिश के बाद पानी जमा हो जाता है और निकलने का कोई रास्ता नहीं है।",
        "title": "लक्ष्मी नगर सर्विस रोड पर बारिश में भारी जलभराव",
        "description": "लक्ष्मी नगर मुख्य गली में बारिश के बाद पानी जमा हो जाता है और निकलने का कोई रास्ता नहीं है। पूरी सड़क पक्की कंक्रीट की है।",
        "status": "Prioritized",
        "support_count": 7,
    },
    {
        "reference_code": "JST-2026-0003",
        "ward_idx": 0,
        "lat_offset": 0.0011,
        "lng_offset": 0.0008,
        "category_slug": "waterlogging",
        "language": "en",
        "input_mode": "text",
        "title": "Impervious concrete median trapping rainwater near bus shelter",
        "description": "Concretized shoulders around the market lane prevent rainwater absorption, creating prolonged stagnation and mosquito breeding risk.",
        "status": "Clustered",
        "support_count": 6,
    },
    {
        "reference_code": "JST-2026-0004",
        "ward_idx": 1,
        "lat_offset": 0.0004,
        "lng_offset": 0.0003,
        "category_slug": "poor_drainage",
        "language": "hi",
        "input_mode": "voice",
        "voice_transcript_raw": "सीलमपुर बस स्टैंड के पास नाला जाम है और गंदा पानी सड़क पर बहता है।",
        "title": "सीलमपुर जीटी रोड किनारे नाला जाम और जल निकासी संकट",
        "description": "सीलमपुर बस स्टैंड के पास नाला जाम है और गंदा पानी सड़क पर बहता है। मानसून में बाढ़ जैसा खतरा बन जाता है।",
        "status": "Restoration Proposed",
        "support_count": 11,
    },
    {
        "reference_code": "JST-2026-0005",
        "ward_idx": 1,
        "lat_offset": -0.0006,
        "lng_offset": -0.0005,
        "category_slug": "poor_drainage",
        "language": "en",
        "input_mode": "text",
        "title": "Blocked stormwater culvert flooding low-income lane",
        "description": "Silt and plastic debris choke the main stormwater drain weekly, pushing runoff into ground-floor homes during monsoon showers.",
        "status": "Prioritized",
        "support_count": 8,
    },
    {
        "reference_code": "JST-2026-0006",
        "ward_idx": 5,
        "lat_offset": 0.0003,
        "lng_offset": 0.0002,
        "category_slug": "urban_heat_exposure",
        "language": "en",
        "input_mode": "text",
        "title": "Unshaded asphalt bus stop at Hauz Rani causes severe heat stress",
        "description": "Zero tree canopy along a 400m stretch of dark asphalt exposes daily wage commuters, elderly residents, and students to extreme afternoon glare.",
        "status": "Restoration Proposed",
        "support_count": 7,
    },
    {
        "reference_code": "JST-2026-0007",
        "ward_idx": 5,
        "lat_offset": -0.0005,
        "lng_offset": 0.0004,
        "category_slug": "urban_heat_exposure",
        "language": "hi",
        "input_mode": "text",
        "title": "हौज रानी बाजार के पास धूप और भीषण गर्मी से राहत के लिए कोई छांव नहीं",
        "description": "पैदल चलने वालों और रिक्शा चालकों के लिए सड़क पर एक भी छायादार पेड़ नहीं बचा है। दोपहर में तापमान असहनीय हो जाता है।",
        "status": "Clustered",
        "support_count": 5,
    },
    {
        "reference_code": "JST-2026-0008",
        "ward_idx": 4,
        "lat_offset": 0.0002,
        "lng_offset": -0.0003,
        "category_slug": "loss_of_green_spaces",
        "language": "en",
        "input_mode": "text",
        "title": "Interlocking concrete tiles replaced neighborhood soil strip",
        "description": "The shared walkway near Pocket B was fully paved with impervious concrete blocks, eliminating soil permeability and neighborhood greenery.",
        "status": "Restoration Proposed",
        "support_count": 6,
    },
    {
        "reference_code": "JST-2026-0009",
        "ward_idx": 3,
        "lat_offset": -0.0002,
        "lng_offset": 0.0002,
        "category_slug": "lack_of_trees",
        "language": "en",
        "input_mode": "text",
        "title": "Empty concrete tree pits along Dwarka school walking path",
        "description": "Over 18 tree pits along the school corridor were concreted over or left bare, leaving children walking in direct heat.",
        "status": "Under Review",
        "support_count": 4,
    },
    {
        "reference_code": "JST-2026-0010",
        "ward_idx": 2,
        "lat_offset": 0.0004,
        "lng_offset": -0.0002,
        "category_slug": "other_environmental_concerns",
        "language": "hi",
        "input_mode": "text",
        "title": "ओखला औद्योगिक किनारे पर धूल और बिना हरित पट्टी की खुली जमीन",
        "description": "खुली जमीन पर धूल उड़ती है और आसपास कोई हरित बफर या पौधे नहीं हैं जिससे हवा की गुणवत्ता खराब रहती है।",
        "status": "Submitted",
        "support_count": 3,
    },
]


def ensure_seeded(db: Database, settings: Settings) -> None:
    """Populate categories, demo accounts, and clearly labelled demonstration records if empty."""
    with db.connect() as conn:
        existing_cats = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM complaint_categories")
        if not existing_cats or int(existing_cats["cnt"]) == 0:
            for cat in CATEGORIES_SEED:
                db.execute(
                    conn,
                    """
                    INSERT INTO complaint_categories (
                        slug, name_en, name_hi, description_en, description_hi,
                        default_intervention_type, color_hex
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        cat["slug"], cat["name_en"], cat["name_hi"],
                        cat["description_en"], cat["description_hi"],
                        cat["default_intervention_type"], cat["color_hex"],
                    ),
                )

        existing_users = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM users")
        citizen_user_id: int | None = None
        admin_user_id: int | None = None
        if not existing_users or int(existing_users["cnt"]) == 0:
            citizen_user_id = db.insert_returning_id(
                conn,
                """
                INSERT INTO users (full_name, email, password_hash, role, preferred_language, ward_name)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                ("Asha Verma (Demo Citizen)", "citizen@jansetu.demo", hash_password("CitizenDemo2026!"), "citizen", "hi", "Ward 21E — Laxmi Nagar"),
            )
            admin_user_id = db.insert_returning_id(
                conn,
                """
                INSERT INTO users (full_name, email, password_hash, role, preferred_language, ward_name)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                ("Dr. Vikram Rao (Demo Urban Planner)", "planner@jansetu.demo", hash_password("PlannerDemo2026!"), "admin", "en", "Municipal Planning Cell"),
            )

        existing_reports = db.fetchone(conn, "SELECT COUNT(*) AS cnt FROM citizen_reports")
        if existing_reports and int(existing_reports["cnt"]) > 0:
            return

        # Group demo reports into coherent clusters by (ward_idx, category_slug)
        cluster_groups: dict[tuple[int, str], list[dict[str, Any]]] = {}
        for rep in DEMO_REPORTS:
            cluster_groups.setdefault((rep["ward_idx"], rep["category_slug"]), []).append(rep)

        cluster_id_map: dict[tuple[int, str], int] = {}
        cluster_counter = 1

        for (ward_idx, cat_slug), reps in cluster_groups.items():
            ward = DEMO_WARDS[ward_idx]
            avg_lat = round(sum(ward["latitude"] + r["lat_offset"] for r in reps) / len(reps), 6)
            avg_lng = round(sum(ward["longitude"] + r["lng_offset"] for r in reps) / len(reps), 6)
            cat_name = CATEGORY_PROFILES[cat_slug]["name_en"]
            count = len(reps)
            severity = round(min(96.0, 42.0 + count * 11.5), 1)
            cluster_code = f"CLU-2026-{cluster_counter:03d}"
            cluster_counter += 1

            cid = db.insert_returning_id(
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
                    f"{ward['locality_name']} — {cat_name}",
                    f"{ward['locality_name']}, {ward['ward_name']}",
                    cat_slug,
                    avg_lat,
                    avg_lng,
                    count,
                    severity,
                    reps[0]["title"],
                    (
                        f"Seeded Demonstration Cluster: Grouped {count} report(s) around "
                        f"{ward['locality_name']} sharing '{cat_name}' concern within <400m."
                    ),
                    True if db.use_postgres else 1,
                ),
            )
            cluster_id_map[(ward_idx, cat_slug)] = cid

        # Insert each demo report + location + AI output + Climate Equity score + status history
        for rep in DEMO_REPORTS:
            ward = DEMO_WARDS[rep["ward_idx"]]
            lat = round(ward["latitude"] + rep["lat_offset"], 6)
            lng = round(ward["longitude"] + rep["lng_offset"], 6)
            cid = cluster_id_map[(rep["ward_idx"], rep["category_slug"])]
            cluster_n = len(cluster_groups[(rep["ward_idx"], rep["category_slug"])])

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
                    ward["ward_name"],
                    ward["locality_name"],
                    lat,
                    lng,
                    "demonstration_seed",
                    True if db.use_postgres else 1,
                    ward["vulnerability_estimate"],
                    ward["vulnerability_source_note"],
                    ward["population_density_band"],
                ),
            )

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
                    rep["reference_code"],
                    citizen_user_id,
                    rep["category_slug"],
                    loc_id,
                    cid,
                    rep["title"],
                    rep["description"],
                    rep["language"],
                    rep["input_mode"],
                    rep.get("voice_transcript_raw", ""),
                    rep["status"],
                    rep["support_count"],
                    True if db.use_postgres else 1,
                ),
            )

            ai_out = analyze_report(
                settings,
                rep["title"],
                rep["description"],
                rep["category_slug"],
                rep["language"],
                has_photo=False,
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
                category_slug=rep["category_slug"],
                vulnerability_estimate=ward["vulnerability_estimate"],
                vulnerability_source_note=ward["vulnerability_source_note"],
                cluster_report_count=cluster_n,
                support_count=rep["support_count"],
                title=rep["title"],
                description=rep["description"],
                is_demonstration=True,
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
                    cid,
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
                (rep_id, "", "Submitted", citizen_user_id, "citizen", "Demonstration report logged."),
            )
            if rep["status"] != "Submitted":
                db.execute(
                    conn,
                    """
                    INSERT INTO status_history (
                        report_id, previous_status, new_status, changed_by_user_id, changed_by_role, note
                    ) VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (
                        rep_id,
                        "Submitted",
                        rep["status"],
                        admin_user_id,
                        "admin",
                        f"Seeded demonstration workflow stage: {rep['status']}.",
                    ),
                )

        # Seed 4 Nature-Restoration Proposals linked to top clusters
        proposals_seed = [
            {
                "proposal_code": "PRP-2026-001",
                "cluster_key": (0, "waterlogging"),
                "title": "Laxmi Nagar Service-Lane Sponge Rain Gardens",
                "title_hi": "लक्ष्मी नगर सर्विस रोड स्पंज रेन गार्डन",
                "intervention_type": "Rain Garden",
                "ward_idx": 0,
                "problem_addressed": "Recurring monsoon waterlogging across impervious concrete lanes near Vikas Marg metro exit.",
                "proposed_intervention_detail": (
                    "Convert three concrete roadside verge pockets (approx. 180 sq m total) into sunken vegetated "
                    "rain gardens with native sedges, gravel recharge pits, and curb cuts to capture surface runoff."
                ),
                "expected_ecological_benefits": (
                    "Conceptual estimate: supports localized stormwater absorption, reduces pooling duration on "
                    "pedestrian paths, and adds native pollinator habitat."
                ),
                "estimated_cost_inr": "₹3.5L – ₹5.0L (conceptual range)",
                "cost_estimate_basis": "Conceptual micro-greening range for curb-cut bio-retention beds; pending PWD/MCD site survey.",
                "status": "Community Review",
                "votes": 14,
            },
            {
                "proposal_code": "PRP-2026-002",
                "cluster_key": (1, "poor_drainage"),
                "title": "Seelampur GT Road Bio-Retention Swale & Culvert Buffer",
                "title_hi": "सीलमपुर जीटी रोड बायो-स्वेल और जल निकासी बफर",
                "intervention_type": "Bioswale & Sponge Strip",
                "ward_idx": 1,
                "problem_addressed": "Choked roadside drains causing overflow into adjacent low-income residential lanes.",
                "proposed_intervention_detail": (
                    "Install sediment-trapping vegetated bioswale strips alongside desilted culvert inlets to slow "
                    "peak stormwater surges and filter solid litter before drain entry."
                ),
                "expected_ecological_benefits": (
                    "Conceptual estimate: improves stormwater pre-filtration, eases peak culvert blockage, and "
                    "creates a shaded green edge in a high-vulnerability ward."
                ),
                "estimated_cost_inr": "₹4.2L – ₹6.0L (conceptual range)",
                "cost_estimate_basis": "Conceptual estimate for 120m roadside bioswale & silt-trap grating; subject to engineering inspection.",
                "status": "Shortlisted for Planning",
                "votes": 19,
            },
            {
                "proposal_code": "PRP-2026-003",
                "cluster_key": (5, "urban_heat_exposure"),
                "title": "Hauz Rani Cool-Corridor Urban Forestry & Shade Spine",
                "title_hi": "हौज रानी कूल-कॉरिडोर शहरी वनीकरण",
                "intervention_type": "Urban Forestry",
                "ward_idx": 5,
                "problem_addressed": "Unshaded asphalt bus stop and market frontage creating severe daytime heat exposure.",
                "proposed_intervention_detail": (
                    "Establish multi-tier native shade trees (Neem, Amaltas, Pilkhan) in enlarged permeable tree pits "
                    "along 400m of pedestrian corridor with community watering stewardship."
                ),
                "expected_ecological_benefits": (
                    "Conceptual estimate: increases pedestrian shade cover, helps mitigate localized urban heat-island "
                    "effects, and improves urban bird & pollinator biodiversity."
                ),
                "estimated_cost_inr": "₹2.8L – ₹4.0L (conceptual range)",
                "cost_estimate_basis": "Conceptual estimate for 35 native saplings, tree guards, and pit de-paving; pending horticulture clearance.",
                "status": "Proposed",
                "votes": 11,
            },
            {
                "proposal_code": "PRP-2026-004",
                "cluster_key": (4, "loss_of_green_spaces"),
                "title": "Rohini Pocket B Permeable Pedestrian Pathway & Micro-Meadow",
                "title_hi": "रोहिणी पॉकेट बी पारगम्य पैदल पथ और सूक्ष्म हरित पट्टी",
                "intervention_type": "Permeable Pathway",
                "ward_idx": 4,
                "problem_addressed": "Full concrete tiling of neighborhood walkway preventing rainwater percolation.",
                "proposed_intervention_detail": (
                    "Replace broken impervious interlocking tiles with porous permeable pavers bordered by native "
                    "groundcover strips to restore soil infiltration."
                ),
                "expected_ecological_benefits": (
                    "Conceptual estimate: improves groundwater recharge percolation, reduces surface runoff, and cools "
                    "adjacent pedestrian surfaces."
                ),
                "estimated_cost_inr": "₹3.0L – ₹4.5L (conceptual range)",
                "cost_estimate_basis": "Conceptual estimate for permeable paver retrofit across 240 sq m walkway; pending RWA/ward review.",
                "status": "Proposed",
                "votes": 8,
            },
        ]

        for p in proposals_seed:
            ward = DEMO_WARDS[p["ward_idx"]]
            cid = cluster_id_map.get(p["cluster_key"])
            pid = db.insert_returning_id(
                conn,
                """
                INSERT INTO restoration_proposals (
                    proposal_code, cluster_id, title, title_hi, intervention_type,
                    ward_name, locality_name, latitude, longitude,
                    problem_addressed, proposed_intervention_detail, expected_ecological_benefits,
                    estimated_cost_inr, cost_estimate_basis, status,
                    is_official_decision, is_demonstration
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    p["proposal_code"],
                    cid,
                    p["title"],
                    p["title_hi"],
                    p["intervention_type"],
                    ward["ward_name"],
                    ward["locality_name"],
                    ward["latitude"],
                    ward["longitude"],
                    p["problem_addressed"],
                    p["proposed_intervention_detail"],
                    p["expected_ecological_benefits"],
                    p["estimated_cost_inr"],
                    p["cost_estimate_basis"],
                    p["status"],
                    False if db.use_postgres else 0,
                    True if db.use_postgres else 1,
                ),
            )
            for idx in range(p["votes"]):
                db.execute(
                    conn,
                    """
                    INSERT INTO community_votes (
                        proposal_id, voter_key, user_id, voter_mode, rationale_note
                    ) VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        pid,
                        f"demo_seed_voter_{pid}_{idx + 1}",
                        None,
                        "prototype_session",
                        "Seeded demonstration vote",
                    ),
                )
