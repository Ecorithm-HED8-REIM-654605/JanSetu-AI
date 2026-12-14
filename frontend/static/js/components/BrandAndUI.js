// Shared Civic UI Components: Logo, Badges, Climate Equity Card, Report Inspector Modal

import { html, apiFetch, WORKFLOW_STATUSES } from "../api.js";

const { useState } = window.React;

export function BrandLogo() {
  return html`
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect width="36" height="36" rx="8" fill="#133A2A" />
      <path d="M7 24C11 16 25 16 29 24" stroke="#A7F3D0" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M9 27H27" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
      <path d="M18 8C14.8 11.4 14.8 15.8 18 18.8C21.2 15.8 21.2 11.4 18 8Z" fill="#34D399" />
      <circle cx="18" cy="13.8" r="1.4" fill="#133A2A" />
    </svg>
  `;
}

export function PriorityBadge({ tier }) {
  const styles = {
    Critical: "bg-red-50 text-red-900 border-red-300",
    High: "bg-amber-50 text-amber-900 border-amber-300",
    Moderate: "bg-river-100 text-river-700 border-teal-300",
    Low: "bg-stone-100 text-stone-700 border-stone-300",
  };
  const cls = styles[tier] || styles.Moderate;
  return html`
    <span className=${`inline-flex items-center px-2 py-0.5 text-xs font-semibold border rounded ${cls}`}>
      ${tier} Priority
    </span>
  `;
}

export function StatusBadge({ status }) {
  const styles = {
    Submitted: "bg-stone-100 text-stone-800 border-stone-300",
    "Under Review": "bg-sky-50 text-sky-900 border-sky-200",
    Clustered: "bg-river-100 text-river-700 border-teal-200",
    Prioritized: "bg-amber-50 text-amber-900 border-amber-200",
    "Restoration Proposed": "bg-forest-50 text-forest-800 border-forest-100",
    "In Progress": "bg-emerald-50 text-emerald-900 border-emerald-300",
    Resolved: "bg-forest-900 text-white border-forest-900",
  };
  return html`
    <span className=${`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded ${styles[status] || styles.Submitted}`}>
      ${status}
    </span>
  `;
}

export function DemoBadge({ isDemo }) {
  if (!isDemo) {
    return html`<span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-forest-50 text-forest-800 border border-forest-100 rounded">Live Citizen Entry</span>`;
  }
  return html`<span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium bg-ivory-200 text-stone-700 border border-ivory-300 rounded">Seeded Demo Data</span>`;
}

export function ClimateEquityBreakdownCard({ equity, compact = false }) {
  if (!equity) return null;
  const rows = [
    { key: "V", label: "Vulnerability (35%)", val: equity.vulnerability_v, weight: equity.weighted_contributions?.V, color: "bg-amber-700" },
    { key: "C", label: "Cluster Severity (30%)", val: equity.cluster_severity_c, weight: equity.weighted_contributions?.C, color: "bg-red-800" },
    { key: "U", label: "Urgency Factor (20%)", val: equity.urgency_u, weight: equity.weighted_contributions?.U, color: "bg-river-700" },
    { key: "E", label: "Eco-Impact Potential (15%)", val: equity.eco_impact_e, weight: equity.weighted_contributions?.E, color: "bg-forest-700" },
  ];
  return html`
    <div className="bg-white border border-ivory-300 rounded-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-ivory-200">
        <div>
          <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">Climate Equity Score (0.35V + 0.30C + 0.20U + 0.15E)</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-forest-900 tabular-nums">${equity.overall_score}</span>
            <span className="text-xs text-stone-500">/ 100</span>
          </div>
        </div>
        <${PriorityBadge} tier=${equity.priority_tier} />
      </div>

      <div className="space-y-2.5 mt-3">
        ${rows.map(
          (r) => html`
            <div key=${r.key}>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-stone-700">${r.label}</span>
                <span className="tabular-nums text-stone-700 font-semibold">${r.val}/100 <span className="text-stone-400 font-normal">(+${r.weight})</span></span>
              </div>
              <div className="w-full h-2 bg-ivory-200 rounded-sm overflow-hidden">
                <div className=${`h-full ${r.color}`} style=${{ width: `${Math.min(100, r.val)}%` }} />
              </div>
            </div>
          `
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-stone-700 bg-ivory-50 border border-ivory-200 rounded p-2.5">
        ${equity.explanation_text}
      </p>

      ${!compact &&
      html`
        <div className="mt-3 space-y-1.5 text-[11px] text-stone-600">
          <p><strong>Data Provenance:</strong> ${equity.data_provenance_note}</p>
          <p><strong>Methodology Limitation:</strong> ${equity.limitation_note}</p>
        </div>
      `}
    </div>
  `;
}

export function ReportInspectorModal({ report, onClose, onSupportUpdated, onNavigate }) {
  const [supporting, setSupporting] = useState(false);
  const [supportCount, setSupportCount] = useState(report?.support_count || 0);

  if (!report) return null;

  async function handleSupport() {
    setSupporting(true);
    try {
      const res = await apiFetch(`/api/reports/${report.id}/support`, { method: "POST" });
      setSupportCount(res.support_count);
      if (onSupportUpdated) onSupportUpdated();
    } catch (e) {
      // handled silently or via toast
    } finally {
      setSupporting(false);
    }
  }

  const ai = report.ai_processing;
  const activeStepIdx = WORKFLOW_STATUSES.indexOf(report.status);

  return html`
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="inspector-title">
      <div className="bg-ivory-50 border border-ivory-300 rounded-lg max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-white border-b border-ivory-300 px-5 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-xs font-mono font-semibold text-forest-900 bg-forest-50 px-2 py-0.5 rounded border border-forest-100">${report.reference_code}</span>
              <${StatusBadge} status=${report.status} />
              <${DemoBadge} isDemo=${report.is_demonstration} />
            </div>
            <h2 id="inspector-title" className="text-lg font-bold text-forest-950">${report.title}</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              ${report.location.locality_name}, ${report.location.ward_name} · ${report.category_name_en} (${report.category_name_hi})
            </p>
          </div>
          <button
            type="button"
            onClick=${onClose}
            className="px-2.5 py-1 text-sm font-semibold text-stone-600 hover:text-stone-900 border border-ivory-300 rounded bg-white"
            aria-label="Close report details"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-5">
          <!-- Status Progress Bar -->
          <div className="bg-white border border-ivory-300 rounded-md p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-3">Civic Resolution Pipeline</p>
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-1.5">
              ${WORKFLOW_STATUSES.map((st, idx) => {
                const done = idx <= activeStepIdx;
                return html`
                  <div key=${st} className=${`px-2 py-1.5 rounded text-[11px] font-medium border text-center ${done ? "bg-forest-900 text-white border-forest-900" : "bg-ivory-100 text-stone-500 border-ivory-300"}`}>
                    ${st}
                  </div>
                `;
              })}
            </div>
          </div>

          <!-- Original Submission vs AI Summary (Explicitly Separated) -->
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white border border-ivory-300 rounded-md p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">Original Citizen Submission</span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-ivory-200 text-stone-700">
                  ${report.language === "hi" ? "Hindi" : "English"} · ${report.input_mode === "voice" ? "Voice Input" : "Text Input"}
                </span>
              </div>
              <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-line">${report.description}</p>
              ${report.voice_transcript_raw &&
              html`
                <div className="mt-3 p-2.5 bg-ivory-100 border border-ivory-300 rounded text-xs text-stone-700">
                  <strong className="block text-[11px] text-stone-500 mb-0.5">Raw Voice Transcript Preserved:</strong>
                  ${report.voice_transcript_raw}
                </div>
              `}
              <div className="mt-3 pt-3 border-t border-ivory-200 flex items-center justify-between text-xs text-stone-600">
                <span>Coordinates: <span className="font-mono">${report.location.latitude}, ${report.location.longitude}</span></span>
                <button
                  type="button"
                  disabled=${supporting}
                  onClick=${handleSupport}
                  className="px-3 py-1 rounded border border-forest-700 text-forest-800 font-semibold hover:bg-forest-50 disabled:opacity-60"
                >
                  ▲ Endorse Issue (${supportCount})
                </button>
              </div>
            </div>

            ${ai &&
            html`
              <div className="bg-white border border-ivory-300 rounded-md p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">AI Triage & Explainability</span>
                  <span className=${`text-[11px] font-semibold px-2 py-0.5 rounded border ${ai.provider_mode === "live_ai" ? "bg-emerald-50 text-emerald-900 border-emerald-200" : "bg-amber-50 text-amber-900 border-amber-200"}`}>
                    ${ai.provider_mode === "live_ai" ? `Live AI (${ai.model_name})` : "Simulated Rule-Based Demo"}
                  </span>
                </div>
                <p className="text-xs text-stone-800 leading-relaxed mb-2">${ai.ai_summary_en}</p>
                <p className="text-xs text-stone-700 leading-relaxed mb-3 bg-ivory-50 p-2 rounded border border-ivory-200">${ai.ai_summary_hi}</p>
                <div className="text-xs space-y-1.5 text-stone-700">
                  <p><strong>Classification Rationale:</strong> ${ai.classification_rationale} <span className="text-stone-500">(Confidence: ${Math.round(ai.confidence_score * 100)}%)</span></p>
                  <p><strong>Uncertainty & Verification:</strong> ${ai.uncertainty_notes}</p>
                  ${ai.extracted_keywords?.length > 0 &&
                  html`
                    <div className="flex flex-wrap gap-1 pt-1">
                      ${ai.extracted_keywords.map((kw) => html`<span key=${kw} className="px-2 py-0.5 text-[11px] bg-ivory-200 text-stone-700 rounded">${kw}</span>`)}
                    </div>
                  `}
                </div>
              </div>
            `}
          </div>

          <!-- Uploaded Evidence Photo -->
          ${report.evidence?.length > 0 &&
          html`
            <div className="bg-white border border-ivory-300 rounded-md p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">Citizen Photographic Evidence</p>
              <div className="grid sm:grid-cols-2 gap-3">
                ${report.evidence.map(
                  (ev) => html`
                    <div key=${ev.id} className="border border-ivory-300 rounded overflow-hidden bg-ivory-100">
                      <img src=${ev.url} alt=${ev.caption || "Reported environmental issue"} className="w-full h-48 object-cover" />
                      <p className="text-[11px] text-stone-600 px-3 py-1.5">${ev.caption} (${Math.round(ev.byte_size / 1024)} KB)</p>
                    </div>
                  `
                )}
              </div>
            </div>
          `}

          <!-- Climate Equity Breakdown -->
          <${ClimateEquityBreakdownCard} equity=${report.climate_equity} />

          <!-- Cluster & Linked Proposal -->
          <div className="grid md:grid-cols-2 gap-4">
            ${report.cluster &&
            html`
              <div className="bg-white border border-ivory-300 rounded-md p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">AI Complaint Cluster</p>
                <p className="text-sm font-bold text-forest-900">${report.cluster.cluster_name}</p>
                <p className="text-xs text-stone-600 mt-1">${report.cluster.explainability_summary}</p>
                <p className="text-xs text-stone-500 mt-2">Supporting reports in cluster: <strong>${report.cluster.report_count}</strong></p>
              </div>
            `}
            ${report.linked_proposal &&
            html`
              <div className="bg-forest-50 border border-forest-100 rounded-md p-4 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-forest-800 mb-1">Linked Nature-Restoration Proposal</p>
                  <p className="text-sm font-bold text-forest-950">${report.linked_proposal.title}</p>
                  <p className="text-xs text-stone-700 mt-1">${report.linked_proposal.intervention_type} · Stage: ${report.linked_proposal.status}</p>
                </div>
                ${onNavigate &&
                html`
                  <button
                    type="button"
                    onClick=${() => {
                      onClose();
                      onNavigate("projects");
                    }}
                    className="mt-3 self-start px-3 py-1.5 bg-forest-900 text-white text-xs font-semibold rounded hover:bg-forest-800"
                  >
                    Explore & Vote on Proposal →
                  </button>
                `}
              </div>
            `}
          </div>

          <!-- Status History Timeline -->
          <div className="bg-white border border-ivory-300 rounded-md p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-3">Status Audit History</p>
            <ol className="space-y-2 text-xs">
              ${report.status_history.map(
                (h) => html`
                  <li key=${h.id} className="flex flex-wrap items-baseline justify-between gap-2 border-l-2 border-forest-700 pl-3 py-0.5">
                    <div>
                      <span className="font-semibold text-stone-900">${h.new_status}</span>
                      <span className="text-stone-600 ml-2">${h.note}</span>
                    </div>
                    <span className="text-[11px] text-stone-500 font-mono">${h.changed_at}</span>
                  </li>
                `
              )}
            </ol>
          </div>
        </div>
      </div>
    </div>
  `;
}
