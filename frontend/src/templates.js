// The six resume templates, shared by the landing page, the editor and the dashboard.
// `show` is the template's colour on the landing-page showcase (dreamy, light enough for ink text).
// `accent` is the colour a template starts with when you pick it in the editor.
export const TEMPLATES = [
  { id: "classic", name: "Classic", note: "Centred, ruled", accent: "#1f4e79", show: "#a9cdf2", photo: false },
  { id: "modern", name: "Modern", note: "Colour header", accent: "#4f46e5", show: "#f4b6d2", photo: false },
  { id: "minimal", name: "Minimal", note: "Clean, no lines", accent: "#111827", show: "#c7c0ee", photo: false },
  { id: "sidebar", name: "Sidebar", note: "Navy side column, photo", accent: "#1b2a47", show: "#9db4e0", photo: true },
  { id: "midnight", name: "Midnight", note: "Photo header, dark body", accent: "#16213f", show: "#f6c98d", photo: true },
  { id: "mocha", name: "Mocha", note: "Warm brown, round photo", accent: "#5c4636", show: "#dcbfa4", photo: true, round: true },
];

export const COLUMN_TEMPLATES = ["sidebar", "midnight", "mocha"];
export const templateById = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];

// ---- colour rules, the same as backend/app/services/pdf_columns.py ----
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = ([r, g, b]) => {
  const ch = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;

/** The side colour: the accent, darkened until white text on it reads at 7:1 or better. */
export function sideColour(accent) {
  let c = /^#[0-9a-f]{6}$/i.test(accent || "") ? rgb(accent) : rgb("#1b2a47");
  for (let i = 0; i < 30 && lum(c) > 0.06; i++) c = mix(c, [0, 0, 0], 0.12);
  return c;
}

/** A lighter tone of the side colour that still keeps white text at 4.5:1 or better. */
export function bandColour(side) {
  for (const t of [0.22, 0.16, 0.1, 0.05, 0]) {
    const c = mix(side, [1, 1, 1], t);
    if (lum(c) <= 0.17) return c;
  }
  return side;
}

export const columnColours = (accent) => {
  const side = sideColour(accent);
  return { side: css(side), band: css(bandColour(side)) };
};

export const initials = (name) =>
  ((name || "").split(/\s+/).filter((p) => /^\p{L}/u.test(p)).slice(0, 2).map((p) => p[0]).join("") || "CV").toUpperCase();
