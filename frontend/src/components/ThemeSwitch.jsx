// Light / dark mode, shared by the editor and My resumes. Every visit starts light; a switch to dark lasts until this tab is closed.
import { MoonStars, Sun } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { Ic } from "./Icon.jsx";

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { if (sessionStorage.getItem("profolio.theme") === "dark") return "dark"; } catch { /* storage blocked */ }
    return "light";
  });
  const toggle = () => setTheme((t) => {
    const next = t === "dark" ? "light" : "dark";
    try { sessionStorage.setItem("profolio.theme", next); localStorage.removeItem("profolio.theme"); } catch { /* storage blocked */ }
    return next;
  });
  return [theme, toggle];
}

// A pill with a knob that slides across with a springy overshoot and squashes as it lands.
export default function ThemeSwitch({ theme, onToggle }) {
  const knob = useRef(null);
  const dark = theme === "dark";
  function flip() {
    const k = knob.current;
    if (k) { k.classList.remove("squash"); void k.offsetWidth; k.classList.add("squash"); }
    onToggle();
  }
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`theme-switch${dark ? " dark" : ""}`} onClick={flip}>
      <span className="ts-knob" ref={knob} onAnimationEnd={(e) => e.currentTarget.classList.remove("squash")}>
        <Ic i={dark ? MoonStars : Sun} weight="fill" />
      </span>
    </button>
  );
}
