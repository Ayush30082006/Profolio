// Student information forms (the "User Input" step).
import { ArrowDown, ArrowUp, Camera, Crop, Sparkle, Stop, Trash, WarningCircle, X } from "@phosphor-icons/react";
import { Ic } from "./Icon.jsx";
import { useEffect, useRef, useState } from "react";
import { track } from "../analytics.js";
import { initials } from "../templates.js";
import { AiWorking, Ring } from "./Loaders.jsx";
import PhotoCropper from "./PhotoCropper.jsx";

const parseList = (t) => t.split(",").map((s) => s.trim()).filter(Boolean);

let fieldSeq = 0;
export function Field({ label, value, onChange, placeholder, type = "text", wide, error, showErrors, inputMode, maxLength = 200 }) {
  const [touched, setTouched] = useState(false);
  const [id] = useState(() => `f${++fieldSeq}`);
  const visible = error && (touched || showErrors);
  return (
    <label className={wide ? "wide" : ""} htmlFor={id}>
      {label}
      <input id={id} type={type} value={value ?? ""} placeholder={placeholder} inputMode={inputMode} maxLength={maxLength}
        aria-invalid={!!visible} aria-describedby={visible ? `${id}-err` : undefined}
        onBlur={() => setTouched(true)} onChange={(e) => onChange(e.target.value)} />
      {visible && <span className="field-error" id={`${id}-err`}><Ic i={WarningCircle} weight="bold" /> {error}</span>}
    </label>
  );
}

function Lines({ label, value, onChange, placeholder, rows = 3, working = "" }) {
  // one item per line; keeps blank lines while typing so Enter works naturally
  return (
    <label className="wide">
      {label}
      <span className={`ai-box${working ? " busy" : ""}`}>
        <textarea rows={rows} value={(value || []).join("\n")} placeholder={placeholder} readOnly={!!working} aria-busy={!!working}
          onChange={(e) => onChange(e.target.value.split("\n"))} />
        {working && <AiWorking text={working} />}
      </span>
    </label>
  );
}

function CommaList({ value, onChange, placeholder }) {
  const [text, setText] = useState((value || []).join(", "));
  useEffect(() => {
    if (parseList(text).join("|") !== (value || []).join("|")) setText((value || []).join(", "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input value={text} placeholder={placeholder}
      onChange={(e) => { setText(e.target.value); onChange(parseList(e.target.value)); }} />
  );
}

function Section({ title, hint, children, onAdd, addLabel }) {
  return (
    <section className="form-section">
      <div className="fs-head">
        <h3>{title}</h3>
        {onAdd && <button className="btn tiny" onClick={onAdd}>+ {addLabel || "Add"}</button>}
      </div>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </section>
  );
}

function ItemCard({ children, onRemove, onUp, onDown }) {
  return (
    <div className="item-card">
      <div className="item-tools">
        {onUp && <button className="icon-btn" title="Move up" aria-label="Move up" onClick={onUp}><Ic i={ArrowUp} /></button>}
        {onDown && <button className="icon-btn" title="Move down" aria-label="Move down" onClick={onDown}><Ic i={ArrowDown} /></button>}
        <button className="icon-btn danger" title="Remove this entry" aria-label="Remove this entry" onClick={onRemove}><Ic i={X} /></button>
      </div>
      <div className="grid">{children}</div>
    </div>
  );
}

// Shrink a big photo before cropping, so the crop tool stays quick (re-encoding also drops EXIF such as GPS).
function shrink(file, max = 1600) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error("That file isn’t an image we can read. Try a JPG or PNG.")); };
    img.src = url;
  });
}

function PhotoField({ photo, name, template, onChange }) {
  const input = useRef(null);
  const addBtn = useRef(null);
  const [src, setSrc] = useState("");
  const close = () => { setSrc(""); requestAnimationFrame(() => addBtn.current?.focus()); };   // the photo being cropped
  const [state, setState] = useState({ msg: "", error: "" });
  async function choose(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setState({ msg: "", error: "Use a JPG, PNG or WebP photo." });
    if (file.size > 15e6) return setState({ msg: "", error: "That photo is over 15 MB. Use a smaller one." });
    try {
      setSrc(await shrink(file));
      setState({ msg: "", error: "" });
    } catch (err) {
      setState({ msg: "", error: err.message });
    }
  }
  return (
    <div className="wide photo-field">
      <span className="photo-label">Photo</span>
      <div className="photo-row">
        {photo
          ? <img className={`photo-preview ho-real in${template.round ? " round" : ""}`} key={photo.length} src={photo} alt="Your cropped photo" />
          : <span className={`photo-preview photo-empty${template.round ? " round" : ""}`} aria-hidden="true">{initials(name)}</span>}
        <div className="photo-actions">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="photo-input" onChange={choose} tabIndex={-1} />
          <button className="btn tiny" ref={addBtn} onClick={() => input.current?.click()}>
            <Ic i={Camera} /> {photo ? "Change photo" : "Add photo"}
          </button>
          {photo && <button className="btn tiny" onClick={() => setSrc(photo)}><Ic i={Crop} /> Adjust crop</button>}
          {photo && <button className="btn tiny" onClick={() => { onChange(""); setState({ msg: "Photo removed. Your initials show instead.", error: "" }); }}><Ic i={Trash} /> Remove</button>}
        </div>
      </div>
      <p className="muted small" role="status" aria-live="polite">
        {state.error
          ? <span className="field-error"><Ic i={WarningCircle} weight="bold" /> {state.error}</span>
          : state.msg || `The ${template.name} template is designed around a photo. Without one, your initials fill the space. You crop it yourself, and it never leaves this browser.`}
      </p>
      {src && <PhotoCropper src={src} round={template.round}
        onCancel={close}
        onDone={(url) => { onChange(url); close(); track("photo_added"); setState({ msg: "Photo added.", error: "" }); }} />}
    </div>
  );
}

// Same Gemini-style gradient as "Generate with AI" in the top bar. While it runs it turns into a Stop button;
// while another AI job runs it waits (one job at a time).
function AiButton({ onClick, busy, waiting, onStop, children = <><Ic i={Sparkle} weight="fill" /> Improve with AI</> }) {
  if (busy) return <button className="btn tiny ai-stop" onClick={onStop}><Ring /> Stop <Ic i={Stop} weight="fill" /></button>;
  return <button className="btn tiny glass-ai" onClick={onClick} disabled={waiting} title={waiting ? "Wait for the AI to finish, or stop it" : undefined}>{children}</button>;
}

export default function DetailsForm({ data, setData, onImprove, onSummary, onStop, busyKey, errors = {}, showErrors = false, template }) {
  const V = (k) => ({ error: errors[k], showErrors });
  const up = (patch) => setData({ ...data, ...patch });
  const setP = (k) => (v) => up({ personal: { ...data.personal, [k]: v } });

  const list = (key) => ({
    items: data[key],
    set: (i, patch) => up({ [key]: data[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) }),
    add: (blank) => up({ [key]: [...data[key], blank] }),
    remove: (i) => up({ [key]: data[key].filter((_, j) => j !== i) }),
    move: (i, d) => {
      const a = [...data[key]];
      const j = i + d;
      if (j < 0 || j >= a.length) return;
      [a[i], a[j]] = [a[j], a[i]];
      up({ [key]: a });
    },
  });
  const summaryBusy = busyKey === "summary-gen" || busyKey === "summary";
  const ai = (key) => ({ busy: busyKey === key, waiting: !!busyKey && busyKey !== key, onStop });
  const edu = list("education"), skills = list("skills"), proj = list("projects"), exp = list("experience"), certs = list("certifications");

  return (
    <div className="forms">
      <Section title="Personal details">
        <div className="grid">
          <Field label="Full name" value={data.personal.name} onChange={setP("name")} placeholder="Ayush Kumar Shaw" />
          <Field label="Email" type="email" inputMode="email" {...V("personal.email")} value={data.personal.email} onChange={setP("email")} placeholder="you@example.com" />
          <Field label="Phone" type="tel" inputMode="tel" {...V("personal.phone")} value={data.personal.phone} onChange={setP("phone")} placeholder="+91 …" />
          <Field label="Location" value={data.personal.location} onChange={setP("location")} placeholder="Bengaluru, India" />
          <Field label="LinkedIn" inputMode="url" {...V("personal.linkedin")} value={data.personal.linkedin} onChange={setP("linkedin")} placeholder="linkedin.com/in/you" />
          <Field label="GitHub" inputMode="url" {...V("personal.github")} value={data.personal.github} onChange={setP("github")} placeholder="github.com/you" />
          <Field label="Portfolio / website" inputMode="url" {...V("personal.website")} value={data.personal.website} onChange={setP("website")} wide />
          {template?.photo && <PhotoField photo={data.personal.photo} name={data.personal.name} template={template} onChange={setP("photo")} />}
        </div>
      </Section>

      <Section title="Career preferences" hint="Used to tailor your summary. Example: Software Developer Intern.">
        <div className="grid">
          <Field label="Target role" value={data.target_role} onChange={(v) => up({ target_role: v })} placeholder="Software Developer Intern" />
          <Field label="Career interests" value={data.career_interests} onChange={(v) => up({ career_interests: v })} placeholder="web development, machine learning" />
        </div>
      </Section>

      <Section title="Professional summary" hint="Leave empty and click Generate — the AI writes it from your details.">
        <div className={`ai-box${summaryBusy ? " busy" : ""}`}>
          <textarea rows={4} aria-label="Professional summary" value={data.summary} onChange={(e) => up({ summary: e.target.value })}
            readOnly={summaryBusy} aria-busy={summaryBusy} placeholder="A short 2–3 sentence introduction about you…" />
          {summaryBusy && <AiWorking text={busyKey === "summary-gen" ? "Writing your summary…" : "Improving your summary…"} />}
        </div>
        <div className="row">
          <AiButton {...ai("summary-gen")} onClick={onSummary}><Ic i={Sparkle} weight="fill" /> Generate summary</AiButton>
          {data.summary.trim() && (
            <AiButton {...ai("summary")} onClick={() => onImprove("summary", data.summary, "summary", (t) => up({ summary: t }))} />
          )}
        </div>
      </Section>

      <Section title="Education" onAdd={() => edu.add({ institution: "", degree: "", field: "", start: "", end: "", score: "" })}>
        {edu.items.map((e, i) => (
          <ItemCard key={i} onRemove={() => edu.remove(i)} onUp={i ? () => edu.move(i, -1) : null}>
            <Field label="Institution" value={e.institution} onChange={(v) => edu.set(i, { institution: v })} wide />
            <Field label="Degree" value={e.degree} onChange={(v) => edu.set(i, { degree: v })} placeholder="B.E." />
            <Field label="Field / branch" value={e.field} onChange={(v) => edu.set(i, { field: v })} placeholder="Information Science" />
            <Field label="Start" {...V(`education.${i}.start`)} value={e.start} onChange={(v) => edu.set(i, { start: v })} placeholder="2024" />
            <Field label="End (or expected)" {...V(`education.${i}.end`)} value={e.end} onChange={(v) => edu.set(i, { end: v })} placeholder="2028" />
            <Field label="CGPA / %" {...V(`education.${i}.score`)} value={e.score} onChange={(v) => edu.set(i, { score: v })} placeholder="CGPA 8.5" />
          </ItemCard>
        ))}
      </Section>

      <Section title="Skills" hint="Separate skills with commas. Group them however you like." onAdd={() => skills.add({ category: "", items: [] })} addLabel="Add group">
        {skills.items.map((g, i) => (
          <div className="skill-row" key={i}>
            <input className="cat" aria-label="Skill group name" value={g.category} placeholder="Group (e.g. Languages)" onChange={(e) => skills.set(i, { category: e.target.value })} />
            <CommaList value={g.items} placeholder="Python, Java, SQL" onChange={(items) => skills.set(i, { items })} />
            <button className="icon-btn danger" title="Remove this skill group" aria-label="Remove this skill group" onClick={() => skills.remove(i)}><Ic i={X} /></button>
          </div>
        ))}
      </Section>

      <Section title="Projects" hint="Write one point per line — rough notes are fine, the AI will polish them."
        onAdd={() => proj.add({ title: "", tech: "", link: "", bullets: [""] })}>
        {proj.items.map((p, i) => (
          <ItemCard key={i} onRemove={() => proj.remove(i)} onUp={i ? () => proj.move(i, -1) : null}
            onDown={i < proj.items.length - 1 ? () => proj.move(i, 1) : null}>
            <Field label="Project title" value={p.title} onChange={(v) => proj.set(i, { title: v })} />
            <Field label="Technologies" value={p.tech} onChange={(v) => proj.set(i, { tech: v })} placeholder="React, Flask, MySQL" />
            <Field label="Link (optional)" inputMode="url" {...V(`projects.${i}.link`)} value={p.link} onChange={(v) => proj.set(i, { link: v })} wide />
            <Lines label="What you did (one per line)" value={p.bullets} onChange={(b) => proj.set(i, { bullets: b })}
              working={busyKey === `proj-${i}` ? "Improving these points…" : ""}
              placeholder={"made a website for college events\nused flask for backend"} />
            <div className="wide">
              <AiButton {...ai(`proj-${i}`)}
                onClick={() => onImprove(`proj-${i}`, p.bullets.join("\n"), "bullets", (t) => proj.set(i, { bullets: t.split("\n") }), p.tech)} />
            </div>
          </ItemCard>
        ))}
      </Section>

      <Section title="Experience / internships" hint="Optional — internships, freelance work, club roles."
        onAdd={() => exp.add({ role: "", organization: "", start: "", end: "", bullets: [""] })}>
        {exp.items.map((x, i) => (
          <ItemCard key={i} onRemove={() => exp.remove(i)} onUp={i ? () => exp.move(i, -1) : null}>
            <Field label="Role" value={x.role} onChange={(v) => exp.set(i, { role: v })} />
            <Field label="Organisation" value={x.organization} onChange={(v) => exp.set(i, { organization: v })} />
            <Field label="Start" {...V(`experience.${i}.start`)} value={x.start} onChange={(v) => exp.set(i, { start: v })} placeholder="Jun 2025" />
            <Field label="End" {...V(`experience.${i}.end`)} value={x.end} onChange={(v) => exp.set(i, { end: v })} placeholder="Present" />
            <Lines label="What you did (one per line)" value={x.bullets} onChange={(b) => exp.set(i, { bullets: b })}
              working={busyKey === `exp-${i}` ? "Improving these points…" : ""} />
            <div className="wide">
              <AiButton {...ai(`exp-${i}`)}
                onClick={() => onImprove(`exp-${i}`, x.bullets.join("\n"), "bullets", (t) => exp.set(i, { bullets: t.split("\n") }), x.role)} />
            </div>
          </ItemCard>
        ))}
      </Section>

      <Section title="Certifications" onAdd={() => certs.add({ name: "", issuer: "", year: "" })}>
        {certs.items.map((c, i) => (
          <ItemCard key={i} onRemove={() => certs.remove(i)}>
            <Field label="Certificate" value={c.name} onChange={(v) => certs.set(i, { name: v })} />
            <Field label="Issuer" value={c.issuer} onChange={(v) => certs.set(i, { issuer: v })} placeholder="NPTEL, Coursera…" />
            <Field label="Year" value={c.year} onChange={(v) => certs.set(i, { year: v })} />
          </ItemCard>
        ))}
      </Section>

      <Section title="Achievements">
        <Lines value={data.achievements} onChange={(v) => up({ achievements: v })} placeholder={"Hackathon finalist 2025\n250+ problems on LeetCode"} />
      </Section>

      <Section title="Extracurricular activities">
        <Lines value={data.extracurricular} onChange={(v) => up({ extracurricular: v })} placeholder={"Member, Coding Club\nNSS volunteer"} />
      </Section>
    </div>
  );
}
