// Analytics dashboard for the site owner. Data is anonymous and consent-based.
// It opens on the computer running the server, or anywhere with STATS_KEY from backend/.env.
import { ArrowLeft } from "@phosphor-icons/react";
import { Ic } from "../components/Icon.jsx";
import { useEffect, useState } from "react";
import { api } from "../api.js";
import Footer from "../components/Footer.jsx";
import { Handoff, StatsSkeleton } from "../components/Skeleton.jsx";
import { Link } from "../router.jsx";

const EVENT_NAMES = {
  pageview: "Page views", resume_created: "Resumes started",
  resume_generated: "AI generations", jd_analyzed: "Job descriptions analysed", pdf_downloaded: "PDFs downloaded",
  template_chosen: "Templates picked on the home page", photo_added: "Photos added",
};

const KEY = "profolio.statsKey";

export default function StatsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [key, setKey] = useState(() => { try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; } });
  const [typed, setTyped] = useState("");

  useEffect(() => {
    setData(null);
    setError(null);
    api.analyticsSummary(days, key).then(setData).catch((e) => setError(e));
  }, [days, key]);

  function useKey(e) {
    e.preventDefault();
    try { sessionStorage.setItem(KEY, typed); } catch { /* storage blocked */ }
    setKey(typed);
  }

  const max = Math.max(1, ...(data?.daily || []).map((d) => d.views));

  return (
    <div className="public-page">
      <header className="topbar contained">
        <Link to="/" className="brand"><span className="logo" aria-hidden="true">P</span> ProFolio</Link>
        <div className="spacer" />
        <Link to="/" className="btn"><Ic i={ArrowLeft} /> Back to ProFolio</Link>
      </header>
      <main className="dash" id="main">
        <div className="dash-head">
          <div>
            <h1 className="page-title">Analytics</h1>
            <p className="muted">Anonymous counts from visitors who allowed analytics. No IP addresses are stored.</p>
          </div>
          <label className="inline-label">Period
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={180}>Last 180 days</option>
            </select>
          </label>
        </div>

        {error?.status === 403 ? (
            <form className="card stats-key" onSubmit={useKey}>
              <p role="alert"><b>Owner only.</b> {error.message}</p>
              <label htmlFor="stats-key">Stats key
                <input id="stats-key" type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
              </label>
              <button className="btn primary" disabled={!typed}>Open analytics</button>
            </form>
          )
          : error ? <div className="error" role="alert"><b>Error:</b> {error.message}</div>
          : (
            <Handoff ready={!!data} skeleton={<StatsSkeleton tiles={Object.keys(EVENT_NAMES).length + 1} />}>
              {data && <>
              <div className="stat-tiles">
                <div className="card stat"><span className="muted small">Page views</span><b>{data.pageviews}</b></div>
                <div className="card stat"><span className="muted small">Unique visitors</span><b>{data.visitors}</b></div>
                {Object.entries(EVENT_NAMES).filter(([k]) => k !== "pageview").map(([k, label]) => (
                  <div className="card stat" key={k}><span className="muted small">{label}</span><b>{data.events[k] || 0}</b></div>
                ))}
              </div>

              <section className="card stat-section">
                <h2>Page views per day</h2>
                {data.daily.length === 0 ? <p className="muted">No visits recorded yet.</p> : (
                  <ul className="bars">
                    {data.daily.map((d) => (
                      <li key={d.date}>
                        <span className="bar-label">{d.date}</span>
                        <span className="bar" style={{ "--w": `${(d.views / max) * 100}%` }} />
                        <span className="bar-value">{d.views}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <div className="stat-grid">
                <section className="card stat-section">
                  <h2>Top pages</h2>
                  <table><thead><tr><th>Page</th><th>Views</th></tr></thead>
                    <tbody>{data.top_pages.map((p) => <tr key={p.path}><td><code>{p.path}</code></td><td>{p.views}</td></tr>)}</tbody></table>
                </section>
                <section className="card stat-section">
                  <h2>Referring websites</h2>
                  {data.referrers.length === 0 ? <p className="muted">None yet (direct visits only).</p> : (
                    <table><thead><tr><th>Website</th><th>Views</th></tr></thead>
                      <tbody>{data.referrers.map((r) => <tr key={r.host}><td>{r.host}</td><td>{r.views}</td></tr>)}</tbody></table>
                  )}
                </section>
                <section className="card stat-section">
                  <h2>Devices</h2>
                  <table><thead><tr><th>Device</th><th>Views</th></tr></thead>
                    <tbody>{Object.entries(data.devices).map(([d, v]) => <tr key={d}><td>{d}</td><td>{v}</td></tr>)}</tbody></table>
                </section>
              </div>
              </>}
            </Handoff>
          )}
      </main>
      <Footer />
    </div>
  );
}
