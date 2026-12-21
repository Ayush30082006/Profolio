// ProFolio landing page ("/"): it opens on the template showcase (every template on an arc, on a
// colour field that changes with each one); the sections below each sit on their own solid colour.
// There is no sign-up: every button goes straight to the builder. Every example below is real engine output on sample text.
import { ArrowRight, Check, House, Prohibit } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { track } from "../analytics.js";
import { api } from "../api.js";
import { FLOW } from "../components/FlowChart.jsx";
import Footer from "../components/Footer.jsx";
import { Ic } from "../components/Icon.jsx";
import { TemplatePick, TemplateShow } from "../components/TemplateShow.jsx";
import { Link } from "../router.jsx";
import { store } from "../store.js";


// Real output of ProFolio's built-in engine (backend/app/services/nlp.py) on these sample lines.
const SAMPLES = [
  {
    typed: "handled building the college fest website using react and firebase",
    result: "Built the college fest website using React and Firebase",
    changes: ["Stronger action verb: ‘Built’", "Capitalised React and Firebase", "Tip: add a number (users, %, time saved) if you have a real one"],
  },
  {
    typed: "was responsible for testing the attendance app and fixing bugs",
    result: "Tested the attendance app and fixed bugs",
    changes: ["Stronger action verb: ‘Tested’", "Kept both verbs in the same tense", "Tip: add a number (users, %, time saved) if you have a real one"],
  },
  {
    typed: "worked on a machine learning project to predict crop yield, got 87% accuracy",
    result: "Developed a machine learning project to predict crop yield, got 87% accuracy",
    changes: ["Stronger action verb: ‘Developed’", "Kept your number exactly: 87%"],
  },
  {
    typed: "helped juniors learn python in coding club",
    result: "Helped juniors learn Python in coding club",
    changes: ["Capitalised Python", "Tip: add a number (users, %, time saved) if you have a real one"],
  },
];

// Real job-match output for the sample resume against the sample job posting.
// one solid colour per section, in page order (taken from the template palette); the page eases between them as you scroll
const SECTION_COLOURS = ["#a9cdf2", "#f4b6d2", "#f6c98d", "#c7c0ee", "#9db4e0", "#e4e1f6", "#a9cdf2", "#f4b6d2"];

// colours mix in OKLab so blue to amber passes through a clean tone, not grey
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
function hexToLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function labToRgb([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return `rgb(${toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)} ${toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)} ${toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)})`;
}
const SECTION_LAB = SECTION_COLOURS.map(hexToLab);

// ---------- the floating header: a pill menu whose white glider slides to the section you're in ----------
const NAV = [["top", "Home"], ["how", "How it works"], ["honest", "Your facts"], ["templates", "Templates"]];   // in page order; "top" is the hero
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Scroll the page to y over a duration that grows with distance; any wheel, touch or key press hands control back. */
function glideTo(y, done) {
  const start = scrollY, dist = y - start;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(dist) < 2) { scrollTo({ top: y, behavior: "instant" }); done(); return; }
  const dur = Math.min(1300, Math.max(560, Math.abs(dist) * 0.32)), t0 = performance.now();
  let raf = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    ["wheel", "touchstart", "keydown"].forEach((ev) => removeEventListener(ev, stop));
    done();
  };
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    scrollTo({ top: start + dist * easeInOutCubic(t), behavior: "instant" });
    if (t < 1) raf = requestAnimationFrame(step); else stop();
  };
  ["wheel", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, stop, { passive: true }));
  raf = requestAnimationFrame(step);
}

function LandingHeader({ hasSaved, onStart, onOpenList }) {
  const navRef = useRef(null), glider = useRef(null), gliding = useRef(false);
  const [active, setActive] = useState(null);
  const [scrolled, setScrolled] = useState(false);

  // move the glider under the active link (it appears in place the first time, then slides)
  useLayoutEffect(() => {
    const g = glider.current, link = active && navRef.current?.querySelector(`a[href="#${active}"]`);
    if (!g) return;
    if (!link) { g.classList.remove("on"); return; }
    const first = !g.classList.contains("on");
    if (first) g.style.transition = "none";
    g.style.transform = `translateX(${link.offsetLeft}px)`;
    g.style.width = `${link.offsetWidth}px`;
    if (first) { void g.offsetWidth; g.style.transition = ""; }
    g.classList.add("on");
  }, [active]);

  // follow the page: the last menu section whose top has passed a line a third of the way down
  useEffect(() => {
    let raf = 0;
    const spy = () => {
      raf = 0;
      setScrolled(scrollY > 24);
      if (gliding.current) return;
      const line = innerHeight * 0.34;
      let cur = null;
      for (const [id] of NAV) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= line) cur = id; }
      setActive(cur);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(spy); };
    spy();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);

  function go(e, id) {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    setActive(id);                       // the glider leaves now, and the page follows it
    gliding.current = true;
    history.replaceState(null, "", `#${id}`);
    glideTo(el.getBoundingClientRect().top + scrollY, () => {
      gliding.current = false;
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      el.focus({ preventScroll: true }); // keyboard and screen-reader users land in the section too
    });
  }

  return (
    <header className={`lp-top lp-show-top${scrolled ? " scrolled" : ""}`}>
      <Link to="/" className="lp-brand" aria-label="ProFolio home"><span className="logo" aria-hidden="true">P</span>ProFolio</Link>
      <nav className="lp-nav" aria-label="Page" ref={navRef}>
        <span className="lp-nav-glider" ref={glider} aria-hidden="true" />
        {NAV.map(([id, label]) => (
          id === "top"
            ? <a key={id} href="#top" className="lp-nav-home" onClick={(e) => go(e, id)} aria-current={active === id ? "location" : undefined}
                aria-label="Home: back to the top" title="Home"><Ic i={House} weight={active === id ? "fill" : "bold"} /></a>
            : <a key={id} href={`#${id}`} onClick={(e) => go(e, id)} aria-current={active === id ? "location" : undefined}>{label}</a>
        ))}
      </nav>
      {hasSaved
        ? <button className="btn lp-login" onClick={(e) => onOpenList(e.currentTarget)}>My resumes</button>
        : <button className="btn lp-login" onClick={() => onStart()}>Start building</button>}
    </header>
  );
}

const MATCH = {
  before: 48,
  after: 55,
  matched: ["React", "JavaScript", "Python", "Flask", "SQL", "Git", "Communication", "Teamwork"],
  inProjects: ["REST APIs", "MySQL", "Docker"],
  missing: ["FastAPI", "PostgreSQL", "Unit Testing", "GitHub", "AWS", "Data Structures", "Algorithms", "OOP", "TypeScript"],
};

export default function Landing({ onStart, onOpenList }) {
  const [sample, setSample] = useState(null);
  const [line, setLine] = useState(null);
  const [addedSkills, setAddedSkills] = useState(false);
  const hasSaved = store.count() > 0;
  const bgRef = useRef(null);

  useEffect(() => { api.sample(true).then(setSample).catch(() => {}); }, []);

  // page colour: hold each section's colour through most of it, then ease into the next across the boundary
  useEffect(() => {
    const bg = bgRef.current;
    let mids = [], raf = 0, last = "";
    function measure() {
      mids = [...document.querySelectorAll("#main > section")].map((n) => { const r = n.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
      paint();
    }
    function paint() {
      raf = 0;
      const y = scrollY + innerHeight / 2, n = Math.min(mids.length, SECTION_LAB.length);
      if (!n) return;
      let lab = SECTION_LAB[n - 1];
      if (y <= mids[0]) lab = SECTION_LAB[0];
      else for (let i = 0; i < n - 1; i++) {
        if (y < mids[i + 1]) {
          const t = Math.min(1, Math.max(0, ((y - mids[i]) / (mids[i + 1] - mids[i]) - 0.28) / 0.44));
          const e = t * t * (3 - 2 * t);
          lab = SECTION_LAB[i].map((v, k) => v + (SECTION_LAB[i + 1][k] - v) * e);
          break;
        }
      }
      const c = labToRgb(lab);
      if (c !== last) { bg.style.backgroundColor = c; last = c; }
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.querySelector("#main"));
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", measure);
    return () => { ro.disconnect(); removeEventListener("scroll", onScroll); removeEventListener("resize", measure); cancelAnimationFrame(raf); };
  }, []);


  // "Use this template": start a new resume in it, straight away
  function useTemplate(t, from) {
    try { sessionStorage.setItem("profolio.template", JSON.stringify({ id: t.id, accent: t.accent })); } catch { /* storage blocked */ }
    track("template_chosen");
    onStart(undefined, from);
  }

  async function fromSample() {
    try {
      const s = await api.sample();
      onStart({ data: s.data, job_description: s.job_description, title: "Sample resume" });
    } catch { onStart(); }
  }

  const chosen = line === null ? null : SAMPLES[line];

  return (
    <div className="lp">
      <div className="lp-bg" ref={bgRef} aria-hidden="true"><div className="lp-bg-rings" /></div>
      {/* ---------- opening: the template showcase (layout of the Stride reference) ---------- */}
      <LandingHeader hasSaved={hasSaved} onStart={onStart} onOpenList={onOpenList} />
      <TemplateShow sample={sample} onUse={useTemplate} />

      <main id="main">
        {/* ---------- 1. what changes ---------- */}
        <section className="lp-band lp-compare" id="how" aria-labelledby="how-title">
          <h2 id="how-title">Same facts. Better words.</h2>
          <div className="lp-pairs">
            {SAMPLES.slice(0, 2).map((s) => (
              <div className="lp-pair" key={s.typed}>
                <div className="lp-typed"><span className="lp-tag">You typed</span><p>{s.typed}</p></div>
                <div className="lp-result"><span className="lp-tag">On your resume</span><p>{s.result}</p></div>
              </div>
            ))}
          </div>
          <p className="lp-note">Real output from ProFolio’s built-in engine. Connect an AI model on the server and the wording can go further, but the facts stay yours.</p>
        </section>

        {/* ---------- 2. try a line ---------- */}
        <section className="lp-band lp-try" aria-labelledby="try-title">
          <div className="lp-try-box">
            <fieldset className="lp-try-pick">
              <legend className="sr-only">Sample lines</legend>
              {SAMPLES.map((s, i) => (
                <label key={s.typed} className={`lp-line ${line === i ? "on" : ""}`}>
                  <input type="radio" name="try-line" checked={line === i} onChange={() => setLine(i)} />
                  {s.typed}
                </label>
              ))}
            </fieldset>
            <div className="lp-try-out" aria-live="polite">
              {chosen ? (
                <>
                  <p className="lp-try-result">{chosen.result}</p>
                  <ul className="lp-try-changes">{chosen.changes.map((c) => <li key={c}><Ic i={Check} weight="bold" /> {c}</li>)}</ul>
                  <button className="btn tiny" onClick={() => setLine(null)}>Reset</button>
                </>
              ) : <p className="lp-try-empty">Pick a sample line to see what ProFolio changes.</p>}
            </div>
          </div>
          <h2 id="try-title">Pick a line. See exactly what changes.</h2>
          <div className="lp-try-act">
            <p>These are samples. In the builder, the same button works on your own lines.</p>
            <button className="btn primary" onClick={() => onStart()}>Try it on my lines</button>
          </div>
        </section>

        {/* ---------- 3. the smallest change, up close ---------- */}
        <section className="lp-band lp-zoom" aria-label="The smallest change">
          <div className="lp-zoom-card">
            <p className="lp-zoom-line">
              <del>worked on</del> <ins>Developed</ins> a machine learning project to predict crop yield, got <mark>87%</mark> accuracy
            </p>
            <p className="lp-zoom-fact">Your numbers stay exactly as you typed them. ProFolio only suggests adding one when you have a real one.</p>
          </div>
        </section>

        {/* ---------- 4. what changes, what never does ---------- */}
        <section className="lp-band lp-cover" id="honest" aria-labelledby="honest-title">
          <h2 id="honest-title">What changes, and what never does</h2>
          <div className="lp-lists">
            <div>
              <h3>ProFolio changes</h3>
              <ul>
                <li><Ic i={Check} weight="bold" /> Weak openings into clear action verbs</li>
                <li><Ic i={Check} weight="bold" /> Capitals, spacing and punctuation</li>
                <li><Ic i={Check} weight="bold" /> A short summary, written from your details</li>
                <li><Ic i={Check} weight="bold" /> Section order, template, font and colour</li>
              </ul>
            </div>
            <div>
              <h3>ProFolio never changes</h3>
              <ul>
                <li><Ic i={Prohibit} weight="bold" /> Your skills: it never adds one you didn’t enter</li>
                <li><Ic i={Prohibit} weight="bold" /> Your projects, internships and employers</li>
                <li><Ic i={Prohibit} weight="bold" /> Your dates, CGPA and numbers</li>
                <li><Ic i={Prohibit} weight="bold" /> Your contact details are never sent to the AI</li>
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- 5. edge case: the job asks for something you don't have ---------- */}
        <section className="lp-band lp-edge" aria-labelledby="edge-title">
          <h2 id="edge-title">Missing a skill the job wants? You see it. It’s never added.</h2>
          <div className="lp-match">
            <p className="lp-match-label">Sample: Riya’s resume against a Software Developer Intern posting</p>
            <div className="lp-score">
              <span className="lp-score-num">{addedSkills ? MATCH.after : MATCH.before}%</span>
              <span className="lp-score-word">{addedSkills ? "Fair match" : "Low match"}</span>
            </div>
            <div className="lp-group">
              <h3>You have these, and the job wants them</h3>
              <div className="chips">{MATCH.matched.map((s) => <span className="chip ok" key={s}>{s}</span>)}</div>
            </div>
            <div className="lp-group">
              <h3>Used in your projects, missing from Skills</h3>
              <div className="chips">
                {MATCH.inProjects.map((s) => <span className={`chip ${addedSkills ? "ok" : "warn"}`} key={s}>{s}</span>)}
                <button className="btn tiny" onClick={() => setAddedSkills(!addedSkills)} aria-pressed={addedSkills}>
                  {addedSkills ? "Undo" : "Add to skills"}
                </button>
              </div>
            </div>
            <div className="lp-group">
              <h3>Missing: shown as things to learn, never added</h3>
              <div className="chips">{MATCH.missing.map((s) => <span className="chip miss" key={s}>{s}</span>)}</div>
            </div>
          </div>
        </section>

        {/* ---------- 6. every template, one card each ---------- */}
        <TemplatePick sample={sample} onUse={useTemplate} />

        {/* ---------- 7. how it works, in order ---------- */}
        <section className="lp-band lp-flow" aria-labelledby="flow-title">
          <h2 id="flow-title">From your details to a PDF</h2>
          <ol className="lp-steps">
            {FLOW.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </section>

        {/* ---------- 8. output + start ---------- */}
        <section className="lp-band lp-output" id="output" aria-labelledby="out-title">
          <div className="lp-out-copy">
            <h2 id="out-title">Download a one-page PDF, ready to upload</h2>
            <ul className="lp-terms">
              <li>Free. No sign-up, no payment.</li>
              <li>Your resume is saved in this browser only. We don’t keep a copy.</li>
              <li>Edit and re-download as often as you like.</li>
            </ul>
          </div>
          <div className="lp-auth lp-start">
            <h3>Start now</h3>
            <p>Type your details, pick a template and download the PDF. It takes about ten minutes.</p>
            <button className="btn primary lp-submit" onClick={() => onStart()}>Build my resume <Ic i={ArrowRight} weight="bold" /></button>
            <button className="btn lp-submit" onClick={fromSample}>Start from the sample resume</button>
            {hasSaved && <button className="link-btn" onClick={(e) => onOpenList(e.currentTarget)}>Open a resume you saved earlier</button>}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
