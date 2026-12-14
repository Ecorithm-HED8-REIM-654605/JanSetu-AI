// JanSetu AI — REST API client & bilingual UI copy

export const html = window.htm.bind(window.React.createElement);

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = (data && (data.detail || data.message)) || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const COPY = {
  en: {
    brandSub: "Civic Climate Equity",
    nav: {
      home: "Home",
      how: "How It Works",
      map: "Explore Map",
      projects: "Community Projects",
      citizen: "Citizen Hub",
      admin: "Planner Console",
      about: "About",
      reportCta: "Report an Issue",
      signIn: "Sign In",
    },
    hero: {
      eyebrow: "REIMAGINE 2026 · Track 04 RE:CITY · Team ecorithm",
      headline: "Your City. Your Voice. A Greener Future.",
      subtext:
        "Turn local environmental concerns into meaningful climate action. Report issues, discover community priorities and help shape greener neighbourhoods with JanSetu AI.",
      ctaPrimary: "Report an Issue",
      ctaSecondary: "Explore Community Map",
    },
  },
  hi: {
    brandSub: "नागरिक जलवायु समता मंच",
    nav: {
      home: "मुख्य पृष्ठ",
      how: "कैसे काम करता है",
      map: "मानचित्र देखें",
      projects: "सामुदायिक परियोजनाएँ",
      citizen: "नागरिक डैशबोर्ड",
      admin: "नियोजन कंसोल",
      about: "परिचय",
      reportCta: "समस्या दर्ज करें",
      signIn: "लॉग इन",
    },
    hero: {
      eyebrow: "REIMAGINE 2026 · ट्रैक 04 RE:CITY · टीम ecorithm",
      headline: "आपका शहर। आपकी आवाज़। एक हरित भविष्य।",
      subtext:
        "अपने मोहल्ले की पर्यावरणीय समस्याओं को पारदर्शी जलवायु कार्रवाई में बदलें। जनसेतु AI के साथ समस्या दर्ज करें, प्राथमिकताएँ समझें और हरित परियोजनाओं पर मतदान करें।",
      ctaPrimary: "समस्या दर्ज करें",
      ctaSecondary: "सामुदायिक मानचित्र देखें",
    },
  },
};

export const WORKFLOW_STATUSES = [
  "Submitted",
  "Under Review",
  "Clustered",
  "Prioritized",
  "Restoration Proposed",
  "In Progress",
  "Resolved",
];
