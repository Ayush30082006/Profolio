// Small drawing of a template (not real text): used in the design panel, the dashboard and the landing page.
import { COLUMN_TEMPLATES, columnColours, templateById } from "../templates.js";

export default function TemplateThumb({ id, accent, lines = 6, className = "" }) {
  const col = COLUMN_TEMPLATES.includes(id);
  const a = accent || templateById(id).accent;
  const style = col ? { "--accent": a, "--side": columnColours(a).side, "--band": columnColours(a).band } : { "--accent": a };
  const body = ["t-line", "t-line short", "t-head", "t-line", "t-line", "t-head", "t-line short", "t-line"].slice(0, lines);
  return (
    <span className={`thumb tpl-${id} ${className}`} style={style} aria-hidden="true">
      {col && <span className="t-col" />}
      {col && <span className="t-pic" />}
      <span className="t-name" />
      {body.map((c, i) => <span key={i} className={c} />)}
    </span>
  );
}
