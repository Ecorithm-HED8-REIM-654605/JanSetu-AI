"""Multilingual AI processing, Whisper transcription, and geospatial complaint clustering."""

from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass
from typing import Any

import httpx

from .config import Settings

CATEGORY_PROFILES: dict[str, dict[str, Any]] = {
    "waterlogging": {
        "name_en": "Waterlogging",
        "name_hi": "जलभराव",
        "intervention": "Rain Garden",
        "keywords": [
            "waterlogging", "waterlog", "flood", "flooding", "stagnant", "puddle",
            "monsoon", "submerged", "knee-deep", "rainwater", "overflow",
            "जलभराव", "पानी भर", "बाढ़", "तालाब", "बारिश", "पानी जमा", "कीचड़",
        ],
    },
    "poor_drainage": {
        "name_en": "Poor drainage",
        "name_hi": "खराब जल निकासी / नाला जाम",
        "intervention": "Bioswale & Sponge Strip",
        "keywords": [
            "drain", "drainage", "culvert", "sewer", "clogged", "blocked", "gutter",
            "nala", "nallah", "stormwater", "choked", "runoff",
            "नाला", "नाली", "जल निकासी", "सीवर", "जाम", "बंद नाली", "गंदा पानी",
        ],
    },
    "loss_of_green_spaces": {
        "name_en": "Loss of green spaces",
        "name_hi": "हरित क्षेत्र की कमी",
        "intervention": "Permeable Pathway",
        "keywords": [
            "park", "green space", "concrete", "paved", "encroachment", "open plot",
            "lawn", "playground", "impervious", "cemented", "wetland",
            "पार्क", "हरित", "हरियाली", "कंक्रीट", "मैदान", "पक्का", "खुली जगह",
        ],
    },
    "lack_of_trees": {
        "name_en": "Lack of trees",
        "name_hi": "पेड़ों की कमी",
        "intervention": "Urban Forestry",
        "keywords": [
            "tree", "trees", "canopy", "shade", "felled", "sapling", "branch",
            "plantation", "deforestation", "stump", "bare road",
            "पेड़", "वृक्ष", "छांव", "छाया", "कटाई", "पौधे", "हरियाली",
        ],
    },
    "urban_heat_exposure": {
        "name_en": "Urban heat exposure",
        "name_hi": "शहरी गर्मी / हीट आइलैंड",
        "intervention": "Urban Forestry",
        "keywords": [
            "heat", "hot", "heatwave", "asphalt", "sunlight", "thermal", "glare",
            "scorching", "temperature", "unshaded", "bus stop",
            "गर्मी", "लू", "धूप", "तपन", "तापमान", "गर्म",
        ],
    },
    "other_environmental_concerns": {
        "name_en": "Other environmental concerns",
        "name_hi": "अन्य पर्यावरणीय समस्याएँ",
        "intervention": "Permeable Pathway",
        "keywords": [
            "dust", "pollution", "waste", "dumping", "garbage", "smog", "soil",
            "धूल", "प्रदूषण", "कचरा", "धुआं", "मिट्टी",
        ],
    },
}


@dataclass
class AIAnalysisOutput:
    provider_mode: str  # 'live_ai' | 'deterministic_demo'
    model_name: str
    detected_language: str  # 'en' | 'hi'
    ai_summary_en: str
    ai_summary_hi: str
    predicted_category_slug: str
    extracted_keywords: list[str]
    uncertainty_notes: str
    confidence_score: float
    classification_rationale: str


def detect_language(text: str, preferred_language: str = "en") -> str:
    """Detect whether input is primarily Hindi (Devanagari) or English."""
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    hinglish_markers = ("pani", "nala", "ped", "garmi", "sadak", "barish", "jalbharav")
    lower = text.lower()
    if any(tok in lower for tok in hinglish_markers):
        return "hi"
    return "hi" if preferred_language == "hi" and not text.strip() else "en"


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance between two WGS84 coordinates in kilometers."""
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def _tokenize(text: str) -> set[str]:
    cleaned = re.sub(r"[^\w\u0900-\u097F\s]", " ", text.lower())
    return {t for t in cleaned.split() if len(t) >= 2}


def _deterministic_analyze(
    title: str,
    description: str,
    selected_category: str,
    preferred_language: str,
    has_photo: bool,
) -> AIAnalysisOutput:
    combined = f"{title} {description}".strip()
    lower = combined.lower()
    detected_lang = detect_language(combined, preferred_language)

    scores: dict[str, int] = {}
    matched_terms: dict[str, list[str]] = {}
    for slug, profile in CATEGORY_PROFILES.items():
        hits = [kw for kw in profile["keywords"] if kw in lower]
        scores[slug] = len(hits)
        matched_terms[slug] = hits

    best_slug = max(scores, key=lambda k: scores[k])
    best_hits = scores[best_slug]
    if best_hits == 0:
        predicted_slug = selected_category if selected_category in CATEGORY_PROFILES else "other_environmental_concerns"
        confidence = 0.52
    else:
        predicted_slug = best_slug
        confidence = min(0.94, 0.58 + 0.09 * best_hits)

    keywords = list(dict.fromkeys(matched_terms.get(predicted_slug, []) + matched_terms.get(selected_category, [])))[:6]
    cat_meta = CATEGORY_PROFILES[predicted_slug]

    short_title = title.strip()[:90] if title.strip() else "Environmental concern"
    desc_excerpt = description.strip()[:140]
    if len(description.strip()) > 140:
        desc_excerpt += "..."

    ai_summary_en = (
        f"AI Triage Summary ({cat_meta['name_en']}): Citizen report highlights '{short_title}' — "
        f"{desc_excerpt or 'brief report provided'}. Recommended exploratory action: {cat_meta['intervention']}."
    )
    ai_summary_hi = (
        f"AI सारांश ({cat_meta['name_hi']}): नागरिक रिपोर्ट '{short_title}' से संबंधित है। "
        f"सुझावित हरित समाधान: {cat_meta['intervention']}।"
    )

    uncertainty_parts: list[str] = []
    if len(description.strip()) < 30:
        uncertainty_parts.append("Short citizen description (<30 chars); field verification recommended.")
    if not has_photo:
        uncertainty_parts.append("No photographic evidence attached yet.")
    if best_hits > 0 and selected_category in CATEGORY_PROFILES and predicted_slug != selected_category:
        sel_name = CATEGORY_PROFILES[selected_category]["name_en"]
        uncertainty_parts.append(
            f"Text signals align with '{cat_meta['name_en']}', whereas submitter selected '{sel_name}'."
        )
    if best_hits == 0:
        uncertainty_parts.append("No explicit bilingual environmental keywords matched; retained submitter's selected category.")

    if keywords:
        rationale = (
            f"Deterministic bilingual analyzer matched {len(keywords)} domain keyword(s) "
            f"({', '.join(keywords[:4])}) pointing to {cat_meta['name_en']}."
        )
    else:
        rationale = (
            f"No strong lexical keyword override detected; retained user-selected category "
            f"'{CATEGORY_PROFILES.get(selected_category, cat_meta)['name_en']}'."
        )

    return AIAnalysisOutput(
        provider_mode="deterministic_demo",
        model_name="jansetu-bilingual-rules-v1",
        detected_language=detected_lang,
        ai_summary_en=ai_summary_en,
        ai_summary_hi=ai_summary_hi,
        predicted_category_slug=predicted_slug,
        extracted_keywords=keywords,
        uncertainty_notes=" ".join(uncertainty_parts) if uncertainty_parts else "Low ambiguity; clear issue description.",
        confidence_score=round(confidence, 2),
        classification_rationale=rationale,
    )


def analyze_report(
    settings: Settings,
    title: str,
    description: str,
    selected_category: str,
    preferred_language: str = "en",
    has_photo: bool = False,
) -> AIAnalysisOutput:
    """Analyze a multilingual citizen report using Gemini if configured, else deterministic demo mode."""
    baseline = _deterministic_analyze(title, description, selected_category, preferred_language, has_photo)
    if not settings.gemini_api_key:
        return baseline

    prompt = (
        "You are an urban climate-equity triage assistant for JanSetu AI. "
        "Analyze the citizen report (Hindi or English) and return STRICT JSON only with keys: "
        "detected_language ('en' or 'hi'), predicted_category_slug (one of: "
        "waterlogging, poor_drainage, loss_of_green_spaces, lack_of_trees, urban_heat_exposure, other_environmental_concerns), "
        "ai_summary_en (concise 1-2 sentence English summary without fabricating measurements), "
        "ai_summary_hi (concise 1-2 sentence Hindi Devanagari summary), "
        "extracted_keywords (array of up to 5 short keywords), "
        "uncertainty_notes (what remains unclear or needs field check), "
        "confidence_score (float 0.0-1.0), "
        "classification_rationale (1 sentence explaining why this category was chosen).\n\n"
        f"Selected category: {selected_category}\n"
        f"Has photo evidence: {has_photo}\n"
        f"Title: {title}\n"
        f"Description: {description}"
    )

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
        f"?key={settings.gemini_api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
    }

    try:
        resp = httpx.post(url, json=payload, timeout=settings.gemini_timeout_seconds)
        resp.raise_for_status()
        data = resp.json()
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw_text)
        slug = parsed.get("predicted_category_slug", baseline.predicted_category_slug)
        if slug not in CATEGORY_PROFILES:
            slug = baseline.predicted_category_slug
        lang = parsed.get("detected_language", baseline.detected_language)
        if lang not in ("en", "hi"):
            lang = baseline.detected_language
        conf = float(parsed.get("confidence_score", baseline.confidence_score))
        conf = max(0.0, min(1.0, conf))
        return AIAnalysisOutput(
            provider_mode="live_ai",
            model_name=settings.gemini_model,
            detected_language=lang,
            ai_summary_en=str(parsed.get("ai_summary_en") or baseline.ai_summary_en),
            ai_summary_hi=str(parsed.get("ai_summary_hi") or baseline.ai_summary_hi),
            predicted_category_slug=slug,
            extracted_keywords=[str(k) for k in parsed.get("extracted_keywords", baseline.extracted_keywords)][:6],
            uncertainty_notes=str(parsed.get("uncertainty_notes") or baseline.uncertainty_notes),
            confidence_score=round(conf, 2),
            classification_rationale=str(parsed.get("classification_rationale") or baseline.classification_rationale),
        )
    except Exception:
        return baseline


def transcribe_audio(
    settings: Settings,
    audio_bytes: bytes,
    filename: str,
    language_hint: str = "hi",
) -> dict[str, Any]:
    """Transcribe citizen voice audio via OpenAI Whisper when configured; otherwise return honest fallback."""
    if not settings.openai_api_key:
        return {
            "status": "unavailable",
            "provider_mode": "none_configured",
            "transcript": "",
            "message": (
                "Whisper API key is not configured on the server. "
                "Use browser speech dictation (if supported) or type your Hindi/English description directly."
            ),
        }

    prompt_hint = (
        "Urban civic environmental report in Hindi, Hinglish, or English. "
        "Common terms: जलभराव, नाला जाम, पेड़, गर्मी, waterlogging, drainage, rain garden, heatwave."
    )
    try:
        files = {"file": (filename or "voice-note.webm", audio_bytes, "application/octet-stream")}
        data = {
            "model": settings.whisper_model,
            "language": "hi" if language_hint == "hi" else "en",
            "prompt": prompt_hint,
        }
        headers = {"Authorization": f"Bearer {settings.openai_api_key}"}
        resp = httpx.post(
            "https://api.openai.com/v1/audio/transcriptions",
            headers=headers,
            data=data,
            files=files,
            timeout=20,
        )
        resp.raise_for_status()
        body = resp.json()
        return {
            "status": "ok",
            "provider_mode": "live_whisper",
            "transcript": str(body.get("text", "")).strip(),
            "message": "Audio transcribed via OpenAI Whisper. Please verify text for dialect/background noise accuracy.",
        }
    except Exception as exc:
        return {
            "status": "error",
            "provider_mode": "live_whisper_error",
            "transcript": "",
            "message": f"Whisper transcription failed ({type(exc).__name__}). Please enter your report as text.",
        }


def match_or_create_cluster(
    existing_clusters: list[dict[str, Any]],
    report_lat: float,
    report_lng: float,
    category_slug: str,
    ward_name: str,
    locality_name: str,
    title: str,
    description: str,
) -> dict[str, Any]:
    """Find best matching spatial + semantic cluster within 1.8 km or prepare a new cluster."""
    report_tokens = _tokenize(f"{title} {description}")
    best_cluster: dict[str, Any] | None = None
    best_score = -1.0
    best_dist = 999.0

    for cl in existing_clusters:
        if cl["category_slug"] != category_slug:
            continue
        dist_km = haversine_km(report_lat, report_lng, float(cl["centroid_lat"]), float(cl["centroid_lng"]))
        if dist_km > 1.8:
            continue
        cluster_tokens = _tokenize(f"{cl['cluster_name']} {cl['main_concern']} {cl['area_name']}")
        union = report_tokens | cluster_tokens
        jaccard = (len(report_tokens & cluster_tokens) / len(union)) if union else 0.0
        proximity_score = max(0.0, 1.0 - (dist_km / 1.8))
        combined = 0.72 * proximity_score + 0.28 * jaccard
        if combined > best_score:
            best_score = combined
            best_cluster = cl
            best_dist = dist_km

    if best_cluster is not None:
        old_n = int(best_cluster["report_count"])
        new_n = old_n + 1
        new_lat = (float(best_cluster["centroid_lat"]) * old_n + report_lat) / new_n
        new_lng = (float(best_cluster["centroid_lng"]) * old_n + report_lng) / new_n
        severity = min(96.0, 42.0 + new_n * 11.5)
        dist_m = int(round(best_dist * 1000))
        cat_name = CATEGORY_PROFILES.get(category_slug, {}).get("name_en", category_slug)
        return {
            "action": "attach",
            "cluster_id": int(best_cluster["id"]),
            "centroid_lat": round(new_lat, 6),
            "centroid_lng": round(new_lng, 6),
            "report_count": new_n,
            "cluster_severity_score": round(severity, 1),
            "explainability_summary": (
                f"Grouped {new_n} reports within {dist_m}m of the {best_cluster['area_name']} centroid "
                f"sharing the '{cat_name}' environmental category."
            ),
        }

    cat_name = CATEGORY_PROFILES.get(category_slug, {}).get("name_en", category_slug)
    area_label = locality_name or ward_name or "Reported Locality"
    return {
        "action": "create",
        "cluster_name": f"{area_label} — {cat_name} Cluster",
        "area_name": f"{area_label}, {ward_name}" if ward_name and ward_name not in area_label else area_label,
        "category_slug": category_slug,
        "centroid_lat": round(report_lat, 6),
        "centroid_lng": round(report_lng, 6),
        "report_count": 1,
        "cluster_severity_score": 48.0,
        "main_concern": title.strip()[:140] or f"Localized {cat_name.lower()} concern",
        "explainability_summary": (
            f"Initial single-report hotspot created in {area_label} for '{cat_name}'. "
            "Nearby reports within 1.8 km with matching concern will automatically join this cluster."
        ),
    }
