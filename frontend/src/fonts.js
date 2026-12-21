// Resume fonts. The same files make the live preview and the PDF (backend/app/services/fonts.py),
// so what you see is what downloads. Helvetica, Times and Courier are PDF built-ins: Regular and Bold only.
export const FONTS = [
  { id: "sans", name: "Helvetica", stack: "Helvetica, Arial, sans-serif", builtin: true },
  { id: "inter", name: "Inter", note: "closest open font to SF Pro" },
  { id: "poppins", name: "Poppins" },
  { id: "roboto", name: "Roboto" },
  { id: "opensans", name: "Open Sans" },
  { id: "lato", name: "Lato" },
  { id: "montserrat", name: "Montserrat" },
  { id: "sourcesans3", name: "Source Sans 3" },
  { id: "nunitosans", name: "Nunito Sans" },
  { id: "worksans", name: "Work Sans" },
  { id: "dmsans", name: "DM Sans" },
  { id: "manrope", name: "Manrope" },
  { id: "ibmplexsans", name: "IBM Plex Sans" },
  { id: "plusjakartasans", name: "Plus Jakarta Sans" },
  { id: "serif", name: "Times", stack: "'Times New Roman', Times, serif", builtin: true, group: "serif" },
  { id: "mono", name: "Courier", stack: "'Courier New', Courier, monospace", builtin: true, group: "mono" },
];

export const WEIGHTS = [
  { value: 300, name: "Light" },
  { value: 400, name: "Regular" },
  { value: 500, name: "Medium" },
  { value: 600, name: "Semibold" },
  { value: 700, name: "Bold" },
];

export const fontById = (id) => FONTS.find((f) => f.id === id) || FONTS[0];
export const fontStack = (id) => {
  const f = fontById(id);
  return f.builtin ? f.stack : `"PF ${f.name}", Helvetica, Arial, sans-serif`;
};
/** Weight the page actually uses: built-ins only have Regular and Bold. */
export const bodyWeight = (id, w = 400) => (fontById(id).builtin ? (w >= 600 ? 700 : 400) : w);
/** Names, headings and bold labels: Bold, or ExtraBold when the text is already heavy (same rule as the PDF). */
export const strongWeight = (id, w = 400) => (fontById(id).builtin ? 700 : w >= 600 ? 800 : 700);
