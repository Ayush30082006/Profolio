// Resume template management: template, font, size, accent colour, section order and visibility.
import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { Ic } from "./Icon.jsx";
import { SECTION_TITLES } from "../api.js";
import { TEMPLATES, templateById } from "../templates.js";
import TemplateThumb from "./TemplateThumb.jsx";
import { FONTS, WEIGHTS, fontById, fontStack } from "../fonts.js";

// Accent colours that print well and read as professional on a CV. The accent colours rules, bands,
// bullets and the side column; the letters themselves stay black.
const ACCENTS = [
  { hex: "#1f4e79", name: "Ink blue" },
  { hex: "#1b2a47", name: "Navy" },
  { hex: "#16213f", name: "Midnight" },
  { hex: "#2f5f8a", name: "Steel blue" },
  { hex: "#4f46e5", name: "Indigo" },
  { hex: "#0f766e", name: "Teal" },
  { hex: "#2f5d46", name: "Forest" },
  { hex: "#5a6b2f", name: "Olive" },
  { hex: "#7a1f2b", name: "Burgundy" },
  { hex: "#5b2a5e", name: "Plum" },
  { hex: "#a24a2c", name: "Terracotta" },
  { hex: "#8a6416", name: "Ochre" },
  { hex: "#5c4636", name: "Mocha" },
  { hex: "#334155", name: "Slate" },
  { hex: "#111827", name: "Charcoal" },
];
const same = (a, b) => (a || "").toLowerCase() === (b || "").toLowerCase();

export default function DesignPanel({ design, setDesign }) {
  const up = (patch) => setDesign({ ...design, ...patch });
  const font = fontById(design.font);
  const custom = !ACCENTS.some((c) => same(c.hex, design.accent));
  // switching template also switches to that template's own colour (change it below if you like)
  const pick = (id) => up({ template: id, accent: id === design.template ? design.accent : templateById(id).accent });
  const move = (i, d) => {
    const a = [...design.section_order];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    up({ section_order: a });
  };
  const toggle = (k) =>
    up({ hidden_sections: design.hidden_sections.includes(k) ? design.hidden_sections.filter((x) => x !== k) : [...design.hidden_sections, k] });

  return (
    <div className="forms">
      <section className="form-section">
        <h3>Template</h3>
        <div className="tpl-grid">
          {TEMPLATES.map((t) => (
            <button key={t.id} className={`tpl-card ${design.template === t.id ? "active" : ""}`} aria-pressed={design.template === t.id} onClick={() => pick(t.id)}>
              <TemplateThumb id={t.id} accent={design.template === t.id ? design.accent : t.accent} />
              <b>{t.name}</b>
              <span className="muted small">{t.note}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="form-section">
        <h3>Formatting</h3>
        <div className="grid">
          <label>Font
            <select value={design.font} onChange={(e) => {
              const f = fontById(e.target.value);
              const w = design.weight ?? 400;
              up({ font: f.id, weight: f.builtin && w !== 400 && w !== 700 ? (w >= 600 ? 700 : 400) : w });
            }}>
              <optgroup label="Sans-serif">
                {FONTS.filter((f) => !f.group).map((f) => <option key={f.id} value={f.id}>{f.name}{f.note ? ` (${f.note})` : ""}</option>)}
              </optgroup>
              <optgroup label="Serif and monospace">
                {FONTS.filter((f) => f.group).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </optgroup>
            </select>
          </label>
          <label>Font size: {design.font_size}pt
            <input type="range" min="8" max="13" step="0.5" value={design.font_size} onChange={(e) => up({ font_size: Number(e.target.value) })} />
          </label>
          <fieldset className="wide weight-set">
            <legend>Text weight</legend>
            <div className="weights" style={{ fontFamily: fontStack(design.font) }}>
              {WEIGHTS.map((w) => {
                const on = (design.weight ?? 400) === w.value;
                const off = font.builtin && w.value !== 400 && w.value !== 700;
                return (
                  <button key={w.value} type="button" className={`weight${on ? " active" : ""}`} aria-pressed={on} disabled={off}
                    onClick={() => up({ weight: w.value })} title={off ? `${font.name} has Regular and Bold only` : undefined}>
                    <span className="weight-aa" style={{ fontWeight: w.value }} aria-hidden="true">Aa</span>
                    <span className="weight-name">{w.name}</span>
                  </button>
                );
              })}
            </div>
            {font.builtin && <p className="muted small">{font.name} comes in Regular and Bold only. Pick another font for Light, Medium or Semibold.</p>}
          </fieldset>
          <fieldset className="wide accent-set">
            <legend>Accent colour</legend>
            <p className="muted small">Colours the lines, bands and bullets. Your text stays black.</p>
            <div className="accents">
              {ACCENTS.map((c) => (
                <button key={c.hex} type="button" className={`accent${same(design.accent, c.hex) ? " active" : ""}`} aria-pressed={same(design.accent, c.hex)}
                  onClick={() => up({ accent: c.hex })}>
                  <span className="accent-chip" style={{ background: c.hex }} aria-hidden="true" />
                  <span className="accent-name">{c.name}</span>
                </button>
              ))}
              <label className={`accent custom${custom ? " active" : ""}`}>
                <span className="accent-chip" style={{ background: design.accent }} aria-hidden="true">
                  <input type="color" value={design.accent} onChange={(e) => up({ accent: e.target.value })} aria-label="Pick a custom accent colour" />
                </span>
                <span className="accent-name">{custom ? design.accent.toUpperCase() : "Custom"}</span>
              </label>
            </div>
          </fieldset>
        </div>
        {templateById(design.template).photo && (
          <p className="muted small">This template shows your photo. Add one under Details → Personal details, or your initials are shown instead.</p>
        )}
      </section>

      <section className="form-section">
        <h3>Sections</h3>
        <p className="muted small">Reorder sections with the arrows; untick to hide a section.</p>
        <ul className="order-list">
          {design.section_order.map((k, i) => (
            <li key={k} className={design.hidden_sections.includes(k) ? "hidden" : ""}>
              <input type="checkbox" aria-label={`Show ${SECTION_TITLES[k]}`} checked={!design.hidden_sections.includes(k)} onChange={() => toggle(k)} />
              <span>{SECTION_TITLES[k]}</span>
              <button className="icon-btn" aria-label={`Move ${SECTION_TITLES[k]} up`} disabled={i === 0} onClick={() => move(i, -1)}><Ic i={ArrowUp} /></button>
              <button className="icon-btn" aria-label={`Move ${SECTION_TITLES[k]} down`} disabled={i === design.section_order.length - 1} onClick={() => move(i, 1)}><Ic i={ArrowDown} /></button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
