// "My resumes": the resumes saved in this browser. There are no accounts, so nothing here is on the server.
import { Check, House, PencilSimple, Plus, Trash, X } from "@phosphor-icons/react";
import { Ic } from "../components/Icon.jsx";
import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Footer from "../components/Footer.jsx";
import TemplateThumb from "../components/TemplateThumb.jsx";
import { store } from "../store.js";
import { templateById } from "../templates.js";
import ThemeSwitch, { useTheme } from "../components/ThemeSwitch.jsx";

// Rename a resume right on its card: the pencil turns the name into a text box; Enter or the tick saves,
// Escape or the cross puts it back.
function RenameField({ title, onSave, onCancel }) {
  const [value, setValue] = useState(title);
  const input = useRef(null);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);
  const save = () => onSave(value.trim() || title);
  return (
    <span className="rename" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); save(); }
      if (e.key === "Escape") { e.preventDefault(); onCancel(); }
    }}>
      <input ref={input} value={value} maxLength={80} aria-label="Resume name" onChange={(e) => setValue(e.target.value)} />
      <button className="icon-btn" aria-label="Save name" title="Save" onClick={save}><Ic i={Check} weight="bold" /></button>
      <button className="icon-btn" aria-label="Cancel renaming" title="Cancel" onClick={onCancel}><Ic i={X} weight="bold" /></button>
    </span>
  );
}

export default function Dashboard({ onOpen, onHome }) {
  const [resumes, setResumes] = useState(() => store.list());
  const [error, setError] = useState("");
  // shared with the editor: flip it here or there and both pages follow, so going back and forth never flashes
  const [theme, toggleTheme] = useTheme();
  const [renaming, setRenaming] = useState(null);   // id of the card being renamed

  function rename(r, title) {
    setRenaming(null);
    if (title === r.title) return;
    try {
      store.rename(r.id, title);
      setResumes(store.list());
    } catch (e) {
      setError(e.message);
    }
  }

  function remove(r) {
    if (!window.confirm(`Delete “${r.title}” from this browser? This cannot be undone.`)) return;
    try {
      store.remove(r.id);
      setResumes(store.list());
    } catch (e) {
      setError(e.message);
    }
  }

  async function fromSample() {
    try {
      const s = await api.sample();
      onOpen(undefined, { data: s.data, job_description: s.job_description, title: "Sample resume" });
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="public-page" data-theme={theme}>
      <header className="topbar contained">
        <button type="button" className="icon-btn home-btn" aria-label="Home" title="Home" onClick={onHome}><Ic i={House} weight="bold" /></button>
        <a href="/" className="brand" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onHome(); }}><span className="logo" aria-hidden="true">P</span> ProFolio</a>
        <div className="spacer" />
        <ThemeSwitch theme={theme} onToggle={toggleTheme} />
      </header>

      <main className="dash" id="main">
        <div className="dash-head">
          <div>
            <h1 className="page-title">My resumes</h1>
            <p className="muted">Saved in this browser only. Nobody else can see them, and clearing your browser data removes them.</p>
          </div>
          <div className="row">
            <button className="btn ghost" onClick={fromSample}>Start from sample</button>
            <button className="btn primary" onClick={() => onOpen()}><Ic i={Plus} weight="bold" /> New resume</button>
          </div>
        </div>
        {error && <div className="error" role="alert"><b>Error:</b> {error}</div>}
        {resumes.length === 0 ? (
          <div className="empty">
            <p>No resumes in this browser yet.</p>
            <button className="btn primary" onClick={() => onOpen()}>Build your first resume</button>
          </div>
        ) : (
          <div className="cards">
            {resumes.map((r) => (
              <div className="card resume-card" key={r.id} role="button" tabIndex={0} aria-label={`Open ${r.title}`}
                onClick={() => { if (renaming !== r.id) onOpen(r.id); }}
                onKeyDown={(e) => { if (renaming !== r.id && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onOpen(r.id); } }}>
                <TemplateThumb id={r.template} lines={7} />
                <div className="card-body">
                  {renaming === r.id
                    ? <RenameField title={r.title} onSave={(t) => rename(r, t)} onCancel={() => setRenaming(null)} />
                    : <b className="card-title">{r.title}</b>}
                  <span className="muted small">{templateById(r.template).name} · edited {new Date(r.updated_at).toLocaleString()}</span>
                </div>
                <div className="card-tools">
                  <button className="icon-btn" title="Rename" aria-label={`Rename ${r.title}`}
                    onClick={(e) => { e.stopPropagation(); setRenaming(r.id); }} onKeyDown={(e) => e.stopPropagation()}><Ic i={PencilSimple} weight="bold" /></button>
                <button className="icon-btn danger" title="Delete from this browser" aria-label={`Delete ${r.title} from this browser`} onClick={(e) => { e.stopPropagation(); remove(r); }} onKeyDown={(e) => e.stopPropagation()}><Ic i={Trash} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
