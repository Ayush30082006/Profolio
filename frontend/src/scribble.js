// Page transition into the editor: one thick line in the editor's own colour (white by day, near-black in dark mode) scribbles back and
// forth down the screen until it is covered, the next page is swapped in underneath, then the same
// line scribbles away along its own path, revealing the new page as it goes.
//
//   scribbleTo(swap, colour?)  — runs the transition and calls swap() while the screen is fully covered.
// Reduced motion: a short fade in that colour instead. Only the stroke offset animates and the path
// is a handful of segments, so it holds 60 fps on ordinary laptops and phones.

// The scribble takes the colour of the editor it opens: white in light mode, the editor's near-black in dark mode,
// so the line melts into the page it reveals.
const INK = { light: "#ffffff", dark: "oklch(0.145 0.004 270)" };
export function editorTheme() {
  try { return sessionStorage.getItem("profolio.theme") === "dark" ? "dark" : "light"; } catch { return "light"; }
}
const COVER_MS = 720;
const REVEAL_MS = 760;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)"; // ease-in-out: starts and lands softly

let running = false;

/** A hand-drawn zigzag that sweeps edge to edge down the screen, turning just off-screen. */
function scribblePath(w, h, stroke) {
  const step = stroke * 0.5;                     // passes overlap, so no green-free gaps
  const rows = Math.ceil((h + stroke) / step) + 1;
  const over = stroke * 2.4;                     // turn points sit far outside the screen, so the wedges between passes do too
  const jitter = () => (Math.random() - 0.5) * stroke * 0.35;
  let x = -over, y = -stroke * 0.4;
  let d = `M ${x.toFixed(1)} ${y.toFixed(1)}`;
  for (let i = 1; i <= rows; i++) {
    const nx = i % 2 ? w + over : -over;
    const ny = -stroke * 0.4 + i * step;
    // a slight bow through the middle, like a real marker stroke
    const cx = (x + nx) / 2 + jitter();
    const cy = (y + ny) / 2 + (i % 2 ? -1 : 1) * stroke * 0.18 + jitter();
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`;
    x = nx; y = ny;
  }
  return d;
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

export async function scribbleTo(swap, colour = INK[editorTheme()]) {
  if (running) { swap(); return; }
  running = true;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const w = innerWidth, h = innerHeight;
  const stroke = Math.max(120, Math.min(w, h) * 0.28);

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "scribble");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("preserveAspectRatio", "none");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", scribblePath(w, h, stroke));
  path.setAttribute("fill", "none");
  path.style.stroke = colour;
  path.setAttribute("stroke-width", stroke.toFixed(1));
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("pathLength", "1");
  path.style.strokeDasharray = "1 2";            // one dash as long as the path, then a gap
  path.style.strokeDashoffset = "1";             // hidden
  svg.appendChild(path);
  document.body.appendChild(svg);

  try {
    if (reduce) {
      path.style.strokeDashoffset = "0";
      await svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out", fill: "forwards" }).finished;
      swap();
      await nextFrame(); await nextFrame();
      await svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: "ease-in", fill: "forwards" }).finished;
      return;
    }
    // draw on: the dash slides in from the start of the path
    await path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: COVER_MS, easing: EASE, fill: "forwards" }).finished;
    swap();
    // let the new page render and paint under the cover before revealing it
    await nextFrame(); await nextFrame(); await nextFrame();
    // scribble out: the line retracts from its start, along the same path
    await path.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], { duration: REVEAL_MS, easing: EASE, fill: "forwards" }).finished;
  } finally {
    svg.remove();
    running = false;
  }
}
