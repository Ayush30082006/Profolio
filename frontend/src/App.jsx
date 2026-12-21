import { useEffect, useState } from "react";
import { track } from "./analytics.js";
import { api } from "./api.js";
import CookieBanner from "./components/CookieBanner.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Editor from "./pages/Editor.jsx";
import Landing from "./pages/Landing.jsx";
import { NotFoundPage, PrivacyPage, TermsPage } from "./pages/LegalPages.jsx";
import StatsPage from "./pages/StatsPage.jsx";
import { navigate, usePath } from "./router.jsx";
import { store } from "./store.js";
import { expandTo, swipeBack } from "./reveal.js";
import { scribbleTo } from "./scribble.js";

const SITE = "ProFolio";
const META = {
  "/": ["ProFolio — free resume builder for students", "Turn your education, projects and skills into a clean one-page resume, match it to a job posting and download a PDF. Free, no sign-up, and it never adds skills you don’t have."],
  "/build": [`Build your resume — ${SITE}`, "Type your details, pick a template and download a one-page PDF. No sign-up."],
  "/privacy": [`Privacy Policy — ${SITE}`, "What data ProFolio collects, why, how long we keep it, and your rights."],
  "/terms": [`Terms and Conditions — ${SITE}`, "The rules for using ProFolio, including your responsibilities for resume content."],
  "/stats": [`Analytics — ${SITE}`, "Anonymous usage statistics."],
};

// Keep <title>, description and canonical in step with the current page.
function usePageMeta(path, known) {
  useEffect(() => {
    const [title, desc] = known ? META[path] : [`Page not found — ${SITE}`, "This page does not exist."];
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", desc);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(path, canonical.href).href;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) { robots = document.createElement("meta"); robots.name = "robots"; document.head.appendChild(robots); }
    robots.content = known && path !== "/stats" ? "index, follow" : "noindex";
  }, [path, known]);
}

// No accounts: "/" is the landing page and "/build" is the builder. Resumes are kept in this browser.
export default function App() {
  const path = usePath();
  const known = path in META;
  // on /build: the editor straight away for a first visit, the list when something is already saved
  const [view, setView] = useState(() => (store.count() ? { name: "list" } : { name: "editor", key: 0 }));
  const [engine, setEngine] = useState("");

  usePageMeta(path, known);
  useEffect(() => { track("pageview", path); }, [path]);
  useEffect(() => {
    api.health().then((h) => setEngine(h.ai_engine)).catch(() => setEngine("Backend offline"));
  }, []);

  // into the editor (new, saved or sample resume): a green scribble covers the screen, then reveals it.
  // From a "Use <template>" button on the landing page, the button glides to the middle and the editor opens out of it.
  const openEditor = (id, preset, from) => {
    const go = () => {
      setView({ name: "editor", id, preset, key: Date.now() });
      navigate("/build");
      window.scrollTo(0, 0);
    };
    return from instanceof Element ? expandTo(from, go) : scribbleTo(go);
  };
  const openList = (from) => {
    const go = () => { setView({ name: "list" }); navigate("/build"); window.scrollTo(0, 0); };
    return from instanceof Element ? expandTo(from, go) : go();
  };

  let page;
  if (!known) page = <NotFoundPage />;
  else if (path === "/privacy") page = <PrivacyPage />;
  else if (path === "/terms") page = <TermsPage />;
  else if (path === "/stats") page = <StatsPage />;
  else if (path === "/") page = <Landing onStart={(preset, from) => openEditor(undefined, preset, from)} onOpenList={openList} />;
  else if (view.name === "editor")
    page = (
      <Editor key={view.key} resumeId={view.id} preset={view.preset} engine={engine}
        onBack={() => swipeBack(() => { setView({ name: "list" }); window.scrollTo(0, 0); })} onSaved={(id) => setView((v) => ({ ...v, id }))} />
    );
  // Home from My resumes: the page pans off to the right and the landing page slides in behind it
  else page = <Dashboard onOpen={openEditor} onHome={() => swipeBack(() => { navigate("/"); window.scrollTo(0, 0); })} />;

  return (
    <>
      {page}
      <CookieBanner />
    </>
  );
}
