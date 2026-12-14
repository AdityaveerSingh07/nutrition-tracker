// The food log. It always lives in this browser's localStorage, so the app works offline;
// cloud.js copies it to the signed-in person's account.
//
// Every item carries `m`, the time it was last changed, and deletions leave a marker in `gone`.
// That lets two devices that were both edited offline be combined without losing anything.
const KEY = 'nutrilog.v1';
const empty = () => ({ v: 1, profile: null, days: {}, custom: [], customGone: {}, choices: {}, wiped: 0 });
export const emptyDay = () => ({ entries: [], gone: {}, targets: null });

let last = 0;
/** A change time that is always later than the previous one, and later than `after`. */
export const stamp = (after = 0) => (last = Math.max(Date.now(), last + 1, (after || 0) + 1));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const n0 = (v, max = 1e5) => Number.isFinite(+v) ? Math.min(Math.max(+v, 0), max) : 0;
const time = v => n0(v, 1e14);
const str = (v, len) => String(v ?? '').slice(0, len);
const nutrients = n => ({ kcal: n0(n?.kcal), p: n0(n?.p), c: n0(n?.c), f: n0(n?.f), b: n0(n?.b) });
const oneOf = (v, list, d) => list.includes(v) ? v : d;
const clamp = (v, lo, hi, d) => Number.isFinite(+v) && v !== null ? Math.min(Math.max(+v, lo), hi) : d;
const times = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).map(([k, v]) => [str(k, 80), time(v)]));

function cleanProfile(p) {
  if (!p || typeof p !== 'object') return null;
  return {
    name: str(p.name, 30), gender: oneOf(p.gender, ['male', 'female', 'other'], 'other'),
    age: Math.round(clamp(p.age, 13, 100, 25)), ft: Math.round(clamp(p.ft, 3, 7, 5)), inch: Math.round(clamp(p.inch, 0, 11, 6)), kg: clamp(p.kg, 25, 250, 65),
    activity: oneOf(p.activity, ['sedentary', 'light', 'moderate', 'high'], 'light'), goal: oneOf(p.goal, ['lose', 'maintain', 'gain'], 'maintain'),
    m: time(p.m), ...(p.stepGoal ? { stepGoal: Math.round(clamp(p.stepGoal, 1000, 50000, 8000)) } : {}),
    ...(p.kcalGoal > 0 ? { kcalGoal: Math.round(clamp(p.kcalGoal, 1000, 6000, 2000)) } : {}), // the person's own calorie target
  };
}
// src: 'health' (sent by the phone), 'live' (counted while the app was open) or 'typed'
const cleanSteps = s => ({ n: Math.round(n0(s.n, 2e5)), src: oneOf(s.src, ['health', 'live', 'typed'], 'typed'), m: time(s.m) });
const cleanEntry = e => ({ id: str(e.id, 40) || uid(), t: time(e.t), m: time(e.m ?? e.t), foodId: str(e.foodId, 80), name: str(e.name, 80), cat: str(e.cat, 12), grams: n0(e.grams), label: str(e.label, 30), n: nutrients(e.n) });
const cleanDay = d => ({
  entries: (Array.isArray(d?.entries) ? d.entries : []).filter(e => e && typeof e === 'object').map(cleanEntry),
  gone: times(d?.gone), targets: d?.targets ? { ...nutrients(d.targets), ...(n0(d.targets.steps) ? { steps: Math.round(clamp(d.targets.steps, 1000, 50000, 8000)) } : {}), m: time(d.targets.m) } : null,
  ...(d?.steps && typeof d.steps === 'object' ? { steps: cleanSteps(d.steps) } : {}),
});
const cleanFood = f => ({ id: str(f.id, 80), name: str(f.name, 80), cat: 'custom', custom: true, aliases: [], n: nutrients(f.n), units: Object.fromEntries(['piece', 'serving'].filter(u => n0(f.units?.[u])).map(u => [u, n0(f.units[u], 5000)])), m: time(f.m) });
const isDay = key => /^\d{4}-\d\d-\d\d$/.test(key);

/** Accepts anything (an old save, an imported file, a cloud copy) and returns a valid state. */
export function clean(raw) {
  const s = empty();
  if (!raw || typeof raw !== 'object') return s;
  s.profile = cleanProfile(raw.profile);
  for (const [key, d] of Object.entries(raw.days || {})) if (isDay(key)) s.days[key] = cleanDay(d);
  if (Array.isArray(raw.custom)) s.custom = raw.custom.filter(f => f?.id && f?.name).map(cleanFood);
  s.customGone = times(raw.customGone);
  for (const [q, c] of Object.entries(raw.choices || {})) {
    const id = typeof c === 'string' ? c : c?.id;
    if (typeof id === 'string') s.choices[str(q, 80)] = { id: str(id, 80), m: time(c?.m) };
  }
  if (raw.stepKey && typeof raw.stepKey === 'object') s.stepKey = { id: /^[a-z0-9]{32,64}$/.test(raw.stepKey.id) ? raw.stepKey.id : '', m: time(raw.stepKey.m) };
  s.wiped = time(raw.wiped);
  return s;
}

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

/* ---------- combining two copies ---------- */
/** JSON with sorted keys, so equal data always gives equal text. */
export function canon(x) {
  if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',')}}`;
  return JSON.stringify(x ?? null);
}
// The later change wins. A tie is settled by content, so every device settles it the same way.
const newer = (a, b) => !a ? b : !b ? a : a.m !== b.m ? (a.m > b.m ? a : b) : canon(a) >= canon(b) ? a : b;
function mergeMaps(a, b, pick) {
  const out = { ...a };
  for (const k of Object.keys(b)) out[k] = Object.hasOwn(out, k) ? pick(out[k], b[k]) : b[k];
  return out;
}
function mergeItems(a, b, gone, wiped) {
  const byId = new Map();
  for (const x of [...a, ...b]) byId.set(x.id, newer(byId.get(x.id), x));
  return [...byId.values()].filter(x => x.m > wiped && !(Object.hasOwn(gone, x.id) && gone[x.id] >= x.m));
}
const alive = (x, wiped) => x && wiped && x.m <= wiped ? null : x;

/** Combines two states. The result is the same whichever way round they are given. */
export function merge(a, b) {
  const out = empty();
  const w = out.wiped = Math.max(a.wiped, b.wiped); // "Erase everything" removes whatever is older than this
  out.profile = alive(newer(a.profile, b.profile), w);
  out.customGone = mergeMaps(a.customGone, b.customGone, Math.max);
  out.custom = mergeItems(a.custom, b.custom, out.customGone, w || -1).sort((x, y) => y.m - x.m || (x.id < y.id ? -1 : 1));
  out.choices = Object.fromEntries(Object.entries(mergeMaps(a.choices, b.choices, newer)).filter(([, c]) => alive(c, w)));
  const stepKey = alive(newer(a.stepKey, b.stepKey), w);
  if (stepKey) out.stepKey = stepKey;
  for (const key of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) {
    const x = a.days[key] || emptyDay(), y = b.days[key] || emptyDay();
    const gone = mergeMaps(x.gone, y.gone, Math.max);
    out.days[key] = { gone, entries: mergeItems(x.entries, y.entries, gone, w || -1).sort((p, q) => p.t - q.t || (p.id < q.id ? -1 : 1)), targets: alive(newer(x.targets, y.targets), w) };
    const steps = alive(newer(x.steps, y.steps), w);
    if (steps) out.days[key].steps = steps;
  }
  return out;
}
/** Erases everything in a way other devices will follow. */
export const wipe = state => merge({ ...state, wiped: Math.max(stamp(), ...Object.values(state.days).flatMap(d => [...d.entries.map(e => e.m), d.steps?.m || 0]), state.stepKey?.m || 0) }, empty());

/** Adds a backup to what is already here: nothing already logged is removed or changed. */
export function restore(current, raw) {
  const inc = clean(raw), out = clean(current);
  out.profile ||= inc.profile && { ...inc.profile, m: stamp() };
  for (const [key, d] of Object.entries(inc.days)) {
    const mine = out.days[key] ||= emptyDay();
    const ids = new Set(mine.entries.map(e => e.id));
    for (const e of d.entries) if (!ids.has(e.id)) { mine.entries.push({ ...e, m: stamp(Math.max(e.m, mine.gone[e.id] || 0)) }); delete mine.gone[e.id]; }
    mine.entries.sort((a, b) => a.t - b.t);
    if (d.steps && !mine.steps) mine.steps = { ...d.steps, m: stamp() };
    mine.targets ||= d.targets && { ...d.targets, m: stamp() };
  }
  const ids = new Set(out.custom.map(f => f.id));
  for (const f of inc.custom) if (!ids.has(f.id)) { out.custom.push({ ...f, m: stamp(out.customGone[f.id]) }); delete out.customGone[f.id]; }
  for (const [q, c] of Object.entries(inc.choices)) out.choices[q] ||= { id: c.id, m: stamp() };
  return out;
}

const dayKey = t => { const d = new Date(t), two = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
/**
 * Understands one sent count. An iPhone sends only the number ("6,543"), which belongs to the day it arrived.
 * The Android app adds the day ("6543d20261215"), believed only if it is within two days of arriving.
 */
export function readCount(text, at) {
  const [, n, y, m, d] = /^([\d.,\s]+)(?:d(\d{4})(\d\d)(\d\d))?/.exec(text) || [];
  const sent = y && `${y}-${m}-${d}`, near = sent && [-2, -1, 0, 1].some(x => dayKey(at + x * 864e5) === sent);
  return { key: near ? sent : dayKey(at), n: sent && !near ? 0 : parseFloat((n || '').replace(/[,\s]/g, '')) || 0 };
}

/** Adds step counts sent by the phone: [{ key: day, n }]. They can only raise a day's count, so a late or partial one does no harm. */
export function addSteps(state, counts) {
  let changed = false;
  for (const { key, n } of counts) {
    if (!isDay(key) || !(n > (state.days[key]?.steps?.n ?? 0)) || n > 2e5) continue;
    const day = state.days[key] ||= emptyDay();
    day.steps = { n: Math.round(n), src: 'health', m: stamp(day.steps?.m) };
    changed = true;
  }
  return changed;
}

/* ---------- cloud documents: one per day, plus "meta" for everything else ---------- */
export function toDocs(s) {
  const docs = { ...s.days };
  if (s.profile || s.wiped || s.custom.length || Object.keys(s.customGone).length || Object.keys(s.choices).length || s.stepKey) docs.meta = { ...(s.stepKey ? { stepKey: s.stepKey } : {}), profile: s.profile, custom: s.custom, customGone: s.customGone, choices: s.choices, wiped: s.wiped };
  return docs;
}
export const fromDoc = (id, data) => clean(id === 'meta' ? data : { days: { [id]: data } });
