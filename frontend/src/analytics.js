// Consent-based, first-party analytics. Nothing is sent until the visitor accepts.
const CONSENT_KEY = "consent_v1";
const SESSION_KEY = "analytics_id";

export function getConsent() {
  try { return JSON.parse(localStorage.getItem(CONSENT_KEY)); } catch { return null; }
}

export function setConsent(analytics) {
  localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics, at: new Date().toISOString() }));
  if (!analytics) localStorage.removeItem(SESSION_KEY); // withdraw: forget the random id
  window.dispatchEvent(new Event("consentchange"));
}

function anonymousId() {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function track(event = "pageview", path = window.location.pathname) {
  if (!getConsent()?.analytics) return;
  const body = JSON.stringify({ event, path, referrer: event === "pageview" ? document.referrer : "", session: anonymousId() });
  fetch("/api/analytics/event", {
    method: "POST", keepalive: true, credentials: "omit",
    headers: { "Content-Type": "application/json", "X-Requested-With": "fetch" }, body,
  }).catch(() => {});
}
