// Crop your own photo, entirely in this browser: drag to move it, zoom with the slider, wheel or + / -,
// arrow keys nudge it. The result is a 600 × 600 JPEG (re-encoding also drops EXIF data such as GPS).
import { ArrowsOutCardinal, Check, MagnifyingGlassMinus, MagnifyingGlassPlus, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ic } from "./Icon.jsx";

const OUT = 600;     // output size in pixels
const MAX_ZOOM = 4;

export default function PhotoCropper({ src, round, onDone, onCancel }) {
  const box = useRef(null);
  const dialog = useRef(null);
  const [img, setImg] = useState(null);         // natural size
  const [size, setSize] = useState(300);        // crop box size on screen
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // image centre offset from box centre, in screen px
  const drag = useRef(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize(e.contentRect.width));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  // focus the dialog, keep Tab inside it, Escape cancels
  useEffect(() => {
    const prev = document.activeElement;
    dialog.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onCancel(); }
      if (e.key !== "Tab") return;
      const items = [...dialog.current.querySelectorAll("button, input, [tabindex='0']")];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); if (prev && document.contains(prev)) prev.focus(); };
  }, [onCancel]);

  // the image covers the box at zoom 1; never let it leave a gap
  const base = img ? size / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const w = img ? img.naturalWidth * base * zoom : size;
  const h = img ? img.naturalHeight * base * zoom : size;
  const clamp = (p, z = zoom) => {
    const ww = img ? img.naturalWidth * base * z : size, hh = img ? img.naturalHeight * base * z : size;
    const mx = (ww - size) / 2, my = (hh - size) / 2;
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  };
  const setZ = (z) => { const nz = Math.max(1, Math.min(MAX_ZOOM, z)); setZoom(nz); setPos((p) => clamp(p, nz)); };

  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: pos };
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    setPos(clamp({ x: d.start.x + e.clientX - d.x, y: d.start.y + e.clientY - d.y }));
  }
  const up = () => { drag.current = null; };
  function key(e) {
    const step = e.shiftKey ? 20 : 5;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) { e.preventDefault(); setPos((p) => clamp({ x: p.x + moves[e.key][0], y: p.y + moves[e.key][1] })); }
    if (e.key === "+" || e.key === "=") { e.preventDefault(); setZ(zoom + 0.1); }
    if (e.key === "-") { e.preventDefault(); setZ(zoom - 0.1); }
  }
  // wheel zoom needs a non-passive listener to stop the page scrolling
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e) => { e.preventDefault(); setZ(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  function save() {
    if (!img) return;
    const k = img.naturalWidth / w;                     // screen px -> image px
    const sx = (w / 2 - pos.x - size / 2) * k, sy = (h / 2 - pos.y - size / 2) * k;
    const c = document.createElement("canvas");
    c.width = c.height = OUT;
    const g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, OUT, OUT);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, sx, sy, size * k, size * k, 0, 0, OUT, OUT);
    onDone(c.toDataURL("image/jpeg", 0.88));
  }

  // rendered on <body>: the glass panel's backdrop blur would otherwise trap a fixed overlay inside the panel
  return createPortal(
    <div className="modal-bg crop-bg">
      <div className="modal crop" role="dialog" aria-modal="true" aria-labelledby="crop-title" tabIndex={-1} ref={dialog}>
        <div className="crop-head">
          <h2 id="crop-title">Crop your photo</h2>
          <button className="icon-btn" onClick={onCancel} aria-label="Cancel and close"><Ic i={X} /></button>
        </div>
        <p className="muted small">Drag to move, zoom to fit your face. {round ? "This template shows it in a circle." : "This template shows it as a square."}</p>
        <div className={`crop-box${round ? " round" : ""}`} ref={box} tabIndex={0} role="application"
          aria-label="Photo crop area. Arrow keys move the photo, plus and minus zoom."
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
          {img && <img src={src} alt="" draggable={false}
            style={{ width: w, height: h, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` }} />}
          <span className="crop-grid" aria-hidden="true" />
          <span className="crop-hint" aria-hidden="true"><Ic i={ArrowsOutCardinal} /> Drag</span>
        </div>
        <div className="crop-zoom">
          <button className="icon-btn" onClick={() => setZ(zoom - 0.2)} aria-label="Zoom out" disabled={zoom <= 1}><Ic i={MagnifyingGlassMinus} /></button>
          <input type="range" min="1" max={MAX_ZOOM} step="0.01" value={zoom} onChange={(e) => setZ(Number(e.target.value))} aria-label="Zoom" />
          <button className="icon-btn" onClick={() => setZ(zoom + 0.2)} aria-label="Zoom in" disabled={zoom >= MAX_ZOOM}><Ic i={MagnifyingGlassPlus} /></button>
        </div>
        <div className="crop-actions">
          <button className="btn ghost" onClick={onCancel}>Cancel</button>
          <button className="btn primary" onClick={save} disabled={!img}><Ic i={Check} weight="bold" /> Use this crop</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
