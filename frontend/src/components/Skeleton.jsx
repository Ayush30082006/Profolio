// Skeleton handoff: while something loads, a skeleton in the same shape holds its place; when it arrives,
// the real content fades in over it and the skeleton fades out underneath, so nothing jumps or hard-swaps.
import { useEffect, useRef, useState } from "react";
import { COLUMN_TEMPLATES, columnColours, templateById } from "../templates.js";

const FADE_MS = 420;

/** Stack the skeleton and the content in one grid cell and cross-fade between them. */
export function Handoff({ ready, skeleton, children, className = "" }) {
  const wasReady = useRef(ready);            // ready on first paint: no skeleton, no fade
  const [showSk, setShowSk] = useState(!ready);
  useEffect(() => {
    if (!ready) { setShowSk(true); return; }
    const t = setTimeout(() => setShowSk(false), FADE_MS);
    return () => clearTimeout(t);
  }, [ready]);
  return (
    <div className={`ho ${className}`} aria-busy={!ready}>
      {showSk && <div className={`ho-sk${ready ? " out" : ""}`} aria-hidden="true">{skeleton}</div>}
      {ready && <div className={wasReady.current ? "ho-real" : "ho-real in"}>{children}</div>}
    </div>
  );
}

/** One shimmering bar. Width and height in any CSS unit. */
export const Bar = ({ w = "100%", h = "0.9em", r, className = "" }) => (
  <span className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} />
);

const lines = (n, widths = ["96%", "88%", "92%", "70%"]) =>
  Array.from({ length: n }, (_, i) => <Bar key={i} w={widths[i % widths.length]} h="1.5cqw" />);

function Section({ n = 3, head = "34%" }) {
  return <div className="sk-sec"><Bar w={head} h="2.1cqw" />{lines(n)}</div>;
}

/** A resume page in the shape of the template it stands in for (column, header band or plain). */
export function PaperSkeleton({ id = "classic" }) {
  const t = templateById(id);
  if (COLUMN_TEMPLATES.includes(id)) {
    const { side } = columnColours(t.accent);
    if (id === "midnight") {
      return (
        <div className="sk-paper sk-midnight" style={{ "--side": side }}>
          <div className="sk-top"><span className="sk sk-photo sq" /><div className="sk-col"><Bar w="62%" h="4.5cqw" /><Bar w="40%" h="2cqw" />{lines(3)}</div></div>
          <div className="sk-body on-dark"><div className="sk-col"><Section /><Section n={2} /><Section /></div><div className="sk-col"><Section n={4} /><Section n={4} /><Section n={3} /></div></div>
        </div>
      );
    }
    return (
      <div className={`sk-paper sk-cols${id === "mocha" ? " sk-mocha" : ""}`} style={{ "--side": side }}>
        <div className="sk-side on-dark"><span className={`sk sk-photo${id === "mocha" ? "" : " sq"}`} /><Section n={4} head="60%" /><Section n={3} head="60%" /><Section n={2} head="60%" /></div>
        <div className="sk-main"><Bar w="58%" h="4.5cqw" /><Bar w="36%" h="2cqw" /><Section n={3} /><Section n={4} /><Section n={4} /><Section n={2} /></div>
      </div>
    );
  }
  return (
    <div className={`sk-paper sk-plain${id === "modern" ? " sk-modern" : ""}`} style={{ "--accent": t.accent }}>
      <div className="sk-head"><Bar w="46%" h="4.5cqw" className={id === "modern" ? "on-dark" : ""} /><Bar w="64%" h="1.7cqw" className={id === "modern" ? "on-dark" : ""} /></div>
      <Section n={3} /><Section n={3} /><Section n={2} /><Section n={4} /><Section n={4} /><Section n={2} />
    </div>
  );
}

/** The AI engine badge: a pill-shaped skeleton until /api/health answers. */
export function EngineBadge({ engine, title }) {
  return engine
    ? <span className="badge ho-real in" title={title}>{engine}</span>
    : <span className="badge sk-badge" aria-label="Checking the AI model"><Bar w="150px" h="0.85em" /></span>;
}

/** Job match results while the job description is being analysed. */
export function AnalysisSkeleton() {
  const chips = (n) => <div className="chips">{Array.from({ length: n }, (_, i) => <Bar key={i} w={`${56 + ((i * 23) % 40)}px`} h="28px" r="999px" />)}</div>;
  return (
    <section className="form-section analysis sk-analysis" aria-busy="true" aria-label="Analysing the job description">
      <div className="score-row"><span className="sk sk-score" /><div className="sk-col"><Bar w="40%" h="1.2em" /><Bar w="90%" /><Bar w="60%" /></div></div>
      <Bar w="45%" h="1em" />{chips(6)}
      <Bar w="55%" h="1em" />{chips(4)}
      <Bar w="38%" h="1em" />{chips(7)}
    </section>
  );
}

/** Analytics tiles and chart while the summary loads. */
export function StatsSkeleton({ tiles = 8 }) {
  return (
    <>
      <div className="stat-tiles">{Array.from({ length: tiles }, (_, i) => <div className="card stat" key={i}><Bar w="60%" h="0.8em" /><Bar w="38%" h="1.8em" /></div>)}</div>
      <div className="card sk-chart"><Bar w="22%" h="1em" /><Bar w="100%" h="12px" r="999px" /><Bar w="18%" h="12px" r="999px" /></div>
    </>
  );
}
