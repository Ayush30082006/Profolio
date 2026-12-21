// Form validation rules shared by the sign-up form and the resume editor.
// Each rule returns an error message, or "" when the value is fine. Empty optional fields are fine.

export const rules = {
  required: (label) => (v) => (String(v ?? "").trim() ? "" : `${label} is required.`),
  name: (v) => {
    const t = (v || "").trim();
    if (!t) return "Enter your name.";
    if (t.length > 120) return "Name is too long.";
    if (/https?:|<|>/i.test(t)) return "Enter your real name.";
    return "";
  },
  email: (v) => (!v?.trim() ? "" : /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v.trim()) ? "" : "Enter a valid email, like name@example.com."),
  emailRequired: (v) => (!v?.trim() ? "Enter your email address." : rules.email(v)),
  password: (v) => {
    if (!v) return "Choose a password.";
    if (v.length < 8) return "Use at least 8 characters.";
    if (!/[a-z]/i.test(v) || !/\d/.test(v)) return "Use both letters and numbers.";
    return "";
  },
  phone: (v) => (!v?.trim() ? "" : /^\+?[\d\s\-()]{7,20}$/.test(v.trim()) && (v.match(/\d/g) || []).length >= 7 ? "" : "Enter a valid phone number, like +91 98765 43210."),
  url: (v) => (!v?.trim() ? "" : /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v.trim()) ? "" : "Enter a web address, like github.com/your-name."),
  linkedin: (v) => (rules.url(v) || (!v?.trim() || /linkedin\.com\//i.test(v) ? "" : "This should be a linkedin.com address.")),
  github: (v) => (rules.url(v) || (!v?.trim() || /github\.com\//i.test(v) ? "" : "This should be a github.com address.")),
  year: (v) => (!v?.trim() ? "" : /^(\w{3,9}\.?\s)?(19|20)\d{2}$|^present$|^current$/i.test(v.trim()) ? "" : "Use a year like 2025 or “Jun 2025”, or “Present”."),
  score: (v) => (!v?.trim() || v.trim().length <= 30 ? "" : "Keep this short, like “CGPA 8.7” or “92%”."),
};

// Validate the whole resume; returns { "path.to.field": "message" }.
export function validateResume(d) {
  const e = {};
  const put = (k, msg) => { if (msg) e[k] = msg; };
  put("personal.email", rules.email(d.personal.email));
  put("personal.phone", rules.phone(d.personal.phone));
  put("personal.linkedin", rules.linkedin(d.personal.linkedin));
  put("personal.github", rules.github(d.personal.github));
  put("personal.website", rules.url(d.personal.website));
  d.education.forEach((x, i) => {
    put(`education.${i}.start`, rules.year(x.start));
    put(`education.${i}.end`, rules.year(x.end));
    put(`education.${i}.score`, rules.score(x.score));
  });
  d.experience.forEach((x, i) => {
    put(`experience.${i}.start`, rules.year(x.start));
    put(`experience.${i}.end`, rules.year(x.end));
  });
  d.projects.forEach((x, i) => put(`projects.${i}.link`, rules.url(x.link)));
  return e;
}
