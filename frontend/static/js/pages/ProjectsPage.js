// Nature Restoration Co-Design & Participatory Voting — Phases 9 & 10

import { html, apiFetch } from "../api.js";
import { PriorityBadge } from "../components/BrandAndUI.js";

const { useState } = window.React;

export function ProjectsPage({ proposalsData, onRefresh, user }) {
  const proposals = proposalsData?.proposals || [];
  const totalVotes = proposalsData?.total_votes || 0;
  const [votingId, setVotingId] = useState(null);
  const [noteById, setNoteById] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  async function castVote(proposalId) {
    setFeedback({ type: "", text: "" });
    setVotingId(proposalId);
    try {
      const res = await apiFetch(`/api/proposals/${proposalId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rationale_note: noteById[proposalId] || "" }),
      });
      setFeedback({ type: "success", text: `${res.message} (${res.voter_mode === "authenticated" ? "Authenticated vote" : "Prototype session vote"})` });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setVotingId(null);
    }
  }

  return html`
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Nature Restoration & Participatory Budgeting</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-1">Community Nature-Restoration Proposals</h1>
          <p className="text-sm text-stone-600 mt-1 max-w-3xl">
            Each proposal connects clustered citizen complaints to targeted ecological interventions. Vote to express community priority.
          </p>
        </div>
        <div className="bg-white border border-ivory-300 rounded px-4 py-2 text-right">
          <span className="text-[11px] uppercase font-semibold text-stone-500 block">Total Community Votes</span>
          <span className="text-xl font-bold text-forest-900 tabular-nums">${totalVotes}</span>
        </div>
      </div>

      <!-- Transparency Disclaimer -->
      <div className="bg-amber-50 border border-amber-200 rounded-md p-3.5 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Participatory Preference Prototype:</strong> ${proposalsData?.disclaimer || "Votes represent community preference collection, not official municipal funding decisions."}
        </span>
        <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-amber-200">
          Identity: ${user ? `Signed in (${user.full_name})` : "Prototype Browser Session"}
        </span>
      </div>

      ${feedback.text &&
      html`
        <div role="status" className=${`p-3.5 rounded text-sm border ${feedback.type === "success" ? "bg-forest-50 border-forest-700 text-forest-950" : "bg-red-50 border-red-300 text-red-900"}`}>
          ${feedback.text}
        </div>
      `}

      <div className="grid lg:grid-cols-2 gap-6">
        ${proposals.map((p) => {
          const isOfficial = p.is_official_decision;
          return html`
            <article key=${p.id} className="bg-white border border-ivory-300 rounded-md p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-forest-900 bg-forest-50 border border-forest-100 px-2 py-0.5 rounded">${p.proposal_code}</span>
                    <span className="text-xs font-semibold text-river-700 bg-river-100 px-2 py-0.5 rounded">${p.intervention_type}</span>
                  </div>
                  <span className=${`text-xs font-semibold px-2.5 py-0.5 rounded border ${isOfficial ? "bg-forest-900 text-white border-forest-900" : "bg-ivory-100 text-stone-800 border-ivory-300"}`}>
                    ${p.status} ${isOfficial ? "(Pilot Approved)" : "(Conceptual Proposal)"}
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-forest-950">${p.title}</h2>
                  ${p.title_hi && html`<p className="text-xs text-stone-600 mt-0.5">${p.title_hi}</p>`}
                  <p className="text-xs text-stone-500 mt-1">${p.locality_name}, ${p.ward_name}</p>
                </div>

                <div className="text-xs space-y-2 text-stone-700 bg-ivory-50 border border-ivory-200 rounded p-3.5">
                  <p><strong>Environmental Problem:</strong> ${p.problem_addressed}</p>
                  <p><strong>Proposed Intervention:</strong> ${p.proposed_intervention_detail}</p>
                  <p><strong>Expected Ecological Benefits:</strong> ${p.expected_ecological_benefits}</p>
                  ${p.estimated_cost_inr &&
                  html`
                    <p>
                      <strong>Indicative Cost Range:</strong> ${p.estimated_cost_inr}
                      <span className="block text-[11px] text-stone-500">${p.cost_estimate_basis}</span>
                    </p>
                  `}
                </div>

                ${p.cluster_name &&
                html`
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs border border-ivory-200 rounded px-3 py-2">
                    <span>Linked Cluster: <strong>${p.cluster_name}</strong> (${p.cluster_report_count} reports)</span>
                    ${p.cluster_equity && html`<${PriorityBadge} tier=${p.cluster_equity.priority_tier} />`}
                  </div>
                `}
              </div>

              <!-- Voting Bar & Action -->
              <div className="pt-3 border-t border-ivory-200 space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-forest-950 tabular-nums">${p.vote_count} community vote(s)</span>
                    <span className="text-stone-600 tabular-nums">${p.vote_share_pct}% share</span>
                  </div>
                  <div className="w-full h-2.5 bg-ivory-200 rounded-sm overflow-hidden">
                    <div className="h-full bg-forest-700" style=${{ width: `${p.vote_share_pct}%` }} />
                  </div>
                </div>

                ${p.user_has_voted
                  ? html`
                      <div className="py-2 px-3 bg-forest-50 border border-forest-100 rounded text-xs font-semibold text-forest-900 text-center">
                        ✓ You have voted for this proposal
                      </div>
                    `
                  : html`
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value=${noteById[p.id] || ""}
                          onInput=${(e) => setNoteById((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          placeholder="Optional local priority note..."
                          className="flex-1 px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50"
                        />
                        <button
                          type="button"
                          disabled=${votingId === p.id}
                          onClick=${() => castVote(p.id)}
                          className="px-4 py-2 bg-forest-900 hover:bg-forest-800 text-white text-xs font-semibold rounded disabled:opacity-60"
                        >
                          ${votingId === p.id ? "Recording..." : "Vote for Proposal"}
                        </button>
                      </div>
                    `}
              </div>
            </article>
          `;
        })}
      </div>
    </div>
  `;
}
