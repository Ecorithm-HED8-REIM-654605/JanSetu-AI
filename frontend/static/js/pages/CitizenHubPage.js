// Citizen Eco-Action Hub & Personal Activity History — Phase 6

import { html, apiFetch } from "../api.js";
import { DemoBadge, PriorityBadge, StatusBadge } from "../components/BrandAndUI.js";

const { useEffect, useState } = window.React;

export function CitizenHubPage({
  user,
  categories = [],
  onOpenAuth,
  onNavigate,
  onInspectReport,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/api/dashboard/citizen");
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [user?.id]);

  const myReports = data?.my_reports || [];
  const nearbyIssues = data?.nearby_issues || [];
  const votingHistory = data?.voting_history || [];

  return html`
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Citizen Engagement & Personal Ledger</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-1">
            ${user ? `Welcome, ${user.full_name}` : "Citizen Eco-Action Hub"}
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            ${user
              ? `${user.ward_name || "Delhi Ward Participant"} · Track your submitted reports, local hotspots, and participatory votes.`
              : "Track nearby environmental reports, review community voting activity, or sign in to preserve your personal submission history."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick=${() => onNavigate("report")}
            className="px-4 py-2 bg-forest-900 hover:bg-forest-800 text-white text-sm font-semibold rounded"
          >
            + Report Environmental Issue
          </button>
          <button
            type="button"
            onClick=${() => onNavigate("projects")}
            className="px-4 py-2 bg-white hover:bg-ivory-100 text-forest-900 border border-forest-900 text-sm font-semibold rounded"
          >
            Vote on Projects
          </button>
        </div>
      </div>

      ${!user &&
      html`
        <div className="bg-white border border-ivory-300 border-l-4 border-l-forest-900 rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-stone-700">
            <strong className="text-forest-950">Sign in to link reports to your citizen profile.</strong>
            <span className="ml-1">Signed-in residents retain a permanent history across devices; guests can still inspect nearby issues and cast prototype-session votes.</span>
          </div>
          <button
            type="button"
            onClick=${onOpenAuth}
            className="px-3.5 py-2 bg-forest-900 text-white text-xs font-semibold rounded hover:bg-forest-800"
          >
            Sign In / Register
          </button>
        </div>
      `}

      ${error && html`<div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm rounded">${error}</div>`}

      <!-- KPI Strip -->
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-ivory-300 border-l-4 border-l-forest-900 rounded-md p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">My Submitted Reports</span>
          <div className="text-2xl font-bold text-forest-950 tabular-nums mt-1">${user ? myReports.length : "—"}</div>
          <span className="text-xs text-stone-600">${user ? "Tracked with audit history" : "Sign in to view personal reports"}</span>
        </div>
        <div className="bg-white border border-ivory-300 border-l-4 border-l-river-700 rounded-md p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">My Project Votes</span>
          <div className="text-2xl font-bold text-forest-950 tabular-nums mt-1">${votingHistory.length}</div>
          <span className="text-xs text-stone-600">Participatory restoration ballots</span>
        </div>
        <div className="bg-white border border-ivory-300 border-l-4 border-l-forest-700 rounded-md p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Recent Neighbourhood Issues</span>
          <div className="text-2xl font-bold text-forest-950 tabular-nums mt-1">${nearbyIssues.length}</div>
          <span className="text-xs text-stone-600">Latest citywide submissions</span>
        </div>
        <div className="bg-white border border-ivory-300 border-l-4 border-l-amber-700 rounded-md p-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Supported Categories</span>
          <div className="text-2xl font-bold text-forest-950 tabular-nums mt-1">${categories.length}</div>
          <span className="text-xs text-stone-600">Bilingual EN / हिंदी intake</span>
        </div>
      </div>

      ${loading
        ? html`<div className="bg-white border border-ivory-300 rounded-md p-8 text-center text-sm text-stone-600">Loading citizen ledger...</div>`
        : html`
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <!-- My Submissions + Voting History -->
              <div className="lg:col-span-5 space-y-6">
                <section className="bg-white border border-ivory-300 rounded-md p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-ivory-200 pb-2.5">
                    <h2 className="text-base font-bold text-forest-950">My Environmental Reports</h2>
                    <button type="button" onClick=${() => onNavigate("report")} className="text-xs font-semibold text-forest-800 hover:underline">
                      + New Report
                    </button>
                  </div>
                  ${!user
                    ? html`<p className="text-xs text-stone-600">Sign in using your citizen account or the evaluation demo credentials to view reports linked to your account.</p>`
                    : myReports.length === 0
                    ? html`
                        <div className="py-4 text-center space-y-2">
                          <p className="text-xs text-stone-600">You have not submitted any reports under this account yet.</p>
                          <button type="button" onClick=${() => onNavigate("report")} className="px-3 py-1.5 bg-forest-900 text-white text-xs font-semibold rounded">
                            Submit Your First Report
                          </button>
                        </div>
                      `
                    : html`
                        <div className="divide-y divide-ivory-200">
                          ${myReports.map(
                            (r) => html`
                              <div key=${r.id} className="py-3 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] text-stone-500">${r.reference_code}</span>
                                  <${StatusBadge} status=${r.status} />
                                </div>
                                <p className="text-sm font-semibold text-forest-950">${r.title}</p>
                                <div className="flex items-center justify-between text-xs text-stone-600">
                                  <span>${r.location.ward_name}</span>
                                  <button type="button" onClick=${() => onInspectReport(r.id)} className="font-semibold text-forest-800 hover:underline">
                                    Inspect (${r.climate_equity?.overall_score ?? "—"}) →
                                  </button>
                                </div>
                              </div>
                            `
                          )}
                        </div>
                      `}
                </section>

                <section className="bg-white border border-ivory-300 rounded-md p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-ivory-200 pb-2.5">
                    <h2 className="text-base font-bold text-forest-950">My Participatory Votes</h2>
                    <button type="button" onClick=${() => onNavigate("projects")} className="text-xs font-semibold text-forest-800 hover:underline">
                      Open Ballot →
                    </button>
                  </div>
                  ${votingHistory.length === 0
                    ? html`<p className="text-xs text-stone-600">No restoration proposal votes recorded yet in this session or account.</p>`
                    : html`
                        <div className="divide-y divide-ivory-200">
                          ${votingHistory.map(
                            (v) => html`
                              <div key=${v.id} className="py-2.5 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] text-forest-800 font-semibold">${v.proposal_code}</span>
                                  <span className="text-[11px] px-2 py-0.5 bg-ivory-100 border border-ivory-300 rounded text-stone-700">${v.status}</span>
                                </div>
                                <p className="text-xs font-bold text-forest-950">${v.title}</p>
                                <p className="text-[11px] text-stone-600">${v.intervention_type} · ${v.ward_name}</p>
                                ${v.rationale_note && html`<p className="text-[11px] italic text-stone-600">"${v.rationale_note}"</p>`}
                              </div>
                            `
                          )}
                        </div>
                      `}
                </section>
              </div>

              <!-- Nearby / Recent Civic Issues -->
              <section className="lg:col-span-7 bg-white border border-ivory-300 rounded-md p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-ivory-200 pb-2.5">
                  <div>
                    <h2 className="text-base font-bold text-forest-950">Recent Community Reports</h2>
                    <p className="text-xs text-stone-600">Inspect details, endorse community urgency, and review Climate Equity scores.</p>
                  </div>
                  <button type="button" onClick=${() => onNavigate("map")} className="text-xs font-semibold text-forest-800 hover:underline whitespace-nowrap shrink-0">
                    Explore on GIS Map →
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  ${nearbyIssues.map(
                    (r) => html`
                      <article key=${r.id} className="border border-ivory-300 rounded-md p-4 bg-ivory-50 flex flex-col justify-between space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-mono text-[11px] text-stone-600">${r.reference_code}</span>
                            ${r.climate_equity && html`<${PriorityBadge} tier=${r.climate_equity.priority_tier} />`}
                          </div>
                          <h3 className="text-sm font-bold text-forest-950 leading-snug">${r.title}</h3>
                          <p className="text-xs text-stone-600">${r.location.locality_name}, ${r.location.ward_name}</p>
                          <p className="text-xs text-stone-700 line-clamp-2">${r.description}</p>
                        </div>
                        <div className="pt-2 border-t border-ivory-200 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <${StatusBadge} status=${r.status} />
                            <${DemoBadge} isDemo=${r.is_demonstration} />
                          </div>
                          <button type="button" onClick=${() => onInspectReport(r.id)} className="text-xs font-semibold text-forest-900 hover:underline whitespace-nowrap shrink-0">
                            Inspect →
                          </button>
                        </div>
                      </article>
                    `
                  )}
                </div>
              </section>
            </div>
          `}
    </div>
  `;
}
