// Expanding hero reveal: the button you pressed glides to the exact middle of the screen, then the next page
// opens out of it, growing from the button's shape to the full screen. Medium pace: 0.46 s to the middle,
// 0.72 s to open. Uses the View Transitions API (the old page stays as a still underneath); browsers
// without it get a short fade. Reduced motion: straight to the next page.
import { flushSync } from "react-dom";

const MOVE_MS = 460;
const OPEN_MS = 720;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";   // ease-in-out: no sudden start or stop
const LIFT = 1.06;                                // the button grows a touch as it arrives

// what makes the copy look like the button, wherever it is pasted
const LOOK = [
  "display", "align-items", "justify-content", "gap", "box-sizing", "white-space", "text-align",
  "padding-top", "padding-right", "padding-bottom", "padding-left",
  "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-transform", "color",
  "background-color", "background-image", "box-shadow",
  "border-top-width", "border-right-width", "border-bottom-width", "border-left-width",
  "border-top-style", "border-right-style", "border-bottom-style", "border-left-style",
  "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
  "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius",
  "backdrop-filter", "-webkit-backdrop-filter",
];

let running = false;

export async function expandTo(el, swap) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!(el instanceof Element) || reduce) { swap(); return; }
  if (running) return;
  running = true;
  let swapped = false;
  const go = () => { if (!swapped) { swapped = true; flushSync(swap); } };

  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const ghost = el.cloneNode(true);
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("tabindex", "-1");
  for (const p of LOOK) ghost.style.setProperty(p, cs.getPropertyValue(p));
  Object.assign(ghost.style, {
    position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    margin: "0", zIndex: "9998", pointerEvents: "none", transform: "none", transition: "none", animation: "none",
  });
  document.body.appendChild(ghost);
  el.style.visibility = "hidden";

  try {
    // 1. glide to the exact middle
    const dx = innerWidth / 2 - (r.left + r.width / 2);
    const dy = innerHeight / 2 - (r.top + r.height / 2);
    await ghost.animate(
      [{ transform: "translate(0, 0) scale(1)" }, { transform: `translate(${dx}px, ${dy}px) scale(${LIFT})` }],
      { duration: MOVE_MS, easing: EASE, fill: "forwards" },
    ).finished;

    // 2. open the next page out of the button's shape
    const w = r.width * LIFT, h = r.height * LIFT;
    const x = (innerWidth - w) / 2, y = (innerHeight - h) / 2;
    const radius = Math.min(h / 2, (parseFloat(cs.borderTopLeftRadius) || 0) * LIFT);
    const from = `inset(${y}px ${x}px ${y}px ${x}px round ${radius}px)`;
    const to = `inset(0px 0px 0px 0px round 0px)`;

    if (document.startViewTransition) {
      const root = document.documentElement;
      root.classList.add("vt-expand");
      const vt = document.startViewTransition(() => { ghost.remove(); go(); });
      try {
        await vt.ready;
        root.animate({ clipPath: [from, to] }, { duration: OPEN_MS, easing: EASE, fill: "both", pseudoElement: "::view-transition-new(root)" });
        await vt.finished;
      } finally {
        root.classList.remove("vt-expand");
      }
    } else {
      ghost.remove();
      go();
      await document.getElementById("root")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: "ease-out" }).finished;
    }
  } catch {
    ghost.remove();      // if anything fails, still land on the next page
    go();
  } finally {
    el.style.visibility = "";
    running = false;
  }
}

// Back from the editor: the editor (as a still) slides off to the right and your resumes are underneath,
// easing in from a little to the left. 0.56 s. Without View Transitions, or with reduced motion: a plain swap.
const SWIPE_MS = 560;
const SWIPE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";   // quick start, soft landing

export async function swipeBack(swap) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !document.startViewTransition || running) { swap(); return; }
  running = true;
  const root = document.documentElement;
  root.classList.add("vt-swipe");
  try {
    const vt = document.startViewTransition(() => flushSync(swap));
    await vt.ready;
    const opts = { duration: SWIPE_MS, easing: SWIPE_EASE, fill: "both" };
    root.animate({ transform: ["translateX(0)", "translateX(100%)"] }, { ...opts, pseudoElement: "::view-transition-old(root)" });
    root.animate({ transform: ["translateX(-18%)", "translateX(0)"], opacity: [0.7, 1] }, { ...opts, pseudoElement: "::view-transition-new(root)" });
    await vt.finished;
  } catch { /* the swap has already happened; nothing to undo */ } finally {
    root.classList.remove("vt-swipe");
    running = false;
  }
}
