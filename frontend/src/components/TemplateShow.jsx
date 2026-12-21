// Landing-page template showcase, built on the layout of the "Stride" protein-bar reference:
// 1. an arc of real resume pages on a full-height colour field. The colour grows out from the
//    centre page when the template changes, the name swaps letter by letter, and there's a big
//    outlined counter. Drag, click a side page, use the arrows/keys, or let it autoplay.
// 2. "Pick yours": one coloured card per template, each holding the real template.
// Every page is the same sample resume rendered by the live preview, so only the template changes.
import { ArrowLeft, ArrowRight, Pause, Play, Plus } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { defaultDesign } from "../api.js";
import { TEMPLATES } from "../templates.js";
import { Ic } from "./Icon.jsx";
import { Handoff, PaperSkeleton } from "./Skeleton.jsx";
import ResumePreview from "./ResumePreview.jsx";

const N = TEMPLATES.length;
const mod = (n, m) => ((n % m) + m) % m;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
// CSS-style cubic-bezier solved with Newton steps (same curves as the reference)
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 8; i++) {
      const x = ((ax * s + bx) * s + cx) * s - t, d = (3 * ax * s + 2 * bx) * s + cx;
      if (Math.abs(x) < 1e-5 || !d) break;
      s -= x / d;
    }
    return ((ay * s + by) * s + cy) * s;
  };
}
const easeGlide = bezier(0.25, 0.75, 0.2, 1);
const easeFade = bezier(0.45, 0, 0.25, 1);          // slow in, soft landing: the colours melt rather than switch
const T = { slide: 650, reveal: 900, autoplay: 3600, titleOut: 300, titleIn: 620, stagger: 22 };

// arc slots, in units of the 1440x900 frame, measured from the centre page outwards
const SLOTS = [
  { dx: 0, dy: 0, h: 540, rz: 0, ry: 0 },
  { dx: 390, dy: 34, h: 410, rz: 4, ry: 18 },
  { dx: 690, dy: 66, h: 370, rz: 8, ry: 28 },
  { dx: 960, dy: 104, h: 340, rz: 12, ry: 36 },
];
function slotAt(k) {
  const a = Math.min(Math.abs(k), 3), i = Math.min(Math.floor(a), 2), t = a - i, s = Math.sign(k) || 1;
  const A = SLOTS[i], B = SLOTS[i + 1], L = (p) => A[p] + (B[p] - A[p]) * t;
  return { dx: s * L("dx"), dy: L("dy"), h: L("h"), rz: s * L("rz"), ry: -s * L("ry"), a };
}
const PAGE_W = 818, PAGE_H = 1123;
const designFor = (id) => ({ ...defaultDesign(), template: id, accent: TEMPLATES.find((t) => t.id === id).accent });

function Page({ sample, id }) {
  return (
    <div className="lp-show-paper">
      <Handoff ready={!!sample} skeleton={<PaperSkeleton id={id} />}>
        {sample && <ResumePreview data={sample.data} design={designFor(id)} />}
      </Handoff>
    </div>
  );
}

export function TemplateShow({ sample, onUse, top = null }) {
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = useRef(null), stage = useRef(null), reveal = useRef(null), titleRef = useRef(null), body = useRef(null);
  const items = useRef([]);
  const st = useRef({ pos: 0, target: 0, tween: null, drag: null, rv: null, lastInteract: 0, inView: false, geo: { u: 1, cx: 0, cy: 0 } });
  const [active, setActive] = useState(0);
  const [prev, setPrev] = useState(null);
  const [autoplay, setAutoplay] = useState(!reduce);
  const auto = useRef(autoplay);
  auto.current = autoplay;

  const activeRef = useRef(0);
  function select(f, dir) {
    if (f === activeRef.current) return;
    setPrev({ i: activeRef.current, dir, key: performance.now() });
    activeRef.current = f;
    setActive(f);
    startReveal(TEMPLATES[f].show);
  }

  function goTo(to, dur) {
    const s = st.current;
    const from = s.pos;
    dur = dur ?? (reduce ? 0 : T.slide + Math.max(0, Math.round(Math.abs(to - from)) - 1) * 160);
    s.target = to;
    s.lastInteract = performance.now();
    select(mod(Math.round(to), N), to >= from ? 1 : -1);
    if (!dur) { s.pos = to; s.tween = null; return; }
    s.tween = { from, to, start: performance.now(), dur };
  }

  // the hero colour cross-fades to the new template's colour (the new colour fades in over the old one).
  // If you switch again mid-fade, the blend you can see becomes the new starting colour, so nothing jumps.
  function startReveal(colour) {
    const s = st.current, el = root.current;
    if (!el) return;
    if (reduce) { el.style.setProperty("--show", colour); return; }
    if (s.rv) {
      const p = easeFade(clamp((performance.now() - s.rv.start) / T.reveal));
      el.style.setProperty("--show", `color-mix(in oklab, ${s.rv.c} ${(p * 100).toFixed(1)}%, ${s.rv.base})`);
    }
    const base = getComputedStyle(el).getPropertyValue("--show").trim() || TEMPLATES[0].show;
    s.rv = { c: colour, base, start: performance.now() };
    reveal.current.style.background = colour;
    reveal.current.style.opacity = "0";
  }

  // scroll handoff: as the hero leaves, its content fades and settles back as one group
  useEffect(() => {
    if (reduce) return;
    const el = root.current, b = body.current;
    let raf = 0, last = -1;
    function apply() {
      raf = 0;
      const h = el.offsetHeight || 1;
      const p = clamp(-el.getBoundingClientRect().top / h);
      if (Math.abs(p - last) < 0.001) return;
      last = p;
      const e = p * p * (3 - 2 * p);                       // smoothstep, no linear edges
      b.style.opacity = String(1 - clamp((p - 0.1) / 0.6) ** 1.4);
      b.style.transform = p ? `translate3d(0, ${(e * h * 0.06).toFixed(1)}px, 0) scale(${(1 - e * 0.05).toFixed(4)})` : "";
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(apply); };
    apply();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, [reduce]);

  // layout + frame loop
  useEffect(() => {
    const s = st.current, el = root.current;
    el.style.setProperty("--show", TEMPLATES[0].show);
    function measure() {
      const vw = el.clientWidth, vh = el.clientHeight, mobile = vw < 820;
      const u = mobile ? Math.min(vw / 470, vh / 900) : Math.min(vw / 1440, vh / 900);
      s.geo = { u, mobile, cx: vw / 2, cy: mobile ? vh * 0.5 : vh * 0.48 };
      el.style.setProperty("--u", `${u}px`);
      el.style.setProperty("--cy", `${s.geo.cy}px`);
    }
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { s.inView = e.isIntersecting; }, { threshold: 0.35 });
    io.observe(el);

    let raf = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (s.tween) {
        const t = clamp((now - s.tween.start) / s.tween.dur);
        s.pos = lerp(s.tween.from, s.tween.to, easeGlide(t));
        if (t >= 1) s.tween = null;
      }
      if (auto.current && s.inView && !s.tween && !s.drag && !document.hidden && now - s.lastInteract > T.autoplay) goTo(s.target + 1);
      // colour field: the new colour fades in over the whole hero
      if (s.rv) {
        const t = clamp((now - s.rv.start) / T.reveal);
        reveal.current.style.opacity = easeFade(t).toFixed(3);
        if (t >= 1) {
          el.style.setProperty("--show", s.rv.c);
          reveal.current.style.opacity = "0";
          s.rv = null;
        }
      }
      if (!s.inView && !s.tween) return;
      const { u, cx, cy } = s.geo;
      items.current.forEach((node, j) => {
        if (!node) return;
        const k = mod(j - s.pos + N / 2, N) - N / 2;     // nearest way round the loop
        const sl = slotAt(k);
        const bob = reduce ? 0 : Math.sin((now / 4600) * Math.PI * 2 + j * 1.37);
        const x = cx + sl.dx * u, y = cy + sl.dy * u - (bob * 0.5 + 0.5) * 9 * u;
        const scale = (sl.h * u) / PAGE_H;
        const op = sl.a <= 2.2 ? 1 : Math.max(0, 1 - (sl.a - 2.2) / 0.6);
        node.style.transform =
          `translate3d(${x - PAGE_W / 2}px, ${y - PAGE_H / 2}px, ${-sl.a * 34 * u}px) rotateZ(${sl.rz + bob * 0.4}deg) rotateY(${sl.ry}deg) scale(${scale})`;
        node.style.opacity = op;
        node.style.zIndex = String(10 - Math.round(sl.a * 2));
        node.style.visibility = op < 0.01 ? "hidden" : "visible";
        node.dataset.k = Math.round(k);
      });
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the name swaps letter by letter: old letters drop out, new ones rise in
  useEffect(() => {
    const el = titleRef.current;
    if (!el || reduce || !prev) return;
    const dir = prev.dir;
    el.querySelectorAll(".lp-show-ln.out .c").forEach((c, i) => c.animate(
      [{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${-110 * dir}%)`, opacity: 0 }],
      { duration: T.titleOut, delay: i * T.stagger * 0.5, easing: "cubic-bezier(.45,0,.75,.3)", fill: "forwards" }));
    el.querySelectorAll(".lp-show-ln.in .c").forEach((c, i) => c.animate(
      [{ transform: `translateY(${110 * dir}%)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }],
      { duration: T.titleIn, delay: 120 + i * T.stagger, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }));
    const t = setTimeout(() => setPrev(null), T.titleOut + 500);
    return () => clearTimeout(t);
  }, [prev, reduce]);

  // drag the arc; a tap on a side page brings it to the centre
  function onPointerDown(e) {
    if (e.button !== 0 || e.target.closest("button")) return;
    const s = st.current;
    s.drag = { id: e.pointerId, x0: e.clientX, pos0: s.pos, moved: false, lx: e.clientX, lt: performance.now(), v: 0 };
  }
  function onPointerMove(e) {
    const s = st.current, d = s.drag;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.abs(e.clientX - d.x0) > 6) {
      d.moved = true; s.tween = null; d.pos0 = s.pos; d.x0 = e.clientX;
      try { stage.current.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      root.current.classList.add("dragging");
    }
    if (!d.moved) return;
    const slotPx = 390 * s.geo.u, now = performance.now();
    s.pos = d.pos0 - (e.clientX - d.x0) / slotPx;
    d.v = lerp(d.v, -(e.clientX - d.lx) / slotPx / Math.max(1, now - d.lt), 0.4);
    d.lx = e.clientX; d.lt = now; s.lastInteract = now;
    const r = Math.round(s.pos);
    if (r !== Math.round(s.target)) { select(mod(r, N), r > s.target ? 1 : -1); s.target = r; }
  }
  function onPointerUp(e, cancel) {
    const s = st.current, d = s.drag;
    if (!d || e.pointerId !== d.id) return;
    s.drag = null;
    root.current.classList.remove("dragging");
    if (!d.moved) {
      if (cancel) return;
      const page = e.target.closest("[data-k]");
      const k = page ? Number(page.dataset.k) : 0;
      if (k) goTo(Math.round(s.target) + k);
      return;
    }
    const to = Math.round(s.pos + clamp(d.v * 220, -2, 2));
    goTo(to, reduce ? 0 : Math.max(380, T.slide * Math.min(1, Math.abs(to - s.pos) + 0.35)));
  }
  function onKey(e) {
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(st.current.target + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(st.current.target - 1); }
  }

  const t = TEMPLATES[active];
  const letters = (name) => name.toUpperCase().split("").map((ch, i) => <span className="c" key={i}>{ch}</span>);

  return (
    <section className="lp-show" id="top" ref={root} aria-labelledby="show-title" onKeyDown={onKey}>
      {/* the colour field runs past the hero and eases out into the sky below */}
      <div className="lp-show-fill" aria-hidden="true">
        <div className="lp-show-rings" />
        <div className="lp-show-reveal" ref={reveal} />
      </div>
      {top}
      <div className="lp-show-body" ref={body}>
      <h1 id="show-title" className="lp-show-head">Your best work,<br />on one page</h1>
      <p className="lp-show-cap">ProFolio turns your education, projects and skills into a one-page resume and PDF. It never adds skills you don’t have. Below: the same sample resume in every template.</p>

      <div className="lp-show-stage" ref={stage} aria-roledescription="carousel" aria-label="Templates" onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={(e) => onPointerUp(e, false)} onPointerCancel={(e) => onPointerUp(e, true)}>
        {TEMPLATES.map((tp, j) => (
          <div key={tp.id} className="lp-show-item" ref={(n) => (items.current[j] = n)} aria-hidden={j !== active}
            role="group" aria-roledescription="slide" aria-label={`${tp.name} template, ${j + 1} of ${N}`}>
            <Page sample={sample} id={tp.id} />
          </div>
        ))}
      </div>

      <div className="lp-show-controls">
        <button className="lp-arrow" onClick={() => goTo(st.current.target - 1)} aria-label="Previous template"><Ic i={ArrowLeft} weight="bold" /></button>
        <button className="btn primary lp-show-use" onClick={(e) => onUse(t, e.currentTarget)}>Use {t.name} <Ic i={ArrowRight} weight="bold" /></button>
        <button className="lp-arrow" onClick={() => goTo(st.current.target + 1)} aria-label="Next template"><Ic i={ArrowRight} weight="bold" /></button>
      </div>

      <p className="lp-show-title" ref={titleRef} aria-hidden="true">
        <span className="lp-show-swap">
          {prev && !reduce && <span className="lp-show-ln out" key={`o${prev.key}`}>{letters(TEMPLATES[prev.i].name)}</span>}
          <span className="lp-show-ln in" key={`i${active}-${prev?.key ?? 0}`}>{letters(t.name)}</span>
        </span>
      </p>
      <p className="sr-only" aria-live="polite">{t.name} template, {active + 1} of {N}: {t.note}</p>
      <p className="lp-show-count" aria-hidden="true">{String(active + 1).padStart(2, "0")}</p>
      <button className="lp-show-auto" onClick={() => { setAutoplay(!autoplay); st.current.lastInteract = performance.now(); }}
        aria-pressed={autoplay} aria-label="Autoplay templates">
        <i><Ic i={autoplay ? Pause : Play} weight="fill" /></i><span className="lp-show-auto-t">Autoplay</span>
      </button>
      </div>
    </section>
  );
}

export function TemplatePick({ sample, onUse }) {
  const fine = typeof matchMedia !== "undefined" && matchMedia("(hover:hover) and (pointer:fine)").matches
    && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tilt(e) {
    if (!fine) return;
    const c = e.currentTarget, r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    c.style.transform = `translateY(-8px) rotateX(${-y * 10}deg) rotateY(${x * 10}deg)`;
  }
  return (
    <section className="lp-pick" id="templates" aria-labelledby="pick-title">
      <h2 id="pick-title" className="lp-pick-head">Pick<br />yours</h2>
      <p className="lp-pick-cap">Six templates, the same facts. Switch any time in the editor, along with the font, size, colour and section order.</p>
      <ul className="lp-pick-cards">
        {TEMPLATES.map((t) => (
          <li key={t.id} className="lp-pick-card" style={{ "--c": t.show }} onPointerMove={tilt}
            onPointerLeave={(e) => { e.currentTarget.style.transform = ""; }}>
            <h3>{t.name}</h3>
            <div className="lp-pick-page" aria-hidden="true">
              <Handoff ready={!!sample} skeleton={<PaperSkeleton id={t.id} />}>
                {sample && <ResumePreview data={sample.data} design={designFor(t.id)} />}
              </Handoff>
            </div>
            <p className="lp-pick-note">{t.note}</p>
            <button className="lp-pick-add" onClick={(e) => onUse(t, e.currentTarget)} aria-label={`Use the ${t.name} template`}>
              <Ic i={Plus} weight="bold" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
