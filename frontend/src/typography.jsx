// Small typography helpers shared by the UI and the resume preview.

const OPENING_QUOTES = /^[\s]*["'\u201C\u2018\u00AB]/;

// Class name that hangs a leading quote mark outside the text block.
export const hang = (text) => (OPENING_QUOTES.test(text || "") ? "hang" : undefined);

// Render “quoted terms” as <mark> highlights (the quote marks are dropped).
export function withMarks(text) {
  const parts = (text || "").split(/\u201C([^\u201D]+)\u201D/g);
  return parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}
