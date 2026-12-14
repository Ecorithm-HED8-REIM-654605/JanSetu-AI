// Sign In & Citizen Registration Modal

import { html, apiFetch } from "../api.js";

const { useState } = window.React;

export function AuthModal({ onClose, onAuthSuccess }) {
  const [mode, setMode] = useState("login"); // 'login' | 'register'
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [wardName, setWardName] = useState("Ward 21E — Laxmi Nagar");
  const [preferredLang, setPreferredLang] = useState("en");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              full_name: fullName,
              email,
              password,
              ward_name: wardName,
              preferred_language: preferredLang,
            };
      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      onAuthSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail, demoPass) {
    setMode("login");
    setEmail(demoEmail);
    setPassword(demoPass);
    setError("");
  }

  return html`
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div className="bg-white border border-ivory-300 rounded-lg max-w-md w-full p-6 shadow-xl">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-forest-950">
              ${mode === "login" ? "Sign in to JanSetu AI" : "Create Citizen Account"}
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">Track your reports, vote in participatory proposals, or access planner tools.</p>
          </div>
          <button type="button" onClick=${onClose} className="text-stone-500 hover:text-stone-900 px-2 py-1 text-sm font-bold" aria-label="Close sign in dialog">✕</button>
        </div>

        <div className="flex gap-2 mb-4 border-b border-ivory-200 pb-3">
          <button
            type="button"
            onClick=${() => { setMode("login"); setError(""); }}
            className=${`flex-1 py-1.5 text-xs font-semibold rounded border ${mode === "login" ? "bg-forest-900 text-white border-forest-900" : "bg-ivory-50 text-stone-700 border-ivory-300"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick=${() => { setMode("register"); setError(""); }}
            className=${`flex-1 py-1.5 text-xs font-semibold rounded border ${mode === "register" ? "bg-forest-900 text-white border-forest-900" : "bg-ivory-50 text-stone-700 border-ivory-300"}`}
          >
            Register Citizen
          </button>
        </div>

        ${error && html`<div className="mb-3 p-2.5 text-xs bg-red-50 text-red-900 border border-red-200 rounded">${error}</div>`}

        <form onSubmit=${handleSubmit} className="space-y-3">
          ${mode === "register" &&
          html`
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
              <input type="text" required value=${fullName} onInput=${(e) => setFullName(e.target.value)} className="w-full px-3 py-2 text-sm border border-ivory-300 rounded bg-ivory-50" placeholder="e.g., Priya Sharma" />
            </div>
          `}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Email</label>
            <input type="email" required value=${email} onInput=${(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-ivory-300 rounded bg-ivory-50" placeholder="name@example.com" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
            <input type="password" required minLength="8" value=${password} onInput=${(e) => setPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-ivory-300 rounded bg-ivory-50" placeholder="Minimum 8 characters" />
          </div>
          ${mode === "register" &&
          html`
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Ward / Locality</label>
                <input type="text" value=${wardName} onInput=${(e) => setWardName(e.target.value)} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Language</label>
                <select value=${preferredLang} onChange=${(e) => setPreferredLang(e.target.value)} className="w-full px-3 py-2 text-xs border border-ivory-300 rounded bg-ivory-50">
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </div>
          `}
          <button type="submit" disabled=${loading} className="w-full py-2.5 bg-forest-900 hover:bg-forest-800 text-white text-sm font-semibold rounded disabled:opacity-60">
            ${loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-ivory-200">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-2">Prototype Demo Credentials</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick=${() => fillDemo("citizen@jansetu.demo", "CitizenDemo2026!")} className="text-left p-2 rounded border border-ivory-300 bg-ivory-50 hover:bg-ivory-200 text-xs">
              <strong className="block text-forest-900">Citizen Demo</strong>
              <span className="text-[11px] text-stone-600">citizen@jansetu.demo</span>
            </button>
            <button type="button" onClick=${() => fillDemo("planner@jansetu.demo", "PlannerDemo2026!")} className="text-left p-2 rounded border border-ivory-300 bg-ivory-50 hover:bg-ivory-200 text-xs">
              <strong className="block text-forest-900">Planner / Admin</strong>
              <span className="text-[11px] text-stone-600">planner@jansetu.demo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
