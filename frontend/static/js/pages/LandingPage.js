// Editorial Civic Landing Page — Phase 4

import { html, COPY } from "../api.js";
import { ClimateEquityBreakdownCard, PriorityBadge, StatusBadge } from "../components/BrandAndUI.js";
import { InteractiveGISMap } from "../components/LeafletMap.js";

const { useState } = window.React;

export function LandingPage({
  lang = "en",
  reports = [],
  clusters = [],
  proposals = [],
  systemStatus,
  onNavigate,
  onInspectReport,
}) {
  const copy = COPY[lang] || COPY.en;
  const topCluster = clusters[0] || null;
  const topReport = reports[0] || null;
  const [openFaq, setOpenFaq] = useState(0);

  const problems = [
    {
      code: "A",
      title: "Urban Concrete Deserts",
      points: [
        "Impervious concrete replaces soil and shade across dense neighbourhoods.",
        "Urban heat-island intensity climbs around unshaded bus stops and market lanes.",
        "Monsoon rainwater cannot percolate, worsening localized waterlogging.",
      ],
    },
    {
      code: "B",
      title: "Vulnerable Residents Excluded",
      points: [
        "Low-income wards frequently lack green buffers and drainage upgrades.",
        "English-only web forms create barriers for Hindi and regional speakers.",
        "Voice-first civic access is missing from conventional municipal portals.",
      ],
    },
    {
      code: "C",
      title: "Fragmented Civic Feedback",
      points: [
        "Complaints scatter across phone helplines, paper registers, and ward offices.",
        "Recurring ecological hotspots remain invisible as isolated tickets.",
        "Neighbourhood patterns rarely feed into coordinated restoration plans.",
      ],
    },
    {
      code: "D",
      title: "Siloed Complaint Portals",
      points: [
        "Existing systems treat flooding or heat as one-off repair jobs.",
        "Nature-based solutions (rain gardens, bioswales, canopy) are overlooked.",
        "Residents have no transparent channel to vote on local priorities.",
      ],
    },
  ];

  const steps = [
    { num: "01", title: "Report", desc: "Citizens submit concerns in Hindi or English using voice, photos, and consented map pins." },
    { num: "02", title: "Understand", desc: "Multilingual AI summarizes the concern, preserves the raw report, and clusters nearby issues." },
    { num: "03", title: "Prioritize", desc: "The explainable Climate Equity Engine scores Vulnerability (35%), Cluster Severity (30%), Urgency (20%), and Eco-Impact (15%)." },
    { num: "04", title: "Participate", desc: "Communities inspect proposed Rain Gardens, Permeable Pathways, and Urban Forestry and cast preferences." },
    { num: "05", title: "Transform", desc: "Prioritized clusters and community vote tallies inform transparent urban nature-restoration planning." },
  ];

  const faqs = [
    {
      q: "Is JanSetu AI connected to an official municipal government database right now?",
      a: "No. This platform is a REIMAGINE 2026 prototype developed by Team ecorithm (Track 04 – RE:CITY). Pre-loaded Delhi ward records are clearly labelled demonstration data used to illustrate how citizen reports connect to nature restoration.",
    },
    {
      q: "How does the Climate Equity Score avoid black-box bias?",
      a: "Every score uses a fixed, transparent formula: 0.35V + 0.30C + 0.20U + 0.15E. Each report and cluster displays its four component scores, weighted contribution, plain-language explanation, and whether vulnerability baselines are estimated values.",
    },
    {
      q: "Can citizens submit reports in Hindi or without GPS permission?",
      a: "Yes. Both Hindi (Devanagari) and English are supported across text and voice workflows. Device GPS is strictly opt-in; citizens can always pin a location manually on the OpenStreetMap interface.",
    },
    {
      q: "Does voting on a project guarantee municipal funding?",
      a: "No. Community voting captures participatory preferences and local priorities so planners can see resident demand alongside Climate Equity scores. Official approval and site engineering remain separate municipal steps.",
    },
  ];

  return html`
    <div className="space-y-16 pb-16">
      <!-- Hero Section -->
      <section className="bg-white border-b border-ivory-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-ivory-100 border border-ivory-300 rounded text-xs font-semibold text-forest-900 tracking-wide">
                <span className="w-2 h-2 rounded-full bg-forest-700" aria-hidden="true" />
                ${copy.hero.eyebrow}
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-forest-950 leading-[1.12]">
                ${copy.hero.headline}
              </h1>

              <p className="text-base sm:text-lg text-stone-700 leading-relaxed max-w-2xl">
                ${copy.hero.subtext}
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick=${() => onNavigate("report")}
                  className="px-5 py-3 bg-forest-900 hover:bg-forest-800 text-white text-sm font-semibold rounded transition-colors"
                >
                  ${copy.hero.ctaPrimary}
                </button>
                <button
                  type="button"
                  onClick=${() => onNavigate("map")}
                  className="px-5 py-3 bg-white hover:bg-ivory-100 text-forest-900 border border-forest-900 text-sm font-semibold rounded transition-colors"
                >
                  ${copy.hero.ctaSecondary}
                </button>
              </div>

              <!-- Transparent Pipeline Strip -->
              <div className="pt-4 border-t border-ivory-200">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-2">End-to-End Civic Intelligence Pipeline</p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-stone-700">
                  ${[
                    "Citizen Feedback",
                    "AI Processing",
                    "Climate Equity Scoring",
                    "GIS Visualization",
                    "Community Voting",
                    "Restoration Prioritization",
                  ].map(
                    (stage, idx, arr) => html`
                      <span key=${stage} className="inline-flex items-center gap-1.5">
                        <span className="px-2.5 py-1 bg-ivory-100 border border-ivory-300 rounded">${stage}</span>
                        ${idx < arr.length - 1 && html`<span className="text-stone-400" aria-hidden="true">→</span>`}
                      </span>
                    `
                  )}
                </div>
              </div>
            </div>

            <!-- Live Application Snapshot -->
            <div className="lg:col-span-5 bg-ivory-50 border border-ivory-300 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-ivory-200 pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-forest-900">Live Prototype Ledger</p>
                  <p className="text-[11px] text-stone-600">
                    DB: ${systemStatus?.database_mode === "supabase_postgresql" ? "Supabase PostgreSQL" : "Local SQLite (Demo Mode)"} ·
                    AI: ${systemStatus?.ai_mode === "live_gemini" ? "Live Gemini" : "Deterministic Demo"}
                  </p>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 bg-white border border-ivory-300 rounded text-stone-700">
                  ${reports.length} Reports
                </span>
              </div>

              ${topCluster &&
              html`
                <div className="bg-white border border-ivory-300 rounded p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Highest Priority Cluster</span>
                    ${topCluster.climate_equity && html`<${PriorityBadge} tier=${topCluster.climate_equity.priority_tier} />`}
                  </div>
                  <p className="text-sm font-bold text-forest-950">${topCluster.cluster_name}</p>
                  <p className="text-xs text-stone-600">${topCluster.explainability_summary}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-ivory-200 text-xs">
                    <span className="text-stone-600">Equity Score: <strong className="text-forest-900 tabular-nums">${topCluster.climate_equity?.overall_score ?? "—"}/100</strong></span>
                    <button type="button" onClick=${() => onNavigate("map")} className="text-forest-800 font-semibold hover:underline">
                      Inspect on Map →
                    </button>
                  </div>
                </div>
              `}

              ${topReport &&
              html`
                <div className="bg-white border border-ivory-300 rounded p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-stone-500">${topReport.reference_code}</span>
                    <${StatusBadge} status=${topReport.status} />
                  </div>
                  <p className="text-xs font-bold text-stone-900">${topReport.title}</p>
                  <button
                    type="button"
                    onClick=${() => onInspectReport(topReport.id)}
                    className="text-xs font-semibold text-forest-800 hover:underline"
                  >
                    View Report & Score Breakdown →
                  </button>
                </div>
              `}
            </div>
          </div>
        </div>
      </section>

      <!-- Live Interactive Product Preview -->
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Genuine Application Preview</p>
            <h2 className="text-2xl font-bold text-forest-950 mt-1">GIS Hotspots & Explainable Climate Equity</h2>
          </div>
          <button type="button" onClick=${() => onNavigate("map")} className="text-sm font-semibold text-forest-900 hover:underline">
            Open Full Interactive Map →
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-ivory-300 rounded-md p-3">
            <${InteractiveGISMap}
              reports=${reports}
              clusters=${clusters}
              proposals=${proposals}
              heightClass="h-[380px]"
              onInspectReport=${onInspectReport}
              onNavigateProjects=${() => onNavigate("projects")}
            />
            <p className="text-[11px] text-stone-500 mt-2 px-1">
              Map displays seeded demonstration coordinates across Delhi wards alongside any newly submitted citizen reports.
            </p>
          </div>
          <div className="lg:col-span-5">
            ${topCluster?.climate_equity && html`<${ClimateEquityBreakdownCard} equity=${topCluster.climate_equity} />`}
          </div>
        </div>
      </section>

      <!-- 4 Identified Civic Problems -->
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Problem Context</p>
          <h2 className="text-2xl font-bold text-forest-950 mt-1">Four Structural Urban Gaps JanSetu AI Addresses</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          ${problems.map(
            (p) => html`
              <article key=${p.code} className="bg-white border border-ivory-300 rounded-md p-5">
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="w-7 h-7 rounded bg-forest-900 text-white text-xs font-bold flex items-center justify-center">${p.code}</span>
                  <h3 className="text-base font-bold text-forest-950">${p.title}</h3>
                </div>
                <ul className="space-y-1.5 text-sm text-stone-700 list-disc pl-5">
                  ${p.points.map((pt) => html`<li key=${pt}>${pt}</li>`)}
                </ul>
              </article>
            `
          )}
        </div>
      </section>

      <!-- How It Works -->
      <section id="how-it-works" className="bg-white border-y border-ivory-300 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Workflow</p>
            <h2 className="text-2xl font-bold text-forest-950 mt-1">How Citizen Reports Become Nature-Restoration Priorities</h2>
          </div>
          <div className="border-t border-ivory-300 divide-y divide-ivory-200">
            ${steps.map(
              (st) => html`
                <div key=${st.num} className="py-4 grid sm:grid-cols-12 gap-3 items-baseline">
                  <div className="sm:col-span-2 font-mono text-sm font-bold text-forest-700">${st.num}</div>
                  <div className="sm:col-span-3 text-base font-bold text-forest-950">${st.title}</div>
                  <div className="sm:col-span-7 text-sm text-stone-700 leading-relaxed">${st.desc}</div>
                </div>
              `
            )}
          </div>
        </div>
      </section>

      <!-- Nature Restoration Interventions -->
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">Co-Design Catalog</p>
            <h2 className="text-2xl font-bold text-forest-950 mt-1">Nature-Based Urban Interventions</h2>
          </div>
          <button type="button" onClick=${() => onNavigate("projects")} className="text-sm font-semibold text-forest-900 hover:underline">
            Explore & Vote on Proposals →
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          ${[
            {
              title: "Rain Gardens",
              tag: "Stormwater & Waterlogging",
              desc: "Vegetated sunken beds with curb cuts that intercept street runoff, filter silt, and reduce localized monsoon pooling.",
            },
            {
              title: "Permeable Pathways",
              tag: "Impervious Concrete Retrofit",
              desc: "Porous pavers and de-paved soil strips that restore groundwater infiltration along neighbourhood walkways.",
            },
            {
              title: "Urban Forestry",
              tag: "Heat-Island & Canopy Loss",
              desc: "Native shade-tree corridors and micro-forests along transit spines and school zones to cool streets and support biodiversity.",
            },
          ].map(
            (item) => html`
              <div key=${item.title} className="bg-white border border-ivory-300 rounded-md p-5 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-river-700">${item.tag}</span>
                  <h3 className="text-lg font-bold text-forest-950 mt-1 mb-2">${item.title}</h3>
                  <p className="text-sm text-stone-700 leading-relaxed">${item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick=${() => onNavigate("projects")}
                  className="mt-4 self-start text-xs font-semibold text-forest-800 hover:underline"
                >
                  View active proposals →
                </button>
              </div>
            `
          )}
        </div>
      </section>

      <!-- Trust & FAQ -->
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-forest-950 mb-5">Transparency & Frequently Asked Questions</h2>
        <div className="bg-white border border-ivory-300 rounded-md divide-y divide-ivory-200">
          ${faqs.map(
            (f, idx) => html`
              <div key=${f.q} className="p-4">
                <button
                  type="button"
                  onClick=${() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full text-left flex items-center justify-between gap-4 font-semibold text-sm text-forest-950"
                  aria-expanded=${openFaq === idx}
                >
                  <span>${f.q}</span>
                  <span className="text-stone-500 font-mono">${openFaq === idx ? "−" : "+"}</span>
                </button>
                ${openFaq === idx && html`<p className="mt-2.5 text-sm text-stone-700 leading-relaxed">${f.a}</p>`}
              </div>
            `
          )}
        </div>
      </section>
    </div>
  `;
}
