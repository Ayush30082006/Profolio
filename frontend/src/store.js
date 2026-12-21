// Resumes live in this browser only (localStorage). There are no accounts: nothing is kept on the server.
const KEY = "profolio.resumes";

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
}

function writeAll(all) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (e) {
    const full = e?.name === "QuotaExceededError" || /quota/i.test(e?.message || "");
    throw new Error(full
      ? "Your browser’s storage is full. Delete an old resume or remove a photo, then try again."
      : "This browser blocks saving (private mode or storage turned off). Download your PDF before you close the tab.");
  }
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

export const store = {
  /** Newest first, with just what the list needs. */
  list() {
    return Object.values(readAll())
      .map((r) => ({ id: r.id, title: r.title, template: r.design?.template || "classic", updated_at: r.updated_at }))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },
  get(id) {
    return readAll()[id] || null;
  },
  /** Create (no id) or update a resume. Returns its id. */
  save(id, body) {
    const all = readAll();
    const now = new Date().toISOString();
    id = id || newId();
    all[id] = { ...all[id], ...body, id, created_at: all[id]?.created_at || now, updated_at: now };
    writeAll(all);
    return id;
  },
  /** Change only the name; the card keeps its place in the list (its edit time stays the same). */
  rename(id, title) {
    const all = readAll();
    if (!all[id]) return;
    all[id] = { ...all[id], title };
    writeAll(all);
  },
  remove(id) {
    const all = readAll();
    delete all[id];
    writeAll(all);
  },
  count() {
    return Object.keys(readAll()).length;
  },
};
