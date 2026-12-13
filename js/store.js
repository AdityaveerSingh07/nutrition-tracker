// Everything lives in this browser's localStorage.
const KEY = 'nutrilog.v1';
const empty = () => ({ v: 1, profile: null, days: {}, custom: [], choices: {} });

const n0 = (v, max = 1e5) => Number.isFinite(+v) ? Math.min(Math.max(+v, 0), max) : 0;
const str = (v, len) => String(v ?? '').slice(0, len);
const nutrients = n => ({ kcal: n0(n?.kcal), p: n0(n?.p), c: n0(n?.c), f: n0(n?.f), b: n0(n?.b) });
const oneOf = (v, list, d) => list.includes(v) ? v : d;
const clamp = (v, lo, hi, d) => Number.isFinite(+v) && v !== null ? Math.min(Math.max(+v, lo), hi) : d;

/** Accepts anything (an old save, an imported file) and returns a valid state. */
export function clean(raw) {
  const s = empty();
  if (!raw || typeof raw !== 'object') return s;
  const p = raw.profile;
  if (p && typeof p === 'object') s.profile = {
    name: str(p.name, 30), gender: oneOf(p.gender, ['male', 'female', 'other'], 'other'),
    age: Math.round(clamp(p.age, 13, 100, 25)), ft: Math.round(clamp(p.ft, 3, 7, 5)), inch: Math.round(clamp(p.inch, 0, 11, 6)), kg: clamp(p.kg, 25, 250, 65),
    activity: oneOf(p.activity, ['sedentary', 'light', 'moderate', 'high'], 'light'), goal: oneOf(p.goal, ['lose', 'maintain', 'gain'], 'maintain'),
  };
  for (const [key, d] of Object.entries(raw.days || {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(key) || !Array.isArray(d?.entries)) continue;
    s.days[key] = {
      entries: d.entries.filter(e => e && typeof e === 'object').map(e => ({ id: str(e.id, 40) || uid(), t: n0(e.t, 1e14), foodId: str(e.foodId, 80), name: str(e.name, 80), cat: str(e.cat, 12), grams: n0(e.grams), label: str(e.label, 30), n: nutrients(e.n) })),
      targets: d.targets ? nutrients(d.targets) : null,
    };
  }
  if (Array.isArray(raw.custom)) s.custom = raw.custom.filter(f => f?.id && f?.name).map(f => ({
    id: str(f.id, 80), name: str(f.name, 80), cat: 'custom', custom: true, aliases: [], n: nutrients(f.n), units: n0(f.units?.piece) ? { piece: n0(f.units.piece, 5000) } : {},
  }));
  for (const [q, id] of Object.entries(raw.choices || {})) if (typeof id === 'string') s.choices[q] = id;
  return s;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function load() {
  let text = null;
  try { text = localStorage.getItem(KEY); return clean(JSON.parse(text)); }
  catch {
    // Never throw away a save we could not read.
    try { if (text) localStorage.setItem(KEY + '.unreadable', text); } catch { /* storage unavailable */ }
    return empty();
  }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export const erase = () => { try { localStorage.removeItem(KEY); } catch { /* nothing to erase */ } return empty(); };
export const onOtherTab = fn => addEventListener('storage', e => { if (e.key === KEY || e.key === null) fn(); });

/** Adds a backup to what is already here: nothing already logged is removed. */
export function merge(current, raw) {
  const inc = clean(raw);
  const out = clean(current);
  out.profile = out.profile || inc.profile;
  for (const [key, d] of Object.entries(inc.days)) {
    const mine = out.days[key] ||= { entries: [], targets: d.targets };
    const ids = new Set(mine.entries.map(e => e.id));
    mine.entries.push(...d.entries.filter(e => !ids.has(e.id)));
    mine.entries.sort((a, b) => a.t - b.t);
  }
  const ids = new Set(out.custom.map(f => f.id));
  out.custom.push(...inc.custom.filter(f => !ids.has(f.id)));
  out.choices = { ...inc.choices, ...out.choices };
  return out;
}
