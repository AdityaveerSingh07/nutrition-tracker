// Understands the text of a nutrition label: finds calories, protein, carbs, fat and fibre,
// and works out whether the numbers are per 100 g or per serving.
import { distance } from './parser.js';

const KEYS = { energy: 'kcal', calories: 'kcal', calorie: 'kcal', protein: 'p', proteins: 'p', carbohydrate: 'c', carbohydrates: 'c', carbs: 'c', carb: 'c', fat: 'f', fats: 'f', fibre: 'b', fiber: 'b', fibres: 'b' };
// Rows we must not mistake for the ones above, such as "Saturated fat" or "Added sugars".
const OTHER = ['saturated', 'saturates', 'trans', 'monounsaturated', 'polyunsaturated', 'unsaturated', 'mufa', 'pufa', 'omega', 'cholesterol', 'sodium', 'salt', 'sugar', 'sugars', 'added', 'includes', 'soluble', 'insoluble', 'starch', 'polyols', 'calcium', 'iron', 'potassium', 'vitamin', 'lactose', 'caffeine', 'taurine', 'bcaa', 'leucine', 'magnesium', 'zinc', 'phosphorus'];
const WORDS = [...Object.keys(KEYS), ...OTHER];

function keyword(word) {
  if (Object.hasOwn(KEYS, word)) return KEYS[word];
  if (OTHER.includes(word)) return 'other';
  if (word.length < 5) return null;
  // Forgive small reading mistakes: "Protien", "Carbohydrale", "Dietary Fibra".
  let best = null, at = 3;
  for (const w of WORDS) {
    if (w.length < 5) continue;
    const max = w.length >= 7 ? 2 : 1, d = distance(word, w, max);
    if (d <= max && d < at) { at = d; best = w; }
  }
  return best && (KEYS[best] || 'other');
}

const tidy = line => line.toLowerCase()
  .replace(/[‘’`´'"“”*†‡]/g, ' ').replace(/[·•]/g, '.')
  .replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d)\s?,\s?(\d)/g, '$1.$2').replace(/(\d)\s?\.\s?(\d)/g, '$1.$2')
  .replace(/\bo(?=\s*(?:g|mg)\b)/g, '0').replace(/\bo(?=\.?\d)/g, '0').replace(/(\d)o(?=\s*(?:m?g|kcal|%|\b))/g, '$10').replace(/\b[li](?=\d)/g, '1')
  .replace(/\(?\bn\s*[x×*]\s*[\d.]+\)?/g, ' ') // Protein (N x 6.25)
  .replace(/\bg(?:ms?|rams?)\b/g, 'g').replace(/(\d)\s*g(?:ms?|rams?)\b/g, '$1g')
  .replace(/[([{]\s*[9q]\s*[)\]}]/g, '(g)') // "Protein (g)" read as "(9)"
  .replace(/k\s?cals?\b|kcai\b|keal\b/g, 'kcal').replace(/k\s?j\b/g, 'kj');

/** Every amount in a piece of text: [{ v, unit, raw }], leaving out percentages. */
function amounts(text, energy) {
  const t = text.replace(/\bper\s*\d+\s*(?:g|ml)\b/g, ' ').replace(/\b(?:nil|trace|traces|zero)\b/g, ' 0 g ');
  return [...t.matchAll(/(?<![\d.a-z])(\d+(?:\.\d+)?)\s*(kcal|cal|kj|mg|mcg|ug|µg|g|ml|%)?(?![a-z\d])/g)]
    .map(m => ({ v: +m[1], unit: m[2] || '', raw: m[1] }))
    .filter(a => a.unit !== '%' && (energy || !/cal|kj/.test(a.unit)))
    .map(a => a.unit === 'mg' ? { ...a, v: a.v / 1000 } : /mcg|ug|µg/.test(a.unit) ? { ...a, v: a.v / 1e6 } : a);
}

/** Splits a line at each nutrient name, so "Fat 3g Protein 5g" gives two rows. */
function rowsOf(line) {
  const rows = [];
  let row = null;
  for (const m of line.matchAll(/[a-z]+|[^a-z]+/g)) {
    const key = /[a-z]/.test(m[0]) && !/\d$/.test(line.slice(0, m.index)) ? keyword(m[0]) : null;
    if (key && !(row?.key === 'other' && key !== 'other' && !/\d/.test(row.text))) rows.push(row = { key, text: '' });
    else if (row) {
      if (m[0] === 'from' && row.key === 'kcal' && !/\d/.test(row.text)) row.key = 'other'; // "Calories from fat"
      row.text += m[0];
    }
  }
  return rows;
}

function energyValues(text) {
  const all = amounts(text, true), kcal = all.filter(a => /cal/.test(a.unit));
  if (kcal.length) return kcal;
  const kj = all.filter(a => a.unit === 'kj'), plain = all.filter(a => !a.unit);
  const head = text.slice(0, text.search(/\d/) < 0 ? 0 : text.search(/\d/));
  const toKcal = list => list.map(a => ({ ...a, v: Math.round(a.v / 4.184), kj: true }));
  if (/kj/.test(head) && !/kcal/.test(head)) return toKcal(plain.length ? plain : kj);
  if (!plain.length) return toKcal(kj);
  // "Energy (kJ/kcal) 2000 478": keep the kcal half of each pair.
  const pair = (a, b) => b && Math.abs(Math.max(a.v, b.v) / (Math.min(a.v, b.v) || 1) - 4.184) < .25;
  if (/kj/.test(head) && plain.length % 2 === 0 && pair(plain[0], plain[1])) return plain.filter((a, i) => a.v < plain[i ^ 1].v);
  return plain;
}

/** Do the calories agree with the protein, carbs and fat? */
export function addsUp({ kcal, p, c, f, b = 0 }) {
  const low = p * 4 + Math.max(0, c - b) * 4 + f * 9, high = p * 4 + c * 4 + b * 4 + f * 9;
  return kcal >= low * .87 - 8 && kcal <= high * 1.13 + 8;
}

/**
 * Returns { n: {kcal,p,c,f,b} with null for anything not found, per: 100 | 'serving' | null,
 * serving: grams or null, unit: 'g' | 'ml', sure: whether everything was found and is consistent }.
 */
export function readLabel(text) {
  const lines = text.split('\n').map(tidy).filter(l => l.trim());
  const found = {};
  let serving = null, has100 = 0, hasServing = 0, unit = 'g', count = 0;
  for (const line of lines) {
    const rows = rowsOf(line);
    for (const r of rows) {
      if (r.key === 'other') continue;
      const v = r.key === 'kcal' ? energyValues(r.text) : amounts(r.text);
      // Prefer kcal over a kJ-only row, and otherwise the first row that has numbers.
      if (v.length && (!found[r.key] || (found[r.key][0].kj && !v[0].kj))) found[r.key] = v;
    }
    if (!rows.length && !/diet|based|daily|adult/.test(line)) {
      const k = amounts(line, true).filter(a => /cal/.test(a.unit));
      if (k.length && (!found.kcal || found.kcal[0].kj)) found.kcal = k;
    }
    // Headings. "% RDA per serve" is a percentage column, which is ignored.
    const head = line.replace(/%[^\d]*?(?:per\s*serv\w*|per\s*portion|$)/g, ' ').replace(/serv\w*\s+per\b/g, ' ');
    const hundred = head.match(/(?<![\d.])100\s?(g|ml|9)?(?![\d.])/);
    const named = !rows.some(r => r.key !== 'other' && /\d/.test(r.text.replace(/100\s?(?:g|ml)/, '')));
    const at = head.search(/\bserv(?:e|ing)\b|\bportion\b/);
    count++;
    if (hundred && named && (hundred[1] || /per/.test(head))) { has100 ||= count * 1000 + hundred.index; if (hundred[1] === 'ml') unit = 'ml'; }
    if (at >= 0) {
      const size = [...head.slice(at).matchAll(/(\d+(?:\.\d+)?)\s?(g|ml)\b/g)].filter(m => +m[1] !== 100 || /size/.test(head)).at(-1)
        || head.slice(at).match(/\((\d{2,3})9\)/); // "(55g)" is often read as "(559)"
      if (size) { serving ??= +size[1]; if (size[2] === 'ml' && !has100) unit = 'ml'; }
      if (!/size/.test(head)) hasServing ||= count * 1000 + at;
    }
  }
  const per = has100 ? 100 : serving || hasServing ? 'serving' : null;

  // With two columns, find which one is "per 100 g": by comparing the numbers if we can, otherwise by the headings.
  let col = has100 && hasServing && hasServing < has100 && Math.floor(hasServing / 1000) === Math.floor(has100 / 1000) ? 1 : 0;
  if (has100 && serving && serving !== 100) {
    let votes = 0;
    for (const v of Object.values(found)) if (v.length > 1 && v[0].v && v[1].v) {
      const r = Math.log(v[0].v / v[1].v), want = Math.log(100 / serving);
      votes += Math.abs(r - want) < .2 ? 1 : Math.abs(r + want) < .2 ? -1 : 0;
    }
    if (votes) col = votes > 0 ? 0 : 1;
  }
  const limit = per === 100 ? 100 : per === 'serving' && serving ? serving * 1.02 : 1000;
  const pick = {};
  for (const k of ['kcal', 'p', 'c', 'f', 'b']) pick[k] = found[k]?.[col] || null;
  const n = Object.fromEntries(Object.entries(pick).map(([k, a]) => [k, a ? a.v : null]));

  // If the calories don't fit, try the usual slips: "8g" read as "89", and a lost decimal point.
  const fixed = new Set(); // values that were repaired or look doubtful
  const macros = ['p', 'c', 'f'];
  if (n.kcal !== null && macros.every(k => n[k] !== null) && !(addsUp(n) && n.p + n.c + n.f <= limit * 1.05)) {
    const options = macros.map(k => {
      const { v, unit: u, raw } = pick[k], list = [v];
      if (!u && /^\d+9$/.test(raw)) list.push(+raw.slice(0, -1));
      if (/^\d{2,}$/.test(raw)) list.push(v / 10);
      return list;
    });
    let best = null;
    options[0].forEach((p, i) => options[1].forEach((c, j) => options[2].forEach((f, l) => {
      const cost = (i > 0) + (j > 0) + (l > 0);
      if (cost && p + c + f <= limit * 1.05 && addsUp({ ...n, p, c, f, b: Math.min(n.b || 0, c / 2) }) && (!best || cost < best.cost)) best = { cost, p, c, f, point: [p, c, f].some((v, x) => v === pick[macros[x]].v / 10 && v) };
    })));
    if (best) macros.forEach(k => { if (n[k] !== best[k]) fixed.add(k); n[k] = best[k]; });
    // If decimal points were lost elsewhere in the column, the fibre figure has most likely lost its own.
    if (best?.point && pick.b && /^\d{2,}$/.test(pick.b.raw)) { n.b /= 10; fixed.add('b'); }
  }
  if (pick.b && !pick.b.unit && n.c !== null && n.b > n.c && /^\d+9$/.test(pick.b.raw)) { n.b = +pick.b.raw.slice(0, -1); fixed.add('b'); }
  for (const k of [...macros, 'b']) if (n[k] !== null && n[k] > limit) n[k] = null;
  if (n.kcal > limit * 9.2) n.kcal = null;

  // "Fibre 40" where the other rows say "6.8" and "31.2" may really be 4.0, and calories can't tell.
  const dots = macros.filter(k => pick[k]?.raw.includes('.')).length;
  if (dots >= 2 && pick.b && /^\d{2,}$/.test(pick.b.raw)) fixed.add('b');
  // The other column is a second copy of every number, so it should agree.
  if (per === 100 && hasServing && serving) for (const k of Object.keys(n)) {
    const other = found[k]?.[1 - col]?.v, want = n[k] * serving / 100;
    if (n[k] !== null && other !== undefined && ![other, other / 10].some(v => Math.abs(v - want) <= Math.max(.55, want * .06))) fixed.add(k);
  }

  const complete = [n.kcal, n.p, n.c, n.f].every(v => v !== null);
  return { n, per, serving, unit, fixed: [...fixed], sure: complete && n.b !== null && !fixed.size && addsUp(n) && (per === 100 || (per === 'serving' && serving > 0)) };
}

/**
 * Joins several readings of one photo. Each value is the one seen most often; `doubt` lists those
 * that were missing, or not read the same way at least twice without repair. Only a result with no doubts is sure.
 */
export function combine(readings) {
  const vote = list => {
    const counts = new Map();
    for (const { v, w } of list) if (v !== null) counts.set(v, (counts.get(v) || 0) + w);
    return [...counts].sort((a, b) => b[1] - a[1])[0] || [null, 0];
  };
  const per = vote(readings.map(r => ({ v: r.per, w: 1 })))[0];
  // Readings that fit the calories count for more than ones that don't.
  const same = readings.filter(r => r.per === per);
  const n = {}, doubt = [];
  for (const k of ['kcal', 'p', 'c', 'f', 'b']) {
    const [v] = vote(same.map(r => ({ v: r.n[k], w: r.sure ? 2 : 1 })));
    n[k] = v;
    if (v === null || same.filter(r => r.n[k] === v && !r.fixed.includes(k)).length < 2) doubt.push(k);
  }
  const [serving] = vote(same.map(r => ({ v: r.serving, w: 1 })));
  const whole = Object.values(n).every(v => v !== null);
  return { n, per, serving, unit: same.some(r => r.unit === 'ml') ? 'ml' : 'g', doubt, sure: whole && !doubt.length && addsUp(n) && (per === 100 || (per === 'serving' && serving > 0)) };
}
