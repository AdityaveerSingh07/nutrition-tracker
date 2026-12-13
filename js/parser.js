// Turns "20g soyabean, 50g paneer and 2 rotis" into foods with nutrients.
const MASS = { g: 1, gm: 1, gms: 1, gr: 1, gram: 1, grams: 1, grm: 1, kg: 1000, kgs: 1000, kilo: 1000, kilos: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6 };
const VOL = { ml: 1, mls: 1, l: 1000, ltr: 1000, litre: 1000, litres: 1000, liter: 1000, liters: 1000 };
const HOUSE = {
  cup: 'cup', cups: 'cup', katori: 'katori', katoris: 'katori', bowl: 'bowl', bowls: 'bowl', glass: 'glass', glasses: 'glass', plate: 'plate', plates: 'plate',
  tbsp: 'tbsp', tbsps: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tsp: 'tsp', tsps: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', spoon: 'tbsp', spoons: 'tbsp', chamach: 'tbsp',
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece', slice: 'slice', slices: 'slice', scoop: 'scoop', scoops: 'scoop', handful: 'handful', handfuls: 'handful',
  serving: 'serving', servings: 'serving', serve: 'serving', serves: 'serving',
  packet: 'packet', packets: 'packet', pack: 'packet', can: 'can', cans: 'can', bottle: 'bottle', bottles: 'bottle', bar: 'bar', bars: 'bar', cube: 'cube', cubes: 'cube', peg: 'peg', pegs: 'peg', shot: 'shot', shots: 'shot',
};
const GENERIC = { cup: 200, katori: 150, bowl: 250, glass: 250, plate: 300, tbsp: 15, tsp: 5, piece: 50, slice: 30, scoop: 30, handful: 30, packet: 50, can: 330, bottle: 500, bar: 40, cube: 20, peg: 30, shot: 30, serving: 100 };
const WORDS = { one: 1, ek: 1, two: 2, do: 2, three: 3, teen: 3, four: 4, char: 4, five: 5, paanch: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: .5, aadha: .5, adha: .5, quarter: .25 };
const FRACTIONS = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
export const MAX_GRAMS = 5000;

const byLength = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const UNIT = `(?:${byLength({ ...MASS, ...VOL, ...HOUSE })})`;
const NUM = '(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*\\.\\d+|\\d+)';
// A number, optionally with a unit. Not "2%", and not glued to letters that aren't a unit ("7up").
const QTY = `${NUM}(?:\\s*x(?=\\s)|\\s*${UNIT}(?![a-z])|(?![\\d.%/a-z]))`;
const quantities = s => [...s.matchAll(new RegExp(QTY, 'g'))].filter(m => m.index === 0 || /[\s(\-:]/.test(s[m.index - 1]));

export const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
function singular(w) {
  if (w.length > 5 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (/(?:toes|goes)$/.test(w)) return w.slice(0, -2);
  return w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
}
const tokens = s => norm(s).split(' ').filter(Boolean).map(singular);

function num(s) {
  return s.trim().split(/\s+/).reduce((t, x) => {
    if (!x.includes('/')) return t + +x;
    const [a, b] = x.split('/');
    return t + (+b ? a / b : 0);
  }, 0);
}

function splitInput(text) {
  let t = ' ' + text.toLowerCase() + ' ';
  t = t.replace(/(\d)?\s*([½¼¾⅓⅔])/g, (_, d, f) => ` ${(+(d || 0) + FRACTIONS[f]).toFixed(3)} `);
  t = t.replace(/\bhalf an? /g, '0.5 ').replace(/\bquarter an? /g, '0.25 ');
  t = t.replace(new RegExp(`(^|[\\s,+&;])(${Object.keys(WORDS).join('|')})(?=\\s)`, 'g'), (_, pre, w) => `${pre}${WORDS[w]}`);
  t = t.replace(/(^|[\n,+&;]|\band)\s*an?\s+/g, '$1 1 ');
  const out = [];
  for (const part of t.split(/[,\n;+&]|\band\b|\baur\b|\bplus\b/)) {
    const s = part.trim();
    if (!s) continue;
    const qs = quantities(s);
    if (qs.length < 2) { out.push(s); continue; }
    if (qs[0].index === 0) { // "20g a 50g b"
      qs.forEach((m, i) => out.push(s.slice(m.index, qs[i + 1]?.index).trim()));
    } else { // "a 20g b 50g"
      let from = 0;
      for (const m of qs) { out.push(s.slice(from, m.index + m[0].length).trim()); from = m.index + m[0].length; }
      if (s.slice(from).trim()) out.push(s.slice(from).trim());
    }
  }
  return out;
}

function readSegment(seg) {
  const [m] = quantities(seg);
  let amount = null, unit = null, rest = seg;
  if (m) {
    const n = m[0].match(new RegExp(`^${NUM}`))[0];
    amount = num(n);
    unit = m[0].slice(n.length).trim() || null;
    if (unit === 'x') unit = null;
    rest = seg.slice(0, m.index) + ' ' + seg.slice(m.index + m[0].length);
  }
  const query = norm(rest).replace(/^(?:of|ka|ki|ke|i ate|ate|i had|had)\s+/, '').replace(/\s+(?:of|ka|ki)$/, '').trim();
  return { amount, unit, query };
}

export function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
function tokenSim(a, b) {
  if (a === b) return 1;
  if (a.length >= 3 && b.startsWith(a)) return .8;
  const max = a.length >= 7 ? 2 : a.length >= 4 ? 1 : 0;
  return max && a[0] === b[0] && distance(a, b, max) <= max ? .75 : 0;
}

const labelCache = new WeakMap();
function labels(food) {
  let l = labelCache.get(food);
  if (!l) {
    l = [food.name, ...(food.aliases || [])].map(x => { const t = tokens(x); return { t, key: t.join('') }; }).filter(x => x.t.length);
    labelCache.set(food, l);
  }
  return l;
}

/** Ranked matches: [{food, score}], score 0..1. */
export function searchFoods(query, foods, limit = 8) {
  const q = tokens(query);
  if (!q.length) return [];
  const key = q.join('');
  const typoMax = key.length >= 8 ? 2 : key.length >= 5 ? 1 : 0;
  const found = [];
  for (const food of foods) {
    let best = 0;
    for (const l of labels(food)) {
      let s;
      if (l.key === key) s = 1;
      else {
        const hits = q.map(x => Math.max(...l.t.map(y => tokenSim(x, y))));
        const coverQ = hits.reduce((a, b) => a + b, 0) / q.length;
        const coverL = Math.min(1, hits.filter(Boolean).length / l.t.length);
        s = coverQ * (.72 + .2 * coverL);
        if (typoMax && key[0] === l.key[0] && distance(key, l.key, typoMax) <= typoMax) s = Math.max(s, .9);
      }
      if (s > best) best = s;
    }
    if (best >= .42) found.push({ food, score: best + (food.custom ? .02 : food.pack ? -.02 : 0) });
  }
  return found.sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length).slice(0, limit);
}

// The list is long and this runs on every key press, so remember recent answers.
const answers = new WeakMap();
function lookUp(query, foods) {
  if (!answers.has(foods)) answers.set(foods, new Map());
  const known = answers.get(foods);
  if (known.size > 200) known.clear();
  if (!known.has(query)) known.set(query, searchFoods(query, foods, 16));
  return known.get(query);
}

export const fmt = n => String(Math.round(n * 100) / 100);
export const scale = (n, grams) => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v * grams / 100]));

function toGrams(amount, unit, food) {
  const units = food.units || {};
  const [first] = Object.keys(units);
  if (unit && MASS[unit]) return { grams: amount * MASS[unit], exact: true };
  if (unit && VOL[unit]) return { grams: amount * VOL[unit] * (units.ml || 1), exact: true };
  if (unit) { const u = HOUSE[unit]; return { grams: amount * (units[u] ?? GENERIC[u]), label: `${fmt(amount)} ${u}` }; }
  if (amount == null) return { grams: first ? units[first] : 100, label: first ? `1 ${first}` : '' };
  // "100 paneer" means grams; "2 eggs" means pieces.
  if (amount >= 20) return { grams: amount, exact: true };
  const u = units.piece ? 'piece' : first;
  return { grams: amount * (u ? units[u] : 100), label: `${fmt(amount)} ${u || 'serving'}` };
}

/** choices: { query: foodId } remembers which food a person means by a word. */
export function parseMeal(text, foods, choices = {}) {
  return splitInput(text).map(seg => {
    const { amount, unit, query } = readSegment(seg);
    if (!query || !/[a-z]/.test(query)) return { query, status: 'incomplete' };
    const matches = lookUp(query, foods);
    const chosen = Object.hasOwn(choices, query) ? foods.find(f => f.id === choices[query]) : null;
    if (!chosen && !(matches[0]?.score >= .5)) return { query, status: 'unknown' };
    const food = chosen || matches[0].food;
    const { grams, label = '', exact = false } = toGrams(amount, unit, food);
    if (!(grams > 0)) return { query, status: 'incomplete' };
    if (grams > MAX_GRAMS) return { query, status: 'toobig' };
    const options = [food, ...matches.map(m => m.food).filter(f => f !== food)].slice(0, 16);
    return { query, status: 'ok', food, grams, label, exact, sure: !!chosen || matches[0].score >= .85, options, n: scale(food.n, grams) };
  });
}
