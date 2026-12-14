// JanSetu AI — Root React + HTM Civic Application Shell & Router

import { html, apiFetch, COPY } from "./api.js?v=2";
import { BrandLogo, ReportInspectorModal } from "./components/BrandAndUI.js?v=2";
import { AuthModal } from "./components/AuthModal.js?v=2";
import { LandingPage } from "./pages/LandingPage.js?v=2";
import { ReportPage } from "./pages/ReportPage.js?v=2";
import { ExploreMapPage } from "./pages/ExploreMapPage.js?v=3";
import { ProjectsPage } from "./pages/ProjectsPage.js?v=2";
import { CitizenHubPage } from "./pages/CitizenHubPage.js?v=2";
import { AdminDashboardPage } from "./pages/AdminDashboardPage.js?v=2";

const { useEffect, useState } = window.React;

const VALID_PAGES = new Set(["home", "map", "report", "projects", "citizen", "admin"]);

function readHashPage() {
  const raw = (window.location.hash || "#/home").replace(/^#\/?/, "").split("?")[0].trim().toLowerCase();
  return VALID_PAGES.has(raw) ? raw : "home";
}

function App() {
  const [page, setPage] = useState(readHashPage);
  const [lang, setLang] = useState(() => (localStorage.getItem("jansetu_lang") === "hi" ? "hi" : "en"));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState(null);
  const [systemStatus, setSystemStatus] = useState(null);
  const [categories, setCategories] = useState([]);
  const [reports, setReports] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [proposalsData, setProposalsData] = useState({ proposals: [], total_votes: 0 });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [inspectedReport, setInspectedReport] = useState(null);

  async function refreshAll() {
    try {
      const [statusRes, meRes, catRes, repRes, cluRes, propRes] = await Promise.all([
        apiFetch("/api/system-status"),
        apiFetch("/api/auth/me"),
        apiFetch("/api/categories"),
        apiFetch("/api/reports"),
        apiFetch("/api/clusters"),
        apiFetch("/api/proposals"),
      ]);
      setSystemStatus(statusRes);
      setUser(meRes.user || null);
      setCategories(catRes.categories || []);
      setReports(repRes.reports || []);
      setClusters(cluRes.clusters || []);
      setProposalsData(propRes || { proposals: [], total_votes: 0 });
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshAll();
    const onHashChange = () => setPage(readHashPage());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  function navigate(target) {
    const next = VALID_PAGES.has(target) ? target : "home";
    setMobileMenuOpen(false);
    if (window.location.hash !== `#/${next}`) {
      window.location.hash = `#/${next}`;
    } else {
      setPage(next);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function handleLanguageSwitch(nextLang) {
    const clean = nextLang === "hi" ? "hi" : "en";
    setLang(clean);
    localStorage.setItem("jansetu_lang", clean);
    document.documentElement.lang = clean;
  }

  async function handleInspectReport(reportId) {
    try {
      const res = await apiFetch(`/api/reports/${reportId}`);
      setInspectedReport(res.report);
    } catch (err) {
      setLoadError(err.message);
    }
  }

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    await refreshAll();
  }

  const copy = COPY[lang] || COPY.en;
  const navItems = [
    ["home", copy.nav.home],
    ["map", copy.nav.map],
    ["report", copy.nav.reportCta],
    ["projects", copy.nav.projects],
    ["citizen", copy.nav.citizen],
    ["admin", copy.nav.admin],
  ];

  return html`
    <div className="min-h-screen flex flex-col bg-ivory-100 text-[#18211D]">
      <!-- Institutional Civic Utility Strip -->
      <div className="bg-forest-950 text-ivory-100 text-[11px] border-b border-forest-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
            <span>REIMAGINE 2026 Prototype · Team ecorithm · Seeded ward data labelled as demonstration</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-emerald-200 font-medium">
              ${systemStatus?.ai_mode === "live_gemini" ? "AI: Live Gemini" : "AI: Deterministic Demo"}
            </span>
            <div className="inline-flex border border-forest-700 rounded overflow-hidden" role="group" aria-label="Language switcher">
              <button
                type="button"
                onClick=${() => handleLanguageSwitch("en")}
                className=${`px-2 py-0.5 text-[11px] font-semibold ${lang === "en" ? "bg-white text-forest-950" : "text-ivory-200 hover:bg-forest-800"}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick=${() => handleLanguageSwitch("hi")}
                className=${`px-2 py-0.5 text-[11px] font-semibold ${lang === "hi" ? "bg-white text-forest-950" : "text-ivory-200 hover:bg-forest-800"}`}
              >
                हिंदी
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Primary Header -->
      <header className="sticky top-0 z-40 bg-white border-b border-ivory-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick=${() => navigate("home")}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <${BrandLogo} />
            <div>
              <span className="block text-base font-extrabold tracking-tight text-forest-950 leading-none">
                JanSetu <span className="text-forest-700">AI</span>
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-0.5">
                ${copy.brandSub}
              </span>
            </div>
          </button>

          <nav className="hidden xl:flex items-center gap-0.5" aria-label="Primary Navigation">
            ${navItems.map(
              ([key, label]) => html`
                <button
                  key=${key}
                  type="button"
                  onClick=${() => navigate(key)}
                  className=${`px-2.5 py-1.5 rounded text-[13px] font-medium whitespace-nowrap transition-colors ${
                    page === key
                      ? "bg-forest-50 text-forest-900 font-semibold border border-forest-100"
                      : "text-stone-700 hover:bg-ivory-100 hover:text-forest-950"
                  }`}
                >
                  ${label}
                </button>
              `
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            ${user
              ? html`
                  <div className="hidden sm:flex items-center gap-2">
                    <span title=${`${user.full_name} (${user.role})`} className="text-xs font-medium text-stone-700 bg-ivory-100 border border-ivory-300 px-2.5 py-1 rounded max-w-[175px] truncate whitespace-nowrap">
                      ${user.full_name.split(" (")[0]} · ${user.role}
                    </span>
                    <button
                      type="button"
                      onClick=${handleLogout}
                      className="px-3 py-1.5 text-xs font-semibold border border-ivory-300 rounded hover:bg-ivory-100 whitespace-nowrap shrink-0"
                    >
                      Sign Out
                    </button>
                  </div>
                `
              : html`
                  <button
                    type="button"
                    onClick=${() => setShowAuthModal(true)}
                    className="px-3.5 py-1.5 text-xs font-semibold border border-forest-900 text-forest-900 rounded hover:bg-ivory-100 whitespace-nowrap shrink-0"
                  >
                    ${copy.nav.signIn}
                  </button>
                `}

            <button
              type="button"
              onClick=${() => setMobileMenuOpen((prev) => !prev)}
              className="xl:hidden p-2 rounded border border-ivory-300 text-forest-950"
              aria-label="Toggle navigation menu"
              aria-expanded=${mobileMenuOpen}
            >
              ☰
            </button>
          </div>
        </div>

        ${mobileMenuOpen &&
        html`
          <div className="xl:hidden border-t border-ivory-200 bg-white px-4 py-3 space-y-1">
            ${navItems.map(
              ([key, label]) => html`
                <button
                  key=${key}
                  type="button"
                  onClick=${() => navigate(key)}
                  className=${`block w-full text-left px-3 py-2 rounded text-sm font-medium ${
                    page === key ? "bg-forest-50 text-forest-900 font-semibold" : "text-stone-700"
                  }`}
                >
                  ${label}
                </button>
              `
            )}
            <div className="pt-2 border-t border-ivory-200">
              ${user
                ? html`<button type="button" onClick=${handleLogout} className="w-full text-left px-3 py-2 text-xs font-semibold text-red-800">Sign Out (${user.full_name})</button>`
                : html`<button type="button" onClick=${() => { setMobileMenuOpen(false); setShowAuthModal(true); }} className="w-full text-left px-3 py-2 text-xs font-semibold text-forest-900">${copy.nav.signIn}</button>`}
            </div>
          </div>
        `}
      </header>

      <!-- Main Content -->
      <main className="flex-1">
        ${loadError &&
        html`
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-sm rounded">${loadError}</div>
          </div>
        `}

        ${loading
          ? html`<div className="max-w-7xl mx-auto px-4 py-12 text-sm text-stone-600">Loading JanSetu AI civic ledger...</div>`
          : html`
              ${page === "home" &&
              html`<${LandingPage}
                lang=${lang}
                reports=${reports}
                clusters=${clusters}
                proposals=${proposalsData.proposals || []}
                systemStatus=${systemStatus}
                onNavigate=${navigate}
                onInspectReport=${handleInspectReport}
              />`}

              ${page === "map" &&
              html`<${ExploreMapPage}
                categories=${categories}
                reports=${reports}
                clusters=${clusters}
                proposals=${proposalsData.proposals || []}
                onInspectReport=${handleInspectReport}
                onNavigate=${navigate}
              />`}

              ${page === "report" &&
              html`<${ReportPage}
                categories=${categories}
                onReportCreated=${() => refreshAll()}
                onInspectReport=${handleInspectReport}
                onNavigate=${navigate}
              />`}

              ${page === "projects" &&
              html`<${ProjectsPage}
                proposalsData=${proposalsData}
                onRefresh=${refreshAll}
                user=${user}
              />`}

              ${page === "citizen" &&
              html`<${CitizenHubPage}
                user=${user}
                categories=${categories}
                onOpenAuth=${() => setShowAuthModal(true)}
                onNavigate=${navigate}
                onInspectReport=${handleInspectReport}
              />`}

              ${page === "admin" &&
              html`<${AdminDashboardPage}
                user=${user}
                reports=${reports}
                clusters=${clusters}
                proposals=${proposalsData.proposals || []}
                onOpenAuth=${() => setShowAuthModal(true)}
                onInspectReport=${handleInspectReport}
                onRefreshAll=${refreshAll}
              />`}
            `}
      </main>

      <!-- Footer -->
      <footer className="bg-forest-950 text-ivory-200 border-t border-forest-800 py-7 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold text-white text-sm">JanSetu AI — Civic Climate Equity & Urban Nature Restoration</p>
            <p className="text-ivory-300 mt-1">
              Distinguishes citizen submissions and municipal audit trails from AI-generated triage and Climate Equity estimates.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 font-semibold">
            <button type="button" onClick=${() => navigate("map")} className="hover:text-white">GIS Explorer</button>
            <button type="button" onClick=${() => navigate("report")} className="hover:text-white">Submit Report</button>
            <button type="button" onClick=${() => navigate("projects")} className="hover:text-white">Participatory Vote</button>
            <button type="button" onClick=${() => navigate("admin")} className="hover:text-white">Planner Console</button>
          </div>
        </div>
      </footer>

      ${showAuthModal &&
      html`<${AuthModal}
        onClose=${() => setShowAuthModal(false)}
        onAuthSuccess=${async () => { await refreshAll(); }}
      />`}

      ${inspectedReport &&
      html`<${ReportInspectorModal}
        report=${inspectedReport}
        onClose=${() => setInspectedReport(null)}
        onSupportUpdated=${refreshAll}
        onNavigate=${navigate}
      />`}
    </div>
  `;
}

const rootEl = document.getElementById("root");
window.ReactDOM.createRoot(rootEl).render(html`<${App} />`);
