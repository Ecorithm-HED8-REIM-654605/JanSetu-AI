"""Explainable Climate Equity Engine implementing Score = 0.35V + 0.30C + 0.20U + 0.15E."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

CATEGORY_URGENCY_BASE: dict[str, float] = {
    "waterlogging": 78.0,
    "poor_drainage": 74.0,
    "urban_heat_exposure": 68.0,
    "loss_of_green_spaces": 56.0,
    "lack_of_trees": 54.0,
    "other_environmental_concerns": 48.0,
}

CATEGORY_ECO_IMPACT_BASE: dict[str, float] = {
    "waterlogging": 84.0,       # High rainwater retention + flood mitigation potential
    "poor_drainage": 80.0,      # Bioswale & permeable runoff diversion
    "loss_of_green_spaces": 82.0,  # Biodiversity + infiltration gain
    "lack_of_trees": 79.0,      # Canopy cooling + biodiversity
    "urban_heat_exposure": 76.0,  # Heat-island reduction
    "other_environmental_concerns": 60.0,
}

URGENCY_BOOST_TERMS = (
    "flood", "school", "hospital", "knee", "overflow", "sewer", "blocked", "heatwave",
    "elderly", "children", "danger", "monsoon", "stagnant", "dengue",
    "बाढ़", "स्कूल", "अस्पताल", "बच्चे", "सीवर", "गंदा", "लू", "खतरा", "जाम",
)


@dataclass
class ClimateEquityBreakdown:
    vulnerability_v: float
    cluster_severity_c: float
    urgency_u: float
    eco_impact_e: float
    overall_score: float
    priority_tier: str
    weighted_contributions: dict[str, float]
    explanation_text: str
    data_provenance_note: str
    limitation_note: str


def _clamp(val: float) -> float:
    return round(max(0.0, min(100.0, val)), 1)


def classify_priority(score: float) -> str:
    if score >= 75.0:
        return "Critical"
    if score >= 60.0:
        return "High"
    if score >= 40.0:
        return "Moderate"
    return "Low"


def compute_climate_equity_score(
    *,
    category_slug: str,
    vulnerability_estimate: float,
    vulnerability_source_note: str,
    cluster_report_count: int,
    support_count: int,
    title: str,
    description: str,
    is_demonstration: bool,
) -> ClimateEquityBreakdown:
    """Calculate normalized 0-100 components and exact weighted Climate Equity Score."""
    # V — Vulnerability Score (35%): Socio-economic vulnerability, density & green deficit baseline
    v = _clamp(vulnerability_estimate)

    # C — Cluster Severity (30%): Complaint frequency + community consensus/upvotes
    count_component = min(72.0, 34.0 + max(1, cluster_report_count) * 11.5)
    consensus_component = min(28.0, support_count * 2.5)
    c = _clamp(count_component + consensus_component)

    # U — Urgency Factor (20%): Hazard category baseline + acute flood/heat/safety indicators
    combined = f"{title} {description}".lower()
    urgency_hits = sum(1 for term in URGENCY_BOOST_TERMS if term in combined)
    u_base = CATEGORY_URGENCY_BASE.get(category_slug, 50.0)
    u = _clamp(u_base + min(18.0, urgency_hits * 4.5))

    # E — Eco-Impact Potential (15%): Rainwater retention, biodiversity gain & heat mitigation fit
    e_base = CATEGORY_ECO_IMPACT_BASE.get(category_slug, 60.0)
    e_bonus = 6.0 if cluster_report_count >= 3 else 0.0
    e = _clamp(e_base + e_bonus)

    # Exact formula: 0.35V + 0.30C + 0.20U + 0.15E
    overall = round(0.35 * v + 0.30 * c + 0.20 * u + 0.15 * e, 1)
    tier = classify_priority(overall)

    contributions = {
        "V": round(0.35 * v, 1),
        "C": round(0.30 * c, 1),
        "U": round(0.20 * u, 1),
        "E": round(0.15 * e, 1),
    }

    drivers: list[str] = []
    if c >= 65.0:
        drivers.append(f"repeated local complaints ({cluster_report_count} reports in cluster, C={c}/100)")
    else:
        drivers.append(f"localized complaint frequency ({cluster_report_count} report(s), C={c}/100)")

    if u >= 70.0:
        drivers.append(f"elevated hazard urgency (U={u}/100)")
    else:
        drivers.append(f"moderate urgency signals (U={u}/100)")

    if v >= 65.0:
        drivers.append(f"limited green infrastructure and higher estimated ward vulnerability (V={v}/100)")
    else:
        drivers.append(f"estimated ward vulnerability baseline (V={v}/100)")

    drivers.append(f"strong nature-based mitigation fit (E={e}/100)")

    explanation = (
        f"{tier} priority ({overall}/100) because this location has "
        + ", ".join(drivers[:-1])
        + f", and {drivers[-1]}."
    )

    provenance = (
        f"Vulnerability (V): {vulnerability_source_note} "
        f"Cluster Severity (C), Urgency (U), and Eco-Impact (E): derived from submitted report signals "
        f"({'seeded demonstration data' if is_demonstration else 'citizen submission + deterministic scoring rules'})."
    )
    limitation = (
        "Conceptual Decision-Support Score: Uses ward-level estimated vulnerability baselines and rule-based "
        "urgency heuristics. It should guide field inspection rather than replace formal hydrological or census audits."
    )

    return ClimateEquityBreakdown(
        vulnerability_v=v,
        cluster_severity_c=c,
        urgency_u=u,
        eco_impact_e=e,
        overall_score=overall,
        priority_tier=tier,
        weighted_contributions=contributions,
        explanation_text=explanation,
        data_provenance_note=provenance,
        limitation_note=limitation,
    )


def format_breakdown_dict(row: dict[str, Any]) -> dict[str, Any]:
    """Attach computed weighted contribution terms to a stored score row."""
    v = float(row["vulnerability_v"])
    c = float(row["cluster_severity_c"])
    u = float(row["urgency_u"])
    e = float(row["eco_impact_e"])
    return {
        "vulnerability_v": v,
        "cluster_severity_c": c,
        "urgency_u": u,
        "eco_impact_e": e,
        "overall_score": float(row["overall_score"]),
        "priority_tier": row["priority_tier"],
        "weights": {"V": 0.35, "C": 0.30, "U": 0.20, "E": 0.15},
        "weighted_contributions": {
            "V": round(0.35 * v, 1),
            "C": round(0.30 * c, 1),
            "U": round(0.20 * u, 1),
            "E": round(0.15 * e, 1),
        },
        "explanation_text": row["explanation_text"],
        "data_provenance_note": row["data_provenance_note"],
        "limitation_note": row["limitation_note"],
    }
