import { ArrowCounterClockwise, ArrowLeft, ArrowsIn, CheckCircle, Circle, IdentificationCard, Info, MagnifyingGlassMinus, MagnifyingGlassPlus, PaintBrush, PencilSimple, Sparkle, Stop, Target, WarningCircle, X } from "@phosphor-icons/react";
import { Ic } from "../components/Icon.jsx";
import { useEffect, useRef, useState } from "react";
import { track } from "../analytics.js";
import { api, defaultDesign, emptyResume, startDesign } from "../api.js";
import { store } from "../store.js";
import { templateById } from "../templates.js";
import { validateResume } from "../validate.js";
import DesignPanel from "../components/DesignPanel.jsx";
import DownloadMenu from "../components/DownloadMenu.jsx";
import { FLOW } from "../components/FlowChart.jsx";
import { Ring } from "../components/Loaders.jsx";
import DetailsForm from "../components/Forms.jsx";
import JobPanel from "../components/JobPanel.jsx";
import ResumePreview from "../components/ResumePreview.jsx";
import ThemeSwitch, { useTheme } from "../components/ThemeSwitch.jsx";

// The three panels of the liquid-glass card.
const PANELS = [
  { id: "details", label: "Details", icon: IdentificationCard },
  { id: "job", label: "Job match", icon: Target },
  { id: "design", label: "Design", icon: PaintBrush },
];

const ZOOMS = [0.5, 0.75, 0.9, 1, 1.25, 1.5, 2];

// How many sections of the resume have something in them (the Details badge).
function filledSections(d) {
  return [
    d.personal.name, d.summary, d.education.some((e) => e.institution), d.skills.some((g) => g.items.length),
    d.projects.some((p) => p.title), d.experience.some((x) => x.role), d.certifications.some((c) => c.name),
    d.achievements.some(Boolean), d.extracurricular.some(Boolean),
  ].filter(Boolean).length;
}

// Fill in any missing keys, in every list item too, so older, partial or AI-made data never crashes the editor.
const ITEM = {
  education: { institution: "", degree: "", field: "", start: "", end: "", score: "" },
  skills: { category: "", items: [] },
  projects: { title: "", tech: "", link: "", bullets: [] },
  experience: { role: "", organization: "", start: "", end: "", bullets: [] },
  certifications: { name: "", issuer: "", year: "" },
};
const list = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (v == null ? "" : String(v));
function normalise(d) {
  const e = emptyResume();
  d = d && typeof d === "object" ? d : {};
  const out = { ...e, ...d, personal: { ...e.personal, ...(d.personal || {}) } };
  for (const k of Object.keys(out.personal)) out.personal[k] = str(out.personal[k]);
  for (const k of ["target_role", "career_interests", "summary"]) out[k] = str(out[k]);
  for (const [k, blank] of Object.entries(ITEM)) {
    out[k] = list(d[k] ?? e[k]).filter((x) => x && typeof x === "object").map((x) => {
      const item = { ...blank, ...x };
      for (const f of Object.keys(blank)) item[f] = Array.isArray(blank[f]) ? list(item[f]).map(str) : str(item[f]);
      return item;
    });
  }
  for (const k of ["achievements", "extracurricular"]) out[k] = list(d[k]).map(str);
  return out;
}

export default function Editor({ resumeId, preset, engine, onBack, onSaved }) {
  const [id, setId] = useState(resumeId);
  const [title, setTitle] = useState(preset?.title || "My Resume");
  const [data, setDataRaw] = useState(() => normalise(preset?.data || emptyResume()));
  const [design, setDesignRaw] = useState(() => (resumeId ? defaultDesign() : startDesign()));
  const [jd, setJdRaw] = useState(preset?.job_description || "");
  const [analysis, setAnalysis] = useState(null);
  const [tab, setTab] = useState("details");
  const [dirty, setDirty] = useState(!resumeId && !!preset); // a new blank resume is saved once you type
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState("");   // which AI job is running ("" = none)
  const [pdfBusy, setPdfBusy] = useState("");   // the format being downloaded
  const [toast, setToast] = useState(null);
  const [gen, setGen] = useState(null); // generation modal state
  const [undo, setUndo] = useState(null);
  const [zoom, setZoom] = useState(1);   // 1 = the page fits the preview column
  const [pages, setPages] = useState(1);
  const titleRef = useRef(null);
  const toastTimer = useRef();
  const modalRef = useRef(null);
  const openerRef = useRef(null);
  const [showErrors, setShowErrors] = useState(false);
  const [theme, toggleTheme] = useTheme();

  const errors = validateResume(data);
  const setData = (d) => { setDataRaw(d); setDirty(true); };
  const setDesign = (d) => { setDesignRaw(d); setDirty(true); };
  const setJd = (j) => { setJdRaw(j); setDirty(true); };

  const notify = (msg, kind = "info", detail = []) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, kind, detail });
    toastTimer.current = setTimeout(() => setToast(null), kind === "error" ? 7000 : 5000);
  };

  // Generation dialog: move focus into it, keep Tab inside it, close with Escape once it has finished,
  // and give focus back to the button that opened it.
  const genOpen = !!gen;
  const genRunning = !!gen?.running;
  const closeGen = () => setGen(null);
  useEffect(() => {
    if (!genOpen) return;
    return () => {
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [genOpen]);
  useEffect(() => {
    if (!genOpen) return;
    const modal = modalRef.current;
    (genRunning ? modal?.querySelector(".ai-stop") || modal : modal?.querySelector(".btn.primary") || modal)?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); if (genRunning) stopGenerate(); else closeGen(); return; }
      if (e.key !== "Tab" || !modal) return;
      const items = [...modal.querySelectorAll("button:not(:disabled), a[href], input, select, textarea, [tabindex='0']")];
      if (!items.length) { e.preventDefault(); modal.focus(); return; }
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === modal)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [genOpen, genRunning]);

  // open a resume saved in this browser
  useEffect(() => {
    if (!resumeId) return;
    const r = store.get(resumeId);
    if (!r) { notify("That resume isn’t in this browser any more.", "error"); return; }
    setTitle(r.title);
    setDataRaw(normalise(r.data));
    setDesignRaw({ ...defaultDesign(), ...r.design });
    setJdRaw(r.job_description || "");
    setAnalysis(r.analysis || null);
    setDirty(false);
  }, [resumeId]);

  // autosave to this browser: half a second after you stop typing, and right away when you leave
  const latest = useRef();
  latest.current = { id, title, data, design, jd, analysis, dirty };
  function persist() {
    const s = latest.current;
    if (!s.dirty) return;
    try {
      const newId = store.save(s.id, { title: s.title, data: s.data, design: s.design, job_description: s.jd, analysis: s.analysis });
      if (!s.id) { setId(newId); onSaved?.(newId); track("resume_created"); latest.current.id = newId; }
      latest.current.dirty = false;
      setDirty(false);
      setSaveError("");
    } catch (e) {
      setSaveError(e.message);
    }
  }
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(persist, 500);
    return () => clearTimeout(t);
  }, [dirty, title, data, design, jd, analysis]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    window.addEventListener("pagehide", persist);
    return () => { window.removeEventListener("pagehide", persist); persist(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // One AI job at a time; each can be stopped. Stopping changes nothing in the resume.
  const aiCtrl = useRef(null);
  function startAi(key) {
    aiCtrl.current?.abort();
    const ctrl = new AbortController();
    aiCtrl.current = ctrl;
    setBusy(key);
    return ctrl;
  }
  function endAi(ctrl) {
    if (aiCtrl.current === ctrl) { aiCtrl.current = null; setBusy(""); }
  }
  function stopAi() {
    if (!aiCtrl.current) return;
    aiCtrl.current.abort();
    aiCtrl.current = null;
    setBusy("");
    notify("Stopped. Nothing was changed.");
  }
  useEffect(() => () => aiCtrl.current?.abort(), []);   // leaving the editor stops any AI job
  const stopped = (e, ctrl) => e?.name === "AbortError" || ctrl.signal.aborted;

  async function improve(key, text, kind, apply, context = "") {
    if (!text.trim()) return notify("Write something first, then let the AI improve it.", "error");
    const ctrl = startAi(key);
    try {
      const r = await api.improve({ text, kind, context }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      apply(r.text);
      notify(`Improved by ${r.engine}`, "ok", r.changes);
    } catch (e) {
      if (!stopped(e, ctrl)) notify(e.message, "error");
    } finally {
      endAi(ctrl);
    }
  }

  async function writeSummary() {
    const ctrl = startAi("summary-gen");
    try {
      const r = await api.summary({ data, job_description: jd.trim().length >= 20 ? jd : "" }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setData({ ...data, summary: r.summary });
      notify(`Summary written by ${r.engine}`, "ok");
    } catch (e) {
      if (!stopped(e, ctrl)) notify(e.message, "error");
    } finally {
      endAi(ctrl);
    }
  }

  async function analyze() {
    const ctrl = startAi("analyze");
    try {
      const r = await api.analyze({ data, job_description: jd }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setAnalysis(r);
      track("jd_analyzed");
      setDirty(true);
    } catch (e) {
      if (!stopped(e, ctrl)) notify(e.message, "error");
    } finally {
      endAi(ctrl);
    }
  }

  async function loadSampleJd() {
    const s = await api.sample();
    setJd(s.job_description);
  }

  function addSkills(skills) {
    const groups = [...data.skills];
    const idx = Math.max(0, groups.findIndex((g) => /tool|framework|tech/i.test(g.category)));
    if (!groups.length) groups.push({ category: "Technical Skills", items: [] });
    groups[idx] = { ...groups[idx], items: [...groups[idx].items, ...skills] };
    setData({ ...data, skills: groups });
    notify(`Added ${skills.join(", ")} to your skills`, "ok");
    setAnalysis({ ...analysis, matched_skills: [...analysis.matched_skills, ...skills], in_profile_not_listed: [] });
  }

  async function generate() {
    openerRef.current = document.activeElement; // focus returns here when the dialog closes
    const ctrl = startAi("generate");
    setGen({ steps: [], running: true, current: 1 });
    try {
      const hasJd = jd.trim().length >= 20;
      const r = await api.generate({ data, job_description: hasJd ? jd : "" }, ctrl.signal);
      // reveal pipeline steps one by one (matches the flow chart)
      for (let i = 0; i < r.steps.length; i++) {
        await new Promise((ok) => setTimeout(ok, 450));
        if (ctrl.signal.aborted) return;
        setGen({ steps: r.steps.slice(0, i + 1), running: true, current: i + 2 });
      }
      if (ctrl.signal.aborted) return;
      setUndo(data);
      setData(normalise(r.data));
      if (r.analysis) setAnalysis(r.analysis);
      setGen({ steps: r.steps, running: false, engine: r.engine, current: 5 });
      track("resume_generated");
    } catch (e) {
      if (stopped(e, ctrl)) return;
      setGen(null);
      notify(e.message, "error");
    } finally {
      endAi(ctrl);
    }
  }
  function stopGenerate() { stopAi(); setGen(null); }

  async function download(format = "pdf") {
    const bad = Object.values(errors);
    if (bad.length) {
      setShowErrors(true);
      setTab("details");
      return notify(`Fix ${bad.length} field(s) before downloading — they would look wrong on your resume`, "error", bad);
    }
    setPdfBusy(format);
    try {
      await api.download(data, design, format);
      if (format === "pdf") track("pdf_downloaded");
      notify(`${format.toUpperCase()} downloaded`, "ok");
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setPdfBusy("");
    }
  }

  return (
    <div className="editor" data-theme={theme}>
      <header className="topbar">
        <button className="icon-btn back-btn" onClick={() => { persist(); onBack(); }} aria-label="Back to My resumes" title="My resumes"><Ic i={ArrowLeft} weight="bold" /></button>
        <div className="title-edit">
          <input ref={titleRef} className="title-input" aria-label="Resume name" value={title} maxLength={80} spellCheck={false}
            onChange={(e) => { setTitle(e.target.value); setDirty(true); }}
            onBlur={() => { if (!title.trim()) { setTitle("My Resume"); setDirty(true); } }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }} />
          <button className="icon-btn title-pencil" aria-label="Rename this resume" title="Rename"
            onClick={() => { const t = titleRef.current; t?.focus(); t?.select(); }}><Ic i={PencilSimple} weight="bold" /></button>
        </div>
        {saveError && <span className="save-state bad" role="alert" title={saveError}><Ic i={WarningCircle} weight="bold" /> Not saved: {saveError}</span>}
        <div className="spacer" />
        <ThemeSwitch theme={theme} onToggle={toggleTheme} />
        <button className="btn glass-ai" onClick={generate} disabled={!!busy}><Ic i={Sparkle} weight="fill" /> Generate with AI</button>
        <DownloadMenu onPick={download} busy={pdfBusy} />
      </header>

      <div className="split">
        <aside className="left">
          <div className="lg-frame">
          <div className="lg-card">
          <div className="seg" role="tablist" aria-label="Editor panels">
            {PANELS.map((p) => {
              const bad = p.id === "details" && showErrors ? Object.keys(errors).length : 0;
              const badge = p.id === "details" ? (bad || filledSections(data)) : p.id === "job" && analysis ? `${analysis.match_score}%` : null;
              return (
                <button key={p.id} role="tab" id={`tab-${p.id}`} aria-selected={tab === p.id} aria-controls="panel"
                  className={`seg-btn${tab === p.id ? " on" : ""}`} onClick={() => setTab(p.id)}>
                  <Ic i={p.icon} weight={tab === p.id ? "fill" : "regular"} />
                  <span className="seg-label">{p.label}
                    {badge !== null && badge !== 0 && <b className={`seg-badge${bad ? " warn" : ""}`}
                      aria-label={bad ? `${bad} fields to fix` : p.id === "job" ? `match ${badge}` : `${badge} sections filled`}>{badge}</b>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="left-scroll" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
            {tab === "details" && <DetailsForm data={data} setData={setData} onImprove={improve} onSummary={writeSummary} onStop={stopAi} busyKey={busy} errors={errors} showErrors={showErrors} template={templateById(design.template)} />}
            {tab === "job" && (
              <JobPanel jd={jd} setJd={setJd} analysis={analysis} onAnalyze={analyze} onLoadSample={loadSampleJd}
                onAddSkills={addSkills} busy={busy === "analyze"} otherBusy={!!busy && busy !== "analyze"} onStop={stopAi} />
            )}
            {tab === "design" && <DesignPanel design={design} setDesign={setDesign} />}
          </div>
          </div>
          </div>
        </aside>
        <main className="right">
          <ResumePreview data={data} design={design} zoom={zoom} onPages={setPages} />
          {/* vertical tool rail on the right of the page: zoom, fit, page count, and undo after an AI generation */}
          <div className="zoom-bar" role="toolbar" aria-label="Preview tools" aria-orientation="vertical">
            <button className="icon-btn" aria-label="Zoom in" title="Zoom in" disabled={zoom >= ZOOMS[ZOOMS.length - 1]}
              onClick={() => setZoom(ZOOMS.find((z) => z > zoom) ?? zoom)}><Ic i={MagnifyingGlassPlus} weight="bold" /></button>
            <output className="zoom-val" aria-live="polite" aria-label={`Zoom ${Math.round(zoom * 100)} percent`}>{Math.round(zoom * 100)}%</output>
            <button className="icon-btn" aria-label="Zoom out" title="Zoom out" disabled={zoom <= ZOOMS[0]}
              onClick={() => setZoom([...ZOOMS].reverse().find((z) => z < zoom) ?? ZOOMS[0])}><Ic i={MagnifyingGlassMinus} weight="bold" /></button>
            <span className="zoom-sep" aria-hidden="true" />
            <button className="icon-btn" onClick={() => setZoom(1)} disabled={zoom === 1} aria-label="Fit the page to the preview" title="Fit"><Ic i={ArrowsIn} weight="bold" /></button>
            <span className="zoom-sep" aria-hidden="true" />
            <span className={`zoom-pages${pages > 1 ? " over" : ""}`} title={pages > 1 ? `${pages} pages: trim it to fit one` : "Fits on one page"}>
              {pages > 1 ? <>{pages} pages<span className="sr-only">: trim it to fit one</span></> : "1 page"}</span>
            {undo && <>
              <span className="zoom-sep" aria-hidden="true" />
              <button className="icon-btn" aria-label="Undo AI generation" title="Undo AI generation"
                onClick={() => { setData(undo); setUndo(null); notify("Reverted AI changes"); }}><Ic i={ArrowCounterClockwise} weight="bold" /></button>
            </>}
          </div>
        </main>
      </div>

      {gen && (
        <div className="modal-bg" role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget && !gen.running) closeGen(); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="gen-title" aria-busy={gen.running}
            ref={modalRef} tabIndex={-1}>
            <h3 id="gen-title">{gen.running ? "Generating your resume…" : "Resume generated"}</h3>
            <ol className="pipeline">
              {FLOW.slice(1, 5).map((name, i) => {
                const step = gen.steps[i];
                return (
                  <li key={name} className={step ? "done" : gen.current === i + 1 ? "active" : ""}>
                    <div className="p-title">{step ? <Ic i={CheckCircle} weight="fill" /> : gen.current === i + 1 ? <span className="spinner" /> : <Ic i={Circle} />} {name}</div>
                    {step && <ul>{step.detail.map((d, j) => <li key={j}>{d}</li>)}</ul>}
                  </li>
                );
              })}
            </ol>
            {gen.running && gen.steps.length === 0 && !/offline/i.test(engine || "") && (
              <p className="muted small" role="status">The AI model is writing. This can take up to a minute when it’s busy.</p>
            )}
            {gen.running && (
              <div className="row end">
                <button className="btn ai-stop" onClick={stopGenerate}><Ring /> Stop generating <Ic i={Stop} weight="fill" /></button>
              </div>
            )}
            {!gen.running && (
              <>
                <p className="muted small">Engine: {gen.engine}. Review the preview and edit anything you like — nothing was added that you didn't provide.</p>
                <div className="row end">
                  {jd.trim().length >= 20 && <button className="btn" onClick={() => { setGen(null); setTab("job"); }}>See job analysis</button>}
                  <button className="btn primary" onClick={() => setGen(null)}>Review & edit</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast ${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"}>
          <div className="toast-body">
            <b><Ic i={toast.kind === "error" ? WarningCircle : toast.kind === "ok" ? CheckCircle : Info} weight="bold" /> {toast.kind === "error" ? `Error: ${toast.msg}` : toast.msg}</b>
            {toast.detail?.length > 0 && <ul>{toast.detail.slice(0, 5).map((d, i) => <li key={i}>{d}</li>)}</ul>}
          </div>
          <button className="toast-close" aria-label="Dismiss message" onClick={() => { clearTimeout(toastTimer.current); setToast(null); }}>
            <Ic i={X} weight="bold" />
          </button>
        </div>
      )}
    </div>
  );
}
