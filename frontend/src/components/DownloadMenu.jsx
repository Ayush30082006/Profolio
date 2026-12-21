// "Download" with a menu: PDF, PNG or JPG. The menu grows out of the corner nearest the button
// (origin-aware), so it reads as coming from it; it closes faster than it opens.
import { CaretDown, DownloadSimple, FileJpg, FilePdf, FilePng } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Ic } from "./Icon.jsx";
import { Ring } from "./Loaders.jsx";

const FORMATS = [
  { id: "pdf", label: "PDF", note: "Best for job applications", icon: FilePdf },
  { id: "png", label: "PNG", note: "Sharp image for sharing", icon: FilePng },
  { id: "jpg", label: "JPG", note: "Smaller image file", icon: FileJpg },
];

export default function DownloadMenu({ onPick, busy }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const btn = useRef(null), menu = useRef(null), wrap = useRef(null);

  const close = (refocus = true) => {
    if (!open) return;
    setClosing(true);
    setTimeout(() => { setOpen(false); setClosing(false); }, 120);
    if (refocus) btn.current?.focus();
  };

  // place the menu under the button, right-aligned if the button is on the right half of the screen,
  // and grow it from the point under the button's centre
  useLayoutEffect(() => {
    if (!open || !menu.current || !btn.current) return;
    const b = btn.current.getBoundingClientRect(), m = menu.current;
    const right = b.left + b.width / 2 > innerWidth / 2;
    m.style.left = right ? "auto" : "0";
    m.style.right = right ? "0" : "auto";
    const mw = m.offsetWidth;
    const ox = right ? mw - b.width / 2 : b.width / 2;
    m.style.transformOrigin = `${Math.max(12, Math.min(mw - 12, ox))}px top`;
    m.querySelector('[role="menuitem"]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!wrap.current?.contains(e.target)) close(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  });

  function onKey(e) {
    const items = [...(menu.current?.querySelectorAll('[role="menuitem"]') || [])];
    const i = items.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === "Tab") close(false);
  }

  return (
    <div className="dl" ref={wrap}>
      <button ref={btn} className="btn glass-pdf dl-btn" aria-haspopup="menu" aria-expanded={open} disabled={!!busy}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); } }}>
        {busy
          ? <><Ring /> Preparing {busy.toUpperCase()}…</>
          : <><Ic i={DownloadSimple} weight="bold" /> Download <Ic i={CaretDown} weight="bold" className="ic dl-caret" /></>}
      </button>
      {open && (
        <div ref={menu} className={`dl-menu${closing ? " out" : ""}`} role="menu" aria-label="Download as" onKeyDown={onKey}>
          {FORMATS.map((f) => (
            <button key={f.id} role="menuitem" tabIndex={-1} className="dl-item"
              onClick={() => { close(); onPick(f.id); }}>
              <Ic i={f.icon} weight="duotone" />
              <span className="dl-text"><b>{f.label}</b><span>{f.note}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
