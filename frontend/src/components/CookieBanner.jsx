// Cookie / storage consent. The login cookie is strictly necessary and always on;
// analytics only run after the visitor says yes. Accept and Reject are equally easy.
import { useEffect, useState } from "react";
import { getConsent, setConsent, track } from "../analytics.js";
import { Link } from "../router.jsx";

export function openCookieSettings() {
  window.dispatchEvent(new Event("opencookies"));
}

export default function CookieBanner() {
  const [open, setOpen] = useState(() => getConsent() === null);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("opencookies", show);
    return () => window.removeEventListener("opencookies", show);
  }, []);
  if (!open) return null;

  const choose = (analytics) => {
    setConsent(analytics);
    setOpen(false);
    if (analytics) track("pageview");
  };
  const current = getConsent();

  return (
    <section className="cookie-banner" role="dialog" aria-modal="false" aria-labelledby="cookie-title" aria-describedby="cookie-text">
      <h2 id="cookie-title">Cookies and privacy</h2>
      <p id="cookie-text">
        We use one essential cookie to keep you logged in. With your permission, we also count page visits anonymously,
        without IP addresses or third-party trackers, to improve the app. Read our <Link to="/privacy">Privacy Policy</Link>.
        {current && <> Current choice: <b>{current.analytics ? "analytics allowed" : "essential only"}</b>.</>}
      </p>
      <div className="row">
        <button className="btn" onClick={() => choose(false)}>Essential only</button>
        <button className="btn" onClick={() => choose(true)}>Allow analytics</button>
      </div>
    </section>
  );
}
