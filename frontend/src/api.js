// Fetch wrapper for the FastAPI backend. There are no accounts: the server only runs the AI
// and makes the PDF; the resume itself is kept in this browser (see store.js).

// Remove what older versions (with accounts) kept in localStorage.
try { localStorage.removeItem("resume_token"); localStorage.removeItem("resume_user"); } catch { /* storage blocked */ }

async function request(method, path, body, { raw = false, headers: extra = {}, signal } = {}) {
  const headers = { "X-Requested-With": "fetch", ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(path, { method, headers, credentials: "omit", signal, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) {
    if (e?.name === "AbortError") throw e;   // stopped on purpose: the caller says so, quietly
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const j = await res.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail))
        msg = j.detail.map((d) => `${d.loc?.slice(-1)[0] ?? ""}: ${d.msg.replace(/^Value error, /, "")}`.replace(/^: /, "")).join("; ");
    } catch { /* not JSON */ }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  if (raw) return res;
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  health: () => request("GET", "/api/health"),
  sample: (polished = false) => request("GET", `/api/sample${polished ? "?polished=true" : ""}`),
  // AI calls take an AbortSignal so the student can stop them
  improve: (b, signal) => request("POST", "/api/ai/improve", b, { signal }),
  summary: (b, signal) => request("POST", "/api/ai/summary", b, { signal }),
  analyze: (b, signal) => request("POST", "/api/ai/analyze-jd", b, { signal }),
  generate: (b, signal) => request("POST", "/api/ai/generate", b, { signal }),
  analyticsSummary: (days = 30, key = "") => request("GET", `/api/analytics/summary?days=${days}`, undefined, { headers: key ? { "X-Stats-Key": key } : {} }),
  /** Download the resume as "pdf", "png" or "jpg" (the images are made from the same PDF on the server). */
  async download(data, design, format = "pdf") {
    const path = format === "pdf" ? "/api/pdf" : `/api/image?format=${format}`;
    const res = await request("POST", path, { data, design }, { raw: true });
    const blob = await res.blob();
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") || "")?.[1] || `Resume.${format}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
};

export const SECTION_TITLES = {
  summary: "Professional Summary",
  education: "Education",
  skills: "Technical Skills",
  experience: "Experience",
  projects: "Projects",
  certifications: "Certifications",
  achievements: "Achievements",
  extracurricular: "Extracurricular Activities",
};

export const emptyResume = () => ({
  personal: { name: "", email: "", phone: "", location: "", linkedin: "", github: "", website: "", photo: "" },
  target_role: "",
  career_interests: "",
  summary: "",
  education: [{ institution: "", degree: "", field: "", start: "", end: "", score: "" }],
  skills: [
    { category: "Languages", items: [] },
    { category: "Frameworks & Tools", items: [] },
  ],
  projects: [{ title: "", tech: "", link: "", bullets: [""] }],
  experience: [],
  certifications: [],
  achievements: [],
  extracurricular: [],
});

// The template picked on the landing page ("Use this template") starts the first new resume.
export function startDesign() {
  const d = defaultDesign();
  try {
    const t = JSON.parse(sessionStorage.getItem("profolio.template") || "null");
    if (t?.id) Object.assign(d, { template: t.id, accent: t.accent });
  } catch { /* storage blocked */ }
  return d;
}

export const defaultDesign = () => ({
  template: "classic",
  font: "sans",
  font_size: 10.5,
  weight: 400,
  accent: "#1f4e79",
  section_order: Object.keys(SECTION_TITLES),
  hidden_sections: [],
});
