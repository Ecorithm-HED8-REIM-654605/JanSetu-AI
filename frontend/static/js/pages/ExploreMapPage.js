// Interactive GIS Explorer Page — Phase 8

import { html, WORKFLOW_STATUSES } from "../api.js";
import { DemoBadge, PriorityBadge, StatusBadge } from "../components/BrandAndUI.js";
import { InteractiveGISMap } from "../components/LeafletMap.js";

const { useMemo, useState } = window.React;

export function ExploreMapPage({
  categories = [],
  reports = [],
  clusters = [],
  proposals = [],
  onInspectReport,
  onNavigate,
}) {
  const [catFilter, setCatFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [layers, setLayers] = useState({ reports: true, clusters: true, proposals: true });

  const filteredReports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return reports.filter((r) => {
      if (catFilter !== "all" && r.category_slug !== catFilter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (priorityFilter !== "all" && r.climate_equity?.priority_tier !== priorityFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.description} ${r.location.ward_name} ${r.location.locality_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, catFilter, priorityFilter, statusFilter, searchTerm]);

  const filteredClusters = useMemo(() => {
    return clusters.filter((c) => {
      if (catFilter !== "all" && c.category_slug !== catFilter) return false;
      if (priorityFilter !== "all" && c.climate_equity?.priority_tier !== priorityFilter) return false;
      return true;
    });
  }, [clusters, catFilter, priorityFilter]);

  return html`
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">OpenStreetMap GIS Explorer</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-950 mt-1">Environmental Hotspots & Restoration Map</h1>
          <p className="text-sm text-stone-600 mt-1">Filter citizen reports, inspect AI complaint clusters, and locate proposed nature-based interventions.</p>
        </div>
        <button
          type="button"
          onClick=${() => onNavigate("report")}
          className="px-4 py-2 bg-forest-900 text-white text-sm font-semibold rounded hover:bg-forest-800"
        >
          + Report at a Location
        </button>
      </div>

      <!-- Filter & Layer Controls -->
      <div className="bg-white border border-ivory-300 rounded-md p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-stone-500 mb-1">Search Ward / Keyword</label>
          <input
            type="search"
            value=${searchTerm}
            onInput=${(e) => setSearchTerm(e.target.value)}
            placeholder="Search waterlogging, Seelampur..."
            className="w-full px-3 py-1.5 text-sm border border-ivory-300 rounded bg-ivory-50"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-stone-500 mb-1">Category</label>
          <select value=${catFilter} onChange=${(e) => setCatFilter(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-ivory-300 rounded bg-ivory-50">
            <option value="all">All Categories</option>
            ${categories.map((c) => html`<option key=${c.slug} value=${c.slug}>${c.name_en}</option>`)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-stone-500 mb-1">Equity Priority</label>
          <select value=${priorityFilter} onChange=${(e) => setPriorityFilter(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-ivory-300 rounded bg-ivory-50">
            <option value="all">All Priorities</option>
            <option value="Critical">Critical (≥ 75)</option>
            <option value="High">High (60–74.9)</option>
            <option value="Moderate">Moderate (40–59.9)</option>
            <option value="Low">${"Low (< 40)"}</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase text-stone-500 mb-1">Workflow Status</label>
          <select value=${statusFilter} onChange=${(e) => setStatusFilter(e.target.value)} className="w-full px-3 py-1.5 text-sm border border-ivory-300 rounded bg-ivory-50">
            <option value="all">All Statuses</option>
            ${WORKFLOW_STATUSES.map((st) => html`<option key=${st} value=${st}>${st}</option>`)}
          </select>
        </div>
        <div>
          <span className="block text-[11px] font-semibold uppercase text-stone-500 mb-1">Map Layers</span>
          <div className="flex flex-wrap gap-2 pt-1 text-xs">
            ${[
              ["reports", "Reports"],
              ["clusters", "Clusters"],
              ["proposals", "Proposals"],
            ].map(([k, label]) => html`
              <label key=${k} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked=${layers[k]}
                  onChange=${(e) => setLayers((prev) => ({ ...prev, [k]: e.target.checked }))}
                  className="accent-forest-900"
                />
                <span>${label}</span>
              </label>
            `)}
          </div>
        </div>
      </div>

      <!-- Map + Side Feed -->
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="bg-white border border-ivory-300 rounded-md p-2.5">
            <${InteractiveGISMap}
              reports=${filteredReports}
              clusters=${filteredClusters}
              proposals=${proposals}
              layers=${layers}
              heightClass="h-[520px]"
              onInspectReport=${onInspectReport}
              onNavigateProjects=${() => onNavigate("projects")}
            />
          </div>

          <!-- Legend -->
          <div className="bg-white border border-ivory-300 rounded-md p-3 flex flex-wrap items-center gap-4 text-xs text-stone-700">
            <strong className="text-forest-950">Map Legend:</strong>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#156570] inline-block" /> Waterlogging / Drainage</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#B45309] inline-block" /> Urban Heat</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-[#1E6B4B] inline-block" /> Canopy / Green Loss</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-full border-2 border-red-800 bg-red-800/20 inline-block" /> AI Complaint Cluster</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded bg-forest-900 text-emerald-200 text-[9px] inline-flex items-center justify-center font-bold">✦</span> Restoration Proposal</span>
          </div>
        </div>

        <!-- Filtered Issue List -->
        <div className="lg:col-span-4 bg-white border border-ivory-300 rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-ivory-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-forest-950">Matching Reports (${filteredReports.length})</h2>
            <span className="text-[11px] text-stone-500">Sorted by Equity Score</span>
          </div>
          <div className="divide-y divide-ivory-200 max-h-[540px] overflow-y-auto">
            ${filteredReports.length === 0
              ? html`<p className="p-6 text-sm text-stone-500 text-center">No environmental reports match these filters.</p>`
              : filteredReports.map(
                  (r) => html`
                    <div key=${r.id} className="p-4 hover:bg-ivory-50 transition-colors space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-stone-600">${r.reference_code}</span>
                        ${r.climate_equity && html`<${PriorityBadge} tier=${r.climate_equity.priority_tier} />`}
                      </div>
                      <h3 className="text-sm font-bold text-forest-950 leading-snug">${r.title}</h3>
                      <p className="text-xs text-stone-600">${r.location.locality_name}, ${r.location.ward_name}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          <${StatusBadge} status=${r.status} />
                          <${DemoBadge} isDemo=${r.is_demonstration} />
                        </div>
                        <button
                          type="button"
                          onClick=${() => onInspectReport(r.id)}
                          className="text-xs font-semibold text-forest-800 hover:underline"
                        >
                          Inspect (${r.climate_equity?.overall_score ?? "—"}) →
                        </button>
                      </div>
                    </div>
                  `
                )}
          </div>
        </div>
      </div>
    </div>
  `;
}
