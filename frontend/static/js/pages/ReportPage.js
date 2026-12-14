// Multilingual Citizen Reporting Studio — Phase 5

import { html, apiFetch } from "../api.js";
import { ClimateEquityBreakdownCard, StatusBadge } from "../components/BrandAndUI.js";
import { LocationPickerMap } from "../components/LeafletMap.js";

const { useState, useRef } = window.React;

const WARD_PRESETS = [
  { ward_name: "Ward 21E — Laxmi Nagar", locality_name: "Vikas Marg Service Lane", lat: 28.6304, lng: 77.2772, vuln: 79 },
  { ward_name: "Ward 225 — Seelampur", locality_name: "GT Road Transit Fringe", lat: 28.6692, lng: 77.2665, vuln: 86 },
  { ward_name: "Ward 190 — Okhla Phase II", locality_name: "Maa Anandmayee Marg Edge", lat: 28.5355, lng: 77.2732, vuln: 74 },
  { ward_name: "Ward 135 — Dwarka Sector 7", locality_name: "Ramphal Chowk School Corridor", lat: 28.5844, lng: 77.0715, vuln: 54 },
  { ward_name: "Ward 22 — Rohini Sector 11", locality_name: "Pocket B Concrete Plaza", lat: 28.7325, lng: 77.1142, vuln: 62 },
  { ward_name: "Ward 149 — Malviya Nagar", locality_name: "Hauz Rani Market Spine", lat: 28.5349, lng: 77.2138, vuln: 71 },
];

export function ReportPage({ categories = [], onReportCreated, onInspectReport, onNavigate }) {
  const [language, setLanguage] = useState("en");
  const [categorySlug, setCategorySlug] = useState("waterlogging");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [wardName, setWardName] = useState(WARD_PRESETS[0].ward_name);
  const [localityName, setLocalityName] = useState(WARD_PRESETS[0].locality_name);
  const [latitude, setLatitude] = useState(WARD_PRESETS[0].lat);
  const [longitude, setLongitude] = useState(WARD_PRESETS[0].lng);
  const [locationSource, setLocationSource] = useState("manual_map");
  const [locationConsent, setLocationConsent] = useState(false);
  const [locationConfirmed, setLocationConfirmed] = useState(true);
  const [wardVuln, setWardVuln] = useState(WARD_PRESETS[0].vuln);

  const [inputMode, setInputMode] = useState("text");
  const [voiceTranscriptRaw, setVoiceTranscriptRaw] = useState("");
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  const [previewData, setPreviewData] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedReport, setSubmittedReport] = useState(null);

  const recognitionRef = useRef(null);

  function handlePresetChange(e) {
    const preset = WARD_PRESETS.find((w) => w.ward_name === e.target.value);
    if (!preset) return;
    setWardName(preset.ward_name);
    setLocalityName(preset.locality_name);
    setLatitude(preset.lat);
    setLongitude(preset.lng);
    setWardVuln(preset.vuln);
    setLocationSource("manual_map");
    setLocationConsent(false);
  }

  function handleConsentGPS() {
    setError("");
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser. Please click the map to pin your location.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocationSource("gps_consented");
        setLocationConsent(true);
        setLocationConfirmed(true);
      },
      () => {
        setError("Location permission was declined or unavailable. You can click directly on the map instead.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleVoiceDictation() {
    setVoiceStatus("");
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceStatus("Live browser speech recognition is unavailable here. You can upload an audio clip below or type directly.");
      return;
    }
    if (voiceListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setVoiceListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = language === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => {
      setVoiceListening(true);
      setVoiceStatus(`Listening in ${language === "hi" ? "Hindi (hi-IN)" : "English (en-IN)"}... Speak clearly away from heavy traffic noise.`);
    };
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || "";
      if (spoken) {
        setInputMode("voice");
        setVoiceTranscriptRaw(spoken);
        setDescription((prev) => (prev ? `${prev} ${spoken}` : spoken));
        if (!title.trim()) setTitle(spoken.slice(0, 80));
        setVoiceStatus("Voice captured. Review and edit the transcript below for dialect or noise accuracy.");
      }
    };
    rec.onerror = () => {
      setVoiceStatus("Voice capture could not complete. Please type your concern or try again.");
      setVoiceListening(false);
    };
    rec.onend = () => setVoiceListening(false);
    recognitionRef.current = rec;
    rec.start();
  }

  async function handleAudioUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setVoiceStatus("Sending audio for Whisper transcription...");
    const fd = new FormData();
    fd.append("audio", file);
    fd.append("language_hint", language);
    try {
      const res = await apiFetch("/api/ai/transcribe", { method: "POST", body: fd });
      if (res.status === "ok" && res.transcript) {
        setInputMode("voice");
        setVoiceTranscriptRaw(res.transcript);
        setDescription((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
        setVoiceStatus(res.message);
      } else {
        setVoiceStatus(res.message || "Transcription unavailable; please enter text directly.");
      }
    } catch (err) {
      setVoiceStatus(err.message);
    }
  }

  function handlePhotoChange(e) {
    setError("");
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview("");
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Only PNG, JPEG, or WEBP photographs are allowed.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Photograph exceeds the 2 MB file size limit.");
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  async function handleRunPreview() {
    if (!title.trim() && !description.trim()) {
      setError("Enter a short title or description to preview AI triage.");
      return;
    }
    setError("");
    setPreviewLoading(true);
    try {
      const res = await apiFetch("/api/ai/analyze-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category_slug: categorySlug,
          preferred_language: language,
          has_photo: Boolean(photoFile),
          ward_vulnerability: wardVuln,
        }),
      });
      setPreviewData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!locationConfirmed) {
      setError("Please confirm the pinned report location before submitting.");
      return;
    }
    if (title.trim().length < 4 || description.trim().length < 10) {
      setError("Please provide a clear title (at least 4 characters) and description (at least 10 characters).");
      return;
    }

    setSubmitting(true);
    setUploadProgress(15);

    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("description", description.trim());
    fd.append("category_slug", categorySlug);
    fd.append("language", language);
    fd.append("ward_name", wardName.trim());
    fd.append("locality_name", localityName.trim());
    fd.append("latitude", String(latitude));
    fd.append("longitude", String(longitude));
    fd.append("location_source", locationSource);
    fd.append("location_consent", String(locationConsent));
    fd.append("input_mode", inputMode);
    fd.append("voice_transcript_raw", voiceTranscriptRaw);
    if (photoFile) {
      fd.append("photo", photoFile);
    }

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/reports", true);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.min(92, Math.round((ev.loaded / ev.total) * 90)));
      }
    };
    xhr.onload = () => {
      setSubmitting(false);
      setUploadProgress(100);
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          setSubmittedReport(body.report);
          if (onReportCreated) onReportCreated(body.report);
        } else {
          setError(body.detail || "Submission failed on the server.");
        }
      } catch {
        setError("Unexpected server response.");
      }
    };
    xhr.onerror = () => {
      setSubmitting(false);
      setError("Network error while submitting report.");
    };
    xhr.send(fd);
  }

  if (submittedReport) {
    return html`
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border-2 border-forest-900 rounded-md p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Submission Confirmed by Backend</p>
              <h1 className="text-2xl font-bold text-forest-950 mt-1">Environmental Report Logged</h1>
            </div>
            <${StatusBadge} status=${submittedReport.status} />
          </div>

          <div className="bg-forest-50 border border-forest-100 rounded p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-stone-600 block">Unique Reference Code</span>
              <span className="text-xl font-mono font-bold text-forest-950">${submittedReport.reference_code}</span>
            </div>
            <div>
              <span className="text-xs text-stone-600 block">Climate Equity Score</span>
              <span className="text-xl font-bold text-forest-900 tabular-nums">
                ${submittedReport.climate_equity?.overall_score}/100 (${submittedReport.climate_equity?.priority_tier})
              </span>
            </div>
          </div>

          <p className="text-sm text-stone-700">
            <strong>${submittedReport.title}</strong> has been added to cluster <strong>${submittedReport.cluster?.cluster_name}</strong>.
          </p>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick=${() => onInspectReport(submittedReport.id)} className="px-4 py-2 bg-forest-900 text-white text-sm font-semibold rounded hover:bg-forest-800">
              View Full Report & Explainability
            </button>
            <button type="button" onClick=${() => onNavigate("map")} className="px-4 py-2 bg-white border border-forest-900 text-forest-900 text-sm font-semibold rounded hover:bg-ivory-100">
              See on Community Map
            </button>
            <button
              type="button"
              onClick=${() => {
                setSubmittedReport(null);
                setTitle("");
                setDescription("");
                setPhotoFile(null);
                setPhotoPreview("");
                setPreviewData(null);
                setUploadProgress(0);
              }}
              className="px-4 py-2 text-sm font-semibold text-stone-600 hover:text-stone-900"
            >
              Submit Another Report
            </button>
          </div>
        </div>
      </div>
    `;
  }

  return html`
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Citizen Reporting Module</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-1">
          ${language === "hi" ? "अपने क्षेत्र की पर्यावरणीय समस्या दर्ज करें" : "Report a Local Environmental Issue"}
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          Submit in Hindi or English with voice input, supporting photography, and a consented geographic location.
        </p>
      </div>

      ${error && html`<div role="alert" className="mb-5 p-3.5 bg-red-50 border border-red-300 text-red-900 text-sm rounded">${error}</div>`}

      <form onSubmit=${handleSubmit} className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5 bg-white border border-ivory-300 rounded-md p-5 sm:p-6">
          <!-- Language Preference -->
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-2">
              1. Submission Language / भाषा चुनें
            </label>
            <div className="inline-flex rounded border border-ivory-300 overflow-hidden">
              <button
                type="button"
                onClick=${() => setLanguage("en")}
                className=${`px-4 py-2 text-xs font-semibold ${language === "en" ? "bg-forest-900 text-white" : "bg-ivory-50 text-stone-700"}`}
              >
                English
              </button>
              <button
                type="button"
                onClick=${() => setLanguage("hi")}
                className=${`px-4 py-2 text-xs font-semibold ${language === "hi" ? "bg-forest-900 text-white" : "bg-ivory-50 text-stone-700"}`}
              >
                हिन्दी (Hindi)
              </button>
            </div>
          </div>

          <!-- Category -->
          <div>
            <label htmlFor="report-category" className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
              2. Environmental Issue Category
            </label>
            <select
              id="report-category"
              value=${categorySlug}
              onChange=${(e) => setCategorySlug(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-ivory-300 rounded bg-ivory-50"
            >
              ${categories.map((c) => html`<option key=${c.slug} value=${c.slug}>${c.name_en} — ${c.name_hi}</option>`)}
            </select>
          </div>

          <!-- Voice Input + Title + Description -->
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="report-title" className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                3. Issue Details & Multilingual Voice Input
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick=${handleVoiceDictation}
                  className=${`px-3 py-1.5 text-xs font-semibold rounded border ${voiceListening ? "bg-red-700 text-white border-red-700" : "bg-forest-50 text-forest-900 border-forest-700 hover:bg-forest-100"}`}
                >
                  ${voiceListening ? "● Stop Voice Capture" : `🎙 Speak (${language === "hi" ? "हिन्दी" : "English"})`}
                </button>
                <label className="px-3 py-1.5 text-xs font-semibold rounded border border-ivory-300 bg-ivory-50 hover:bg-ivory-200 cursor-pointer">
                  Upload Audio (Whisper)
                  <input type="file" accept="audio/*" onChange=${handleAudioUpload} className="hidden" />
                </label>
              </div>
            </div>

            ${voiceStatus && html`<p className="text-xs bg-ivory-100 border border-ivory-300 text-stone-700 p-2.5 rounded">${voiceStatus}</p>`}

            <input
              id="report-title"
              type="text"
              required
              value=${title}
              onInput=${(e) => setTitle(e.target.value)}
              placeholder=${language === "hi" ? "संक्षिप्त शीर्षक (उदा. मुख्य गली में जलभराव)" : "Concise issue title (e.g., Monsoon waterlogging outside Metro Gate 2)"}
              className="w-full px-3 py-2.5 text-sm border border-ivory-300 rounded bg-ivory-50"
            />

            <textarea
              id="report-desc"
              rows="4"
              required
              value=${description}
              onInput=${(e) => setDescription(e.target.value)}
              placeholder=${language === "hi" ? "समस्या का विवरण लिखें या बोलकर दर्ज करें (प्रभावित लोग, जलभराव या गर्मी की स्थिति)..." : "Describe the problem, who is affected (commuters, school children, elderly), and how often it occurs..."}
              className="w-full px-3 py-2.5 text-sm border border-ivory-300 rounded bg-ivory-50"
            />
          </div>

          <!-- Photo Evidence -->
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
              4. Photographic Evidence (Optional, PNG/JPG/WEBP, max 2 MB)
            </label>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange=${handlePhotoChange} className="block w-full text-xs text-stone-700 file:mr-3 file:py-2 file:px-3 file:rounded file:border file:border-ivory-300 file:bg-ivory-50 file:font-semibold" />
            ${photoPreview &&
            html`
              <div className="mt-3 border border-ivory-300 rounded overflow-hidden max-w-xs">
                <img src=${photoPreview} alt="Selected upload preview" className="w-full h-36 object-cover" />
              </div>
            `}
          </div>

          <!-- Geolocation & Consent -->
          <div className="space-y-3 pt-2 border-t border-ivory-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">5. Location Selection & Consent</span>
              <button
                type="button"
                onClick=${handleConsentGPS}
                className="px-3 py-1.5 text-xs font-semibold bg-river-100 text-river-700 border border-teal-300 rounded hover:bg-teal-100"
              >
                Use My Current Location (With Consent)
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">Select Ward / Reference Area</label>
                <select value=${wardName} onChange=${handlePresetChange} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50">
                  ${WARD_PRESETS.map((w) => html`<option key=${w.ward_name} value=${w.ward_name}>${w.ward_name}</option>`)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">Street / Locality Name</label>
                <input type="text" required value=${localityName} onInput=${(e) => setLocalityName(e.target.value)} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
              </div>
            </div>

            <${LocationPickerMap}
              latitude=${latitude}
              longitude=${longitude}
              onPick=${(lat, lng, src) => {
                setLatitude(lat);
                setLongitude(lng);
                setLocationSource(src);
                setLocationConfirmed(true);
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-ivory-50 border border-ivory-200 rounded p-2.5">
              <span>Pinned: <strong className="font-mono">${latitude}, ${longitude}</strong> (${locationSource === "gps_consented" ? "GPS with consent" : "Manual map pin"})</span>
              <label className="inline-flex items-center gap-1.5 font-semibold text-forest-900 cursor-pointer">
                <input type="checkbox" checked=${locationConfirmed} onChange=${(e) => setLocationConfirmed(e.target.checked)} className="accent-forest-900" />
                I confirm this location
              </label>
            </div>
          </div>

          ${submitting &&
          html`
            <div className="w-full bg-ivory-200 h-2 rounded overflow-hidden">
              <div className="bg-forest-700 h-full transition-all" style=${{ width: `${uploadProgress}%` }} />
            </div>
          `}

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="button" onClick=${handleRunPreview} disabled=${previewLoading} className="px-4 py-2.5 border border-forest-900 text-forest-900 text-sm font-semibold rounded hover:bg-ivory-100">
              ${previewLoading ? "Analyzing..." : "Preview AI & Equity Score"}
            </button>
            <button type="submit" disabled=${submitting} className="px-5 py-2.5 bg-forest-900 hover:bg-forest-800 text-white text-sm font-semibold rounded disabled:opacity-60">
              ${submitting ? "Submitting Report..." : "Submit Environmental Report"}
            </button>
          </div>
        </div>

        <!-- Live AI & Equity Triage Sidebar -->
        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-ivory-300 rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-forest-950">AI Triage & Climate Equity Preview</h2>
              ${previewData &&
              html`
                <span className=${`text-[11px] font-semibold px-2 py-0.5 rounded border ${previewData.ai_processing.provider_mode === "live_ai" ? "bg-emerald-50 text-emerald-900 border-emerald-200" : "bg-amber-50 text-amber-900 border-amber-200"}`}>
                  ${previewData.ai_processing.provider_mode === "live_ai" ? "Live AI" : "Simulated Rule-Based Preview"}
                </span>
              `}
            </div>
            ${!previewData
              ? html`<p className="text-xs text-stone-600 leading-relaxed">Click <strong>Preview AI & Equity Score</strong> to inspect how JanSetu AI classifies your bilingual text, flags uncertainty, and evaluates Climate Equity before submission.</p>`
              : html`
                  <div className="space-y-3 text-xs">
                    <p className="text-stone-800 bg-ivory-50 p-2.5 rounded border border-ivory-200">${previewData.ai_processing.ai_summary_en}</p>
                    <p className="text-stone-700 bg-ivory-50 p-2.5 rounded border border-ivory-200">${previewData.ai_processing.ai_summary_hi}</p>
                    <p><strong>Rationale:</strong> ${previewData.ai_processing.classification_rationale}</p>
                    <p><strong>Uncertainty Notes:</strong> ${previewData.ai_processing.uncertainty_notes}</p>
                  </div>
                `}
          </div>

          ${previewData?.climate_equity_preview &&
          html`<${ClimateEquityBreakdownCard} equity=${previewData.climate_equity_preview} compact=${true} />`}
        </aside>
      </form>
    </div>
  `;
}
