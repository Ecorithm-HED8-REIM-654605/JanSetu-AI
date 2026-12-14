// Municipal Planner & Authority Console — Phase 7

import { html, apiFetch, WORKFLOW_STATUSES } from "../api.js";
import { DemoBadge, PriorityBadge, StatusBadge } from "../components/BrandAndUI.js";

const { useEffect, useState } = window.React;

const PROPOSAL_STATUSES = [
  "Proposed",
  "Community Review",
  "Shortlisted for Planning",
  "Pilot Approved",
  "In Implementation",
];

const INTERVENTION_TYPES = [
  "Rain Garden",
  "Permeable Pathway",
  "Urban Forestry",
  "Bioswale & Sponge Strip",
];

export function AdminDashboardPage({
  user,
  reports = [],
  clusters = [],
  proposals = [],
  onOpenAuth,
  onInspectReport,
  onRefreshAll,
}) {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [noteByReport, setNoteByReport] = useState({});
  const [showProposalForm, setShowProposalForm] = useState(false);

  const [newProp, setNewProp] = useState({
    cluster_id: "",
    title: "",
    title_hi: "",
    intervention_type: "Rain Garden",
    ward_name: "Ward 21E — Laxmi Nagar",
    locality_name: "",
    latitude: 28.6304,
    longitude: 77.2772,
    problem_addressed: "",
    proposed_intervention_detail: "",
    expected_ecological_benefits: "",
    estimated_cost_inr: "",
    cost_estimate_basis: "",
  });

  async function loadAdminMetrics() {
    if (!user || user.role !== "admin") return;
    setLoading(true);
    try {
      const res = await apiFetch("/api/dashboard/admin");
      setDashboard(res);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminMetrics();
  }, [user?.id, user?.role]);

  if (!user || user.role !== "admin") {
    return html`
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-ivory-300 border-l-4 border-l-forest-900 rounded-md p-6 space-y-4">
          <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded bg-forest-50 text-forest-900 border border-forest-100">
            Role-Based Access Control
          </span>
          <h1 className="text-2xl font-bold text-forest-950">Municipal Planner Console Requires Admin Sign-In</h1>
          <p className="text-sm text-stone-700 leading-relaxed">
            ${user
              ? `You are currently signed in as ${user.full_name} (Citizen role). Updating report workflow stages, recording municipal audit notes, and publishing restoration proposals require a Municipal Planner / Admin account.`
              : "Sign in with a Municipal Planner / Admin account to access Climate Equity analytics, update complaint statuses, and convert clusters into restoration proposals."}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick=${onOpenAuth} className="px-4 py-2 bg-forest-900 text-white text-sm font-semibold rounded hover:bg-forest-800">
              Sign In with Planner / Admin Account
            </button>
          </div>
        </div>
      </div>
    `;
  }

  async function handleReportStatusChange(reportId, newStatus) {
    setFeedback({ type: "", text: "" });
    try {
      await apiFetch(`/api/admin/reports/${reportId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, note: noteByReport[reportId] || "" }),
      });
      setFeedback({ type: "success", text: `Report #${reportId} updated to "${newStatus}" and logged to audit history.` });
      if (onRefreshAll) await onRefreshAll();
      await loadAdminMetrics();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  async function handleProposalStatusChange(proposalId, newStatus) {
    setFeedback({ type: "", text: "" });
    try {
      await apiFetch(`/api/admin/proposals/${proposalId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      setFeedback({ type: "success", text: `Proposal #${proposalId} stage updated to "${newStatus}".` });
      if (onRefreshAll) await onRefreshAll();
      await loadAdminMetrics();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  function prefillFromCluster(cl) {
    setNewProp({
      cluster_id: String(cl.id),
      title: `${cl.area_name} Nature Restoration Pilot`,
      title_hi: "",
      intervention_type: "Rain Garden",
      ward_name: cl.area_name,
      locality_name: cl.area_name,
      latitude: Number(cl.centroid_lat),
      longitude: Number(cl.centroid_lng),
      problem_addressed: cl.main_concern,
      proposed_intervention_detail: `Co-designed nature-based intervention addressing ${cl.report_count} clustered citizen reports (${cl.cluster_code}).`,
      expected_ecological_benefits: "Reduces localized heat or stormwater runoff and expands permeable neighbourhood cover.",
      estimated_cost_inr: "INR 8–12 Lakhs (indicative)",
      cost_estimate_basis: "Preliminary planning range pending field engineering survey",
    });
    setShowProposalForm(true);
  }

  async function handleCreateProposal(e) {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    try {
      await apiFetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newProp,
          cluster_id: newProp.cluster_id ? Number(newProp.cluster_id) : null,
          latitude: Number(newProp.latitude),
          longitude: Number(newProp.longitude),
        }),
      });
      setShowProposalForm(false);
      setFeedback({ type: "success", text: "New restoration proposal published to Community Projects & Voting." });
      if (onRefreshAll) await onRefreshAll();
      await loadAdminMetrics();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  }

  const summary = dashboard?.summary || {};
  const byCategory = dashboard?.charts?.by_category || [];
  const byPriority = dashboard?.charts?.by_priority || [];
  const maxCat = Math.max(1, ...byCategory.map((c) => Number(c.count) || 0));

  return html`
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Municipal Urban Planning Console</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-1">Climate Equity Triage & Restoration Pipeline</h1>
          <p className="text-sm text-stone-600 mt-1">Signed in as <strong>${user.full_name}</strong> (${user.ward_name || "Planning Cell"})</p>
        </div>
        <button
          type="button"
          onClick=${() => setShowProposalForm((prev) => !prev)}
          className="px-4 py-2 bg-forest-900 hover:bg-forest-800 text-white text-sm font-semibold rounded"
        >
          ${showProposalForm ? "Close Proposal Form" : "+ New Restoration Proposal"}
        </button>
      </div>

      ${feedback.text &&
      html`
        <div role="status" className=${`p-3.5 rounded text-sm border ${feedback.type === "success" ? "bg-forest-50 border-forest-700 text-forest-950" : "bg-red-50 border-red-300 text-red-900"}`}>
          ${feedback.text}
        </div>
      `}

      <!-- KPI Summary -->
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        ${[
          ["Total Reports", summary.total_reports ?? reports.length],
          ["Open Reports", summary.open_reports ?? "—"],
          ["Resolved", summary.resolved_reports ?? "—"],
          ["AI Clusters", summary.total_clusters ?? clusters.length],
          ["Proposals", summary.total_proposals ?? proposals.length],
          ["Community Votes", summary.total_votes ?? "—"],
        ].map(
          ([label, val]) => html`
            <div key=${label} className="bg-white border border-ivory-300 rounded-md p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 block">${label}</span>
              <span className="text-xl font-bold text-forest-950 tabular-nums">${loading ? "…" : val}</span>
            </div>
          `
        )}
      </div>

      ${showProposalForm &&
      html`
        <form onSubmit=${handleCreateProposal} className="bg-white border border-forest-700 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-ivory-200 pb-2.5">
            <h2 className="text-base font-bold text-forest-950">Publish Nature-Restoration Proposal</h2>
            <span className="text-xs text-stone-500">Publishes immediately to Participatory Voting</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Proposal Title *</label>
              <input type="text" required minLength="5" value=${newProp.title} onInput=${(e) => setNewProp({ ...newProp, title: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Intervention Type *</label>
              <select value=${newProp.intervention_type} onChange=${(e) => setNewProp({ ...newProp, intervention_type: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50">
                ${INTERVENTION_TYPES.map((it) => html`<option key=${it} value=${it}>${it}</option>`)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Linked AI Cluster</label>
              <select value=${newProp.cluster_id} onChange=${(e) => setNewProp({ ...newProp, cluster_id: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50">
                <option value="">None (Standalone)</option>
                ${clusters.map((cl) => html`<option key=${cl.id} value=${cl.id}>${cl.cluster_code} · ${cl.cluster_name}</option>`)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Ward Name *</label>
              <input type="text" required value=${newProp.ward_name} onInput=${(e) => setNewProp({ ...newProp, ward_name: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Locality Name *</label>
              <input type="text" required value=${newProp.locality_name} onInput=${(e) => setNewProp({ ...newProp, locality_name: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Latitude *</label>
                <input type="number" step="0.000001" required value=${newProp.latitude} onInput=${(e) => setNewProp({ ...newProp, latitude: e.target.value })} className="w-full px-2 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Longitude *</label>
                <input type="number" step="0.000001" required value=${newProp.longitude} onInput=${(e) => setNewProp({ ...newProp, longitude: e.target.value })} className="w-full px-2 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
              </div>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Environmental Problem Addressed *</label>
              <textarea required minLength="10" rows="3" value=${newProp.problem_addressed} onInput=${(e) => setNewProp({ ...newProp, problem_addressed: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Intervention Design Detail *</label>
              <textarea required minLength="10" rows="3" value=${newProp.proposed_intervention_detail} onInput=${(e) => setNewProp({ ...newProp, proposed_intervention_detail: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Expected Ecological Benefits *</label>
              <textarea required minLength="10" rows="3" value=${newProp.expected_ecological_benefits} onInput=${(e) => setNewProp({ ...newProp, expected_ecological_benefits: e.target.value })} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick=${() => setShowProposalForm(false)} className="px-3.5 py-2 border border-ivory-300 text-xs font-semibold rounded">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-forest-900 text-white text-xs font-semibold rounded hover:bg-forest-800">Publish Proposal</button>
          </div>
        </form>
      `}

      <!-- Charts: Category & Priority -->
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white border border-ivory-300 rounded-md p-5 space-y-3">
          <h2 className="text-base font-bold text-forest-950">Reports by Environmental Category</h2>
          <div className="space-y-2.5">
            ${byCategory.map(
              (c) => html`
                <div key=${c.slug} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-5 font-medium text-stone-700">${c.name_en}</span>
                  <div className="col-span-6 h-2.5 bg-ivory-200 rounded-sm overflow-hidden">
                    <div className="h-full" style=${{ width: `${Math.round(((Number(c.count) || 0) / maxCat) * 100)}%`, backgroundColor: c.color_hex || "#1E6B4B" }} />
                  </div>
                  <span className="col-span-1 text-right font-bold tabular-nums">${c.count}</span>
                </div>
              `
            )}
          </div>
        </div>

        <div className="bg-white border border-ivory-300 rounded-md p-5 space-y-3">
          <h2 className="text-base font-bold text-forest-950">Climate Equity Priority Distribution</h2>
          <div className="grid grid-cols-2 gap-3 pt-1">
            ${byPriority.map(
              (p) => html`
                <div key=${p.priority_tier} className="border border-ivory-200 rounded p-3 bg-ivory-50 flex items-center justify-between">
                  <${PriorityBadge} tier=${p.priority_tier} />
                  <span className="text-lg font-bold text-forest-950 tabular-nums">${p.count}</span>
                </div>
              `
            )}
          </div>
          <div className="pt-2 border-t border-ivory-200">
            <p className="text-xs font-semibold text-stone-600 mb-2">Top AI Complaint Clusters (Convert to Proposal)</p>
            <div className="space-y-1.5">
              ${clusters.slice(0, 3).map(
                (cl) => html`
                  <div key=${cl.id} className="flex items-center justify-between gap-2 text-xs bg-ivory-50 border border-ivory-200 rounded px-2.5 py-1.5">
                    <span className="truncate"><strong>${cl.cluster_code}</strong> · ${cl.cluster_name} (${cl.report_count})</span>
                    <button type="button" onClick=${() => prefillFromCluster(cl)} className="text-forest-800 font-semibold hover:underline shrink-0">
                      + Propose
                    </button>
                  </div>
                `
              )}
            </div>
          </div>
        </div>
      </div>

      <!-- Reports Triage Table -->
      <section className="bg-white border border-ivory-300 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-ivory-200">
          <h2 className="text-base font-bold text-forest-950">Citizen Report Triage & Audit Queue</h2>
          <p className="text-xs text-stone-600">Sorted by Climate Equity Score. Status updates record an audit note in status history.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[820px]">
            <thead className="bg-ivory-100 border-b border-ivory-300 text-stone-600 uppercase text-[11px]">
              <tr>
                <th className="py-2.5 px-4">Report & Ward</th>
                <th className="py-2.5 px-4">Equity Score</th>
                <th className="py-2.5 px-4">Audit Note</th>
                <th className="py-2.5 px-4">Workflow Status</th>
                <th className="py-2.5 px-4">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              ${reports.map(
                (r) => html`
                  <tr key=${r.id} className="hover:bg-ivory-50">
                    <td className="py-3 px-4 max-w-xs">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="font-mono font-semibold text-forest-900">${r.reference_code}</span>
                        <${DemoBadge} isDemo=${r.is_demonstration} />
                      </div>
                      <p className="font-semibold text-stone-900">${r.title}</p>
                      <p className="text-stone-500">${r.location.locality_name}, ${r.location.ward_name}</p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-forest-950 tabular-nums mb-1">${r.climate_equity?.overall_score ?? "—"}/100</div>
                      ${r.climate_equity && html`<${PriorityBadge} tier=${r.climate_equity.priority_tier} />`}
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value=${noteByReport[r.id] || ""}
                        onInput=${(e) => setNoteByReport((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        placeholder="Optional planner note..."
                        className="w-full px-2.5 py-1.5 border border-ivory-300 rounded bg-ivory-50 text-xs"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value=${r.status}
                        onChange=${(e) => handleReportStatusChange(r.id, e.target.value)}
                        className="px-2.5 py-1.5 border border-ivory-300 rounded bg-white text-xs font-medium"
                      >
                        ${WORKFLOW_STATUSES.map((st) => html`<option key=${st} value=${st}>${st}</option>`)}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <button type="button" onClick=${() => onInspectReport(r.id)} className="px-2.5 py-1 border border-ivory-300 rounded bg-white hover:bg-ivory-100 font-semibold">
                        Details
                      </button>
                    </td>
                  </tr>
                `
              )}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Proposals Stage Management -->
      <section className="space-y-3">
        <h2 className="text-base font-bold text-forest-950">Restoration Proposals Lifecycle</h2>
        <div className="grid md:grid-cols-2 gap-4">
          ${proposals.map(
            (p) => html`
              <article key=${p.id} className="bg-white border border-ivory-300 rounded-md p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-forest-900">${p.proposal_code}</span>
                  <span className="text-xs font-semibold tabular-nums text-stone-600">${p.vote_count} votes</span>
                </div>
                <h3 className="text-sm font-bold text-forest-950">${p.title}</h3>
                <p className="text-xs text-stone-600">${p.intervention_type} · ${p.ward_name}</p>
                <div className="pt-2 border-t border-ivory-200 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-500">${p.is_official_decision ? "Pilot Approved / Active" : "Community Proposal"}</span>
                  <select
                    value=${p.status}
                    onChange=${(e) => handleProposalStatusChange(p.id, e.target.value)}
                    className="px-2.5 py-1 border border-ivory-300 rounded bg-ivory-50 text-xs font-medium"
                  >
                    ${PROPOSAL_STATUSES.map((st) => html`<option key=${st} value=${st}>${st}</option>`)}
                  </select>
                </div>
              </article>
            `
          )}
        </div>
      </section>
    </div>
  `;
}
