// Live HTML preview that mirrors the PDF templates: classic / modern / minimal (single column,
// backend/app/services/pdf.py) and sidebar / midnight / mocha (two columns with a photo,
// backend/app/services/pdf_columns.py).
import { useEffect, useRef, useState } from "react";
import { SECTION_TITLES } from "../api.js";
import { COLUMN_TEMPLATES, columnColours, initials } from "../templates.js";
import { hang } from "../typography.jsx";
import { bodyWeight, fontById, fontStack, strongWeight } from "../fonts.js";
const clean = (arr) => (arr || []).map((s) => (s || "").trim()).filter(Boolean);
const dates = (a, b) => (a && b ? `${a} – ${b}` : a || b || "");

function Bullets({ items }) {
  const list = clean(items);
  return list.length ? <ul>{list.map((b, i) => <li key={i} className={hang(b)}>{b}</li>)}</ul> : null;
}

function Heading({ title, tpl }) {
  return <h4 className="r-heading">{tpl === "modern" ? title : title.toUpperCase()}</h4>;
}

function renderSection(key, d) {
  switch (key) {
    case "summary":
      return d.summary.trim() ? <p className={hang(d.summary)}>{d.summary}</p> : null;
    case "education": {
      const e = d.education.filter((x) => x.institution || x.degree);
      return e.length ? e.map((x, i) => (
        <div className="r-item" key={i}>
          <div className="r-row"><b>{x.institution}</b><span className="r-date">{dates(x.start, x.end)}</span></div>
          <div className="r-sub">{[x.degree, x.field].filter(Boolean).join(", ")}{x.score ? ` — ${x.score}` : ""}</div>
        </div>
      )) : null;
    }
    case "skills": {
      const g = d.skills.filter((x) => clean(x.items).length);
      return g.length ? g.map((x, i) => (
        <p className="r-skill" key={i}><b>{x.category || "Skills"}:</b> {clean(x.items).join(", ")}</p>
      )) : null;
    }
    case "experience": {
      const e = d.experience.filter((x) => x.role || x.organization);
      return e.length ? e.map((x, i) => (
        <div className="r-item" key={i}>
          <div className="r-row"><span><b>{x.role}</b>{x.organization && <> — {x.organization}</>}</span><span className="r-date">{dates(x.start, x.end)}</span></div>
          <Bullets items={x.bullets} />
        </div>
      )) : null;
    }
    case "projects": {
      const p = d.projects.filter((x) => x.title || clean(x.bullets).length);
      return p.length ? p.map((x, i) => (
        <div className="r-item" key={i}>
          <div className="r-row">
            <span><b>{x.title}</b>{x.tech && <i className="r-tech"> | {x.tech}</i>}</span>
            {x.link && <span className="r-date r-link">{x.link.replace(/^https?:\/\/(www\.)?/, "")}</span>}
          </div>
          <Bullets items={x.bullets} />
        </div>
      )) : null;
    }
    case "certifications": {
      const c = d.certifications.filter((x) => x.name);
      return c.length ? <Bullets items={c.map((x) => `${x.name}${x.issuer ? ` — ${x.issuer}` : ""}${x.year ? ` (${x.year})` : ""}`)} /> : null;
    }
    case "achievements":
      return clean(d.achievements).length ? <Bullets items={d.achievements} /> : null;
    case "extracurricular":
      return clean(d.extracurricular).length ? <Bullets items={d.extracurricular} /> : null;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Two-column photo templates
// ---------------------------------------------------------------------------
const SIDE = {
  sidebar: ["skills", "certifications"],
  midnight: ["skills", "certifications", "extracurricular"],
  mocha: ["skills", "education", "certifications"],
};
const SUMMARY_TITLE = { sidebar: "Profile", midnight: "Profile", mocha: "About Me" };
const HEADER_SUMMARY_MAX = 520;

function Timeline({ rows }) {
  return <ol className="c-timeline">{rows.map((r, i) => <li key={i}>{r}</li>)}</ol>;
}

function columnBlock(key, d, tpl, onDark) {
  if (key === "experience") {
    const e = d.experience.filter((x) => x.role || x.organization);
    return e.length ? <Timeline rows={e.map((x, i) => (
      <div key={i}>
        <b>{x.role || x.organization}</b>
        <div className="c-meta">{[dates(x.start, x.end), x.role ? x.organization : ""].filter(Boolean).join(" · ")}</div>
        <Bullets items={x.bullets} />
      </div>
    ))} /> : null;
  }
  if (key === "education") {
    const e = d.education.filter((x) => x.institution || x.degree);
    if (!e.length) return null;
    const rows = e.map((x, i) => {
      const deg = [x.degree, x.field].filter(Boolean).join(", ") + (x.score ? ` — ${x.score}` : "");
      return (
        <div key={i} className="c-item">
          <b>{x.institution}</b>
          <div className="c-meta">{[dates(x.start, x.end), deg].filter(Boolean).join(" · ")}</div>
        </div>
      );
    });
    return tpl === "mocha" ? rows : <Timeline rows={rows} />;
  }
  if (key === "projects") {
    const p = d.projects.filter((x) => x.title || clean(x.bullets).length);
    return p.length ? p.map((x, i) => (
      <div className="c-item" key={i}>
        <b>{x.title}</b>
        {(x.tech || x.link) && <div className="c-meta">{[x.tech, (x.link || "").replace(/^https?:\/\/(www\.)?/, "")].filter(Boolean).join(" · ")}</div>}
        <Bullets items={x.bullets} />
      </div>
    )) : null;
  }
  if (key === "skills" && onDark) {
    const g = d.skills.filter((x) => clean(x.items).length);
    return g.length ? g.map((x, i) => (
      <div className="c-item" key={i}><b>{x.category || "Skills"}</b><div className="c-meta">{clean(x.items).join(", ")}</div></div>
    )) : null;
  }
  return renderSection(key, d);
}

function ColumnSections({ keys, d, tpl, onDark }) {
  return keys.map((k) => {
    const body = columnBlock(k, d, tpl, onDark);
    if (!body) return null;
    const title = k === "summary" ? SUMMARY_TITLE[tpl] : k === "skills" ? "Skills" : SECTION_TITLES[k];
    return (
      <section key={k} className="c-section">
        <h4 className="c-heading">{title}</h4>
        {body}
      </section>
    );
  });
}

function Contact({ p }) {
  const strip = (u) => (u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const rows = [["Email", p.email], ["Phone", p.phone], ["Address", p.location],
    ["LinkedIn", strip(p.linkedin)], ["GitHub", strip(p.github)], ["Website", strip(p.website)]].filter(([, v]) => v);
  return rows.length ? rows.map(([k, v]) => <div className="c-contact" key={k}><span>{k}</span>{v}</div>) : null;
}

function Photo({ p, className }) {
  return p.photo
    ? <img className={className} src={p.photo} alt={p.name ? `Photo of ${p.name}` : "Profile photo"} />
    : <div className={`${className} c-mono`} aria-hidden="true">{initials(p.name)}</div>;
}

function ColumnPaper({ data, design }) {
  const tpl = design.template;
  const p = data.personal;
  const name = p.name || "Your Name";
  const visible = design.section_order.filter((k) => !design.hidden_sections.includes(k));
  const shortSummary = tpl === "midnight" && data.summary.trim() && data.summary.length <= HEADER_SUMMARY_MAX && visible.includes("summary");
  const keys = visible.filter((k) => !(shortSummary && k === "summary"));
  const side = keys.filter((k) => SIDE[tpl].includes(k));
  const main = keys.filter((k) => !SIDE[tpl].includes(k));
  const hasContact = [p.email, p.phone, p.location, p.linkedin, p.github, p.website].some(Boolean);
  const sideBlock = (
    <>
      {hasContact && <section className="c-section"><h4 className="c-heading">{tpl === "sidebar" ? "Contact" : "Contact Me"}</h4><Contact p={p} /></section>}
      <ColumnSections keys={side} d={data} tpl={tpl} onDark />
    </>
  );
  const mainBlock = <ColumnSections keys={main} d={data} tpl={tpl} onDark={tpl === "midnight"} />;

  if (tpl === "sidebar") {
    return (
      <>
        <aside className="c-side">
          <Photo p={p} className="c-photo" />
          <div className="c-side-in">
            <h1>{name}</h1>
            {data.target_role && <div className="c-role">{data.target_role}</div>}
            <hr className="c-rule" />
            {sideBlock}
          </div>
        </aside>
        <main className="c-main">{mainBlock}</main>
      </>
    );
  }
  if (tpl === "midnight") {
    return (
      <>
        <header className="c-head">
          <span className="c-tab" aria-hidden="true" />
          <Photo p={p} className="c-photo" />
          <div className="c-head-text">
            <h1>{name}</h1>
            {data.target_role && <div className="c-role">{data.target_role}</div>}
            {shortSummary && <p className={`c-summary ${hang(data.summary)}`}>{data.summary}</p>}
          </div>
        </header>
        <div className="c-body">
          <aside className="c-side">{sideBlock}</aside>
          <main className="c-main">{mainBlock}</main>
        </div>
      </>
    );
  }
  return ( // mocha
    <>
      <div className="c-band">
        <div className="c-ring"><Photo p={p} className="c-photo" /></div>
        <div className="c-head-text">
          <h1>{name}</h1>
          {data.target_role && <div className="c-role">{data.target_role}</div>}
        </div>
      </div>
      <aside className="c-side">{sideBlock}</aside>
      <main className="c-main">{mainBlock}</main>
    </>
  );
}

export default function ResumePreview({ data, design, zoom = 1, onPages }) {
  const wrap = useRef(null);
  const [fit, setFit] = useState(1);
  const scale = fit * zoom;
  const [height, setHeight] = useState(1123);
  const paper = useRef(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    // fit the page to the content box (the editor keeps room on the right for its tool rail)
    const measure = () => {
      const cs = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setFit(Math.min(1, (Math.max(inner, 120) - 4) / 794));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const ro2 = new ResizeObserver(() => paper.current && setHeight(paper.current.offsetHeight));
    if (paper.current) ro2.observe(paper.current);
    return () => { ro.disconnect(); ro2.disconnect(); };
  }, []);
  // how many A4 pages the content runs to (a couple of pixels of rounding never counts as a page)
  const pageCount = Math.max(1, Math.ceil((height - 4) / 1123));
  useEffect(() => { onPages?.(pageCount); }, [pageCount, onPages]);

  const p = data.personal;
  const strip = (u) => (u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const contact = [p.email, p.phone, p.location].filter(Boolean).join("  |  ");
  const links = [p.linkedin, p.github, p.website].filter(Boolean).map(strip).join("  |  ");
  const tpl = design.template;
  const columns = COLUMN_TEMPLATES.includes(tpl);
  const colours = columns ? columnColours(design.accent) : null;
  const hasSoft = data.skills.some((g) => /soft/i.test(g.category));

  const sections = design.section_order
    .filter((k) => !design.hidden_sections.includes(k))
    .map((k) => [k, renderSection(k, data)])
    .filter(([, c]) => c);

  return (
    <div className={`preview-wrap${zoom > 1 ? " zoomed" : ""}`} ref={wrap}>
      <div className="paper-holder" style={{ width: 794 * scale, height: Math.max(1123, height) * scale + 8 }}>
        <div
          ref={paper}
          className={`paper tpl-${tpl}${fontById(design.font).builtin ? "" : " no-italic"}`}
          style={{
            transform: `scale(${scale})`,
            fontFamily: fontStack(design.font),
            fontWeight: bodyWeight(design.font, design.weight),
            "--strong": strongWeight(design.font, design.weight),
            fontSize: `${design.font_size}pt`,
            "--accent": design.accent,
            ...(colours && { "--side": colours.side, "--band": colours.band }),
          }}
        >
          {columns ? <ColumnPaper data={data} design={design} /> : <>
          <header className="r-header">
            <h1>{p.name || "Your Name"}</h1>
            {data.target_role && <div className="r-role">{data.target_role}</div>}
            {contact && <div className="r-contact">{contact}</div>}
            {links && <div className="r-contact">{links}</div>}
          </header>
          {sections.length === 0 && <p className="muted">Fill in your details on the left to see your resume here.</p>}
          {sections.map(([k, content]) => (
            <section key={k} className="r-section">
              <Heading title={k === "skills" && hasSoft ? "Skills" : SECTION_TITLES[k]} tpl={tpl} />
              {content}
            </section>
          ))}
          </>}
        </div>
      </div>
    </div>
  );
}
