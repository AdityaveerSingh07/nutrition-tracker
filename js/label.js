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

// The reader often drops the spaces between words ("TotalFat", "Servingsize50g"), so known words are pulled apart again.
const PARTS = [...new Set([...WORDS.filter(w => w.length > 2), 'nutritional', 'nutrition', 'information', 'approximate', 'approx', 'average', 'values', 'value', 'typical', 'quantity', 'amount', 'servings', 'serving', 'serve', 'size', 'portion', 'per', 'pack', 'packet', 'pouch', 'container', 'total', 'dietary', 'of', 'which', 'and', 'acids', 'acid', 'fatty', 'from', 'contribution', 'rda', 'daily', 'facts', 'number', 'kcal', 'mono', 'poly', 'includes', 'in', 'the', 'not', 'more', 'than', 'content'])].sort((a, b) => b.length - a.length);
function pullApart(word) {
  if (word.length < 6 || PARTS.includes(word)) return word;
  // Fewest leftover letters wins; a word is only split when nearly all of it is known words.
  const best = [{ cost: 0, at: -1, known: false }];
  for (let i = 1; i <= word.length; i++) {
    best[i] = { cost: best[i - 1].cost + 1, at: i - 1, known: false };
    for (const p of PARTS) if (word.endsWith(p, i) && best[i - p.length].cost + .1 < best[i].cost) best[i] = { cost: best[i - p.length].cost + .1, at: i - p.length, known: true };
  }
  const out = [];
  let loose = 0;
  for (let i = word.length; i > 0; i = best[i].at) {
    const part = word.slice(best[i].at, i);
    if (best[i].known) out.unshift(' ' + part + ' '); else { out.unshift(part); loose++; }
  }
  return loose <= Math.max(2, word.length * .25) ? out.join('').trim() : word;
}
const tidy = line => line.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  .replace(/[a-z]{6,}/g, pullApart).replace(/\b(per|serve|serving|size|portion)(?=\d)/g, '$1 ')
  .replace(/[<>≤~≈]/g, ' ').replace(/\b(?:k?cal|kj|m?c?g|[µμ]g)\s*\/\s*100\s*(?:g|ml)\b/g, ' ') // a units column, "g/100g"
  .replace(/,\s*9(?=\s+\d)/g, ' ') // "Protein, g 3.7" read as "Protein,9 3.7"
  .replace(/[‘’`´'"“”*†‡]/g, ' ').replace(/[·•]/g, '.')
  .replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d)\s?,\s?(\d)/g, '$1.$2').replace(/(\d)\s?\.\s?(\d)/g, '$1.$2')
  .replace(/\bo(?=\s*(?:g|mg)\b)/g, '0').replace(/\bo(?=\.?\d)/g, '0').replace(/(\d)o(?=\s*(?:m?g|kcal|%|\b))/g, '$10').replace(/\b[li](?=\d)/g, '1')
  .replace(/\(?\bn\s*[x×*]\s*[\d.]+\)?/g, ' ') // Protein (N x 6.25)
  .replace(/\bg(?:ms?|rams?)\b/g, 'g').replace(/(\d)\s*g(?:ms?|rams?)\b/g, '$1g')
  .replace(/[([{]\s*[9q]\s*[)\]}]/g, '(g)') // "Protein (g)" read as "(9)"
  .replace(/(?<![a-z])k\s?cals?\b|(?<![a-z])k[ceoa][aeo]?[li1]\b/g, 'kcal').replace(/k\s?j\b/g, 'kj');

/** Pulls apart columns that were read as one number: "283.0141.57.1" is 283.0, 141.5 and 7.1 (columns share their number of decimals). */
function splitNumbers(text) {
  return text.replace(/\d+(?:\.\d+){2,}/g, all => {
    const places = all.length - all.lastIndexOf('.') - 1, parts = all.split('.');
    if (parts.slice(1, -1).some(p => p.length <= places)) return all;
    return parts.map((p, i) => i === 0 || i === parts.length - 1 ? p : p.slice(0, places) + ' ' + p.slice(places)).join('.');
  });
}

/** Every amount in a piece of text: [{ v, unit, raw }], leaving out percentages. */
function amounts(text, energy) {
  const t = splitNumbers(text).replace(/\bper\s*\d+\s*(?:g|ml)\b/g, ' ').replace(/\b(?:nil|trace|traces|zero)\b/g, ' 0 g ');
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

/** Whether a line names one of the five values we look for. */
export const hasNutrient = line => rowsOf(tidy(line)).some(r => r.key !== 'other');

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

/** Numbers no food can have: over 900 kcal per 100 g (pure fat), or more than 100 g of nutrients in it. */
const tooMuch = ({ kcal, p, c, f }, grams) => (kcal || 0) > 9.1 * grams || (p || 0) + (c || 0) + (f || 0) > 1.05 * grams;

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
  const spare = [], top = []; // rows of numbers whose name could not be read; sizes named above the table
  let fibreRow = false, serving = null, has100 = 0, hasServing = 0, unit = 'g', count = 0;
  for (const line of lines) {
    const rows = rowsOf(line);
    for (const r of rows) {
      if (r.key === 'other') continue;
      if (r.key === 'b') fibreRow = true;
      const v = r.key === 'kcal' ? energyValues(r.text) : amounts(r.text);
      // Prefer kcal over a kJ-only row, and otherwise the first row that has numbers.
      if (v.length && (!found[r.key] || (found[r.key][0].kj && !v[0].kj))) found[r.key] = v;
    }
    if (!rows.length) { const v = amounts(line); if (v.length) spare.push(v); }
    if (!Object.keys(found).length) for (const m of line.matchAll(/(?<![\d.])(\d+(?:\.\d+)?)\s?(g|ml)\b/g)) if (+m[1] !== 100 && +m[1] > 0) top.push(+m[1]);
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
      const sizes = [...head.slice(at).matchAll(/(\d+(?:\.\d+)?)\s?(g|ml)\b/g)].filter(m => +m[1] > 0);
      const size = sizes.filter(m => +m[1] !== 100).at(-1) || (/size/.test(head) && sizes.at(-1))
        || head.slice(at).match(/\((\d{2,3})9\)/); // "(55g)" is often read as "(559)"
      if (size) { serving ??= +size[1]; if (size[2] === 'ml' && !has100) unit = 'ml'; }
      const column = head.search(/\bper\s*serv|\bper\s*portion/);
      if (!/size/.test(head) || column >= 0) hasServing ||= count * 1000 + (column >= 0 ? column : at);
    }
    const other = named && hundred && [...head.matchAll(/(?<!\d)(\d+(?:\.\d+)?)\s?(?:g|ml)\b/g)].find(m => +m[1] !== 100 && +m[1] > 0); // "Per 32g  Per 100g"
    if (other) { serving ??= +other[1]; hasServing ||= count * 1000 + other.index; }
  }
  let per = has100 ? 100 : serving || hasServing ? 'serving' : null;
  if (per === 'serving' && !serving && new Set(top).size === 1) serving = top[0];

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
  // Two real columns that neither the headings nor the serving size can tell apart: take the larger, but have it checked.
  const ratios = Object.values(found).filter(v => v.length > 1 && v[0].v > 1 && v[1].v > 1).map(v => v[0].v / v[1].v);
  const pair = ratios.length > 2 && Math.max(...ratios) / Math.min(...ratios) < 1.35 && Math.abs(Math.log(ratios[0])) > .1;
  const told = (hasServing && Math.floor(hasServing / 1000) === Math.floor(has100 / 1000)) || (serving && serving !== 100 && ratios.some(r => Math.abs(Math.abs(Math.log(r)) - Math.abs(Math.log(100 / serving))) < .2));
  const vague = per === 100 && pair && !told;
  if (vague) col = ratios[0] > 1 ? 0 : 1;
  // No food holds this much in so small a serving, so these are the "per 100 g" numbers and their heading was misread.
  const first = Object.fromEntries(['kcal', 'p', 'c', 'f'].map(k => [k, found[k]?.[col]?.v ?? null]));
  const moved = per === 'serving' && serving > 0 && Object.values(first).every(v => v !== null) && addsUp(first) && tooMuch(first, serving) && !tooMuch(first, 100);
  if (moved) per = 100;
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
    // Every decimal point in the column may be lost: "610 35 48 30" for 61.0, 3.5, 4.8 and 3.0.
    if (!best && ['kcal', ...macros].every(k => /^\d+0?$/.test(pick[k].raw)) && n.p + n.c + n.f > limit * 1.05 && addsUp({ kcal: n.kcal / 10, p: n.p / 10, c: n.c / 10, f: n.f / 10 })) { n.kcal /= 10; fixed.add('kcal'); best = { p: n.p / 10, c: n.c / 10, f: n.f / 10, point: true }; }
    if (best) macros.forEach(k => { if (n[k] !== best[k]) fixed.add(k); n[k] = best[k]; });
    // If decimal points were lost elsewhere in the column, the fibre figure has most likely lost its own.
    if (best?.point && pick.b && /^\d{2,}$/.test(pick.b.raw)) { n.b /= 10; fixed.add('b'); }
  }
  if (pick.b && !pick.b.unit && n.c !== null && n.b > n.c && /^\d+9$/.test(pick.b.raw)) { n.b = +pick.b.raw.slice(0, -1); fixed.add('b'); }
  for (const k of [...macros, 'b']) if (n[k] !== null && n[k] > limit) n[k] = null;
  if (n.kcal > limit * 9.2) n.kcal = null;

  // One value missing, and a nameless row holds a number that fits the rest: use it, and have it checked.
  const gone = ['kcal', ...macros].filter(k => n[k] === null);
  if (gone.length === 1) for (const v of spare) {
    const a = v[col], [k] = gone, e = { ...n, [k]: a?.v ?? 0, b: 0 }, sum = e.p * 4 + e.c * 4 + e.f * 9;
    if (a && a.v > 1 && Math.abs(sum - e.kcal) < Math.max(3, e.kcal * .04)) { n[k] = a.v; fixed.add(k); break; }
  }
  if (vague) for (const k of Object.keys(n)) fixed.add(k);
  if (moved) fixed.add('kcal');

  // "Fibre 40" where the other rows say "6.8" and "31.2" may really be 4.0, and calories can't tell.
  const dots = macros.filter(k => pick[k]?.raw.includes('.')).length;
  if (dots >= 2 && pick.b && /^\d{2,}$/.test(pick.b.raw)) fixed.add('b');
  // The other column is a second copy of every number, so it should agree.
  if (per === 100 && hasServing && serving) for (const k of Object.keys(n)) {
    const other = found[k]?.[1 - col]?.v, want = n[k] * serving / 100;
    if (n[k] !== null && other !== undefined && ![other, other / 10].some(v => Math.abs(v - want) <= Math.max(.55, want * .06))) fixed.add(k);
  }

  const complete = [n.kcal, n.p, n.c, n.f].every(v => v !== null);
  return { n, per, serving, unit, fibreRow, fixed: [...fixed], sure: complete && n.b !== null && !fixed.size && addsUp(n) && (per === 100 || (per === 'serving' && serving > 0)) };
}

/**
 * Joins several readings of one photo. Each value is the one seen most often, unless another mix of the values
 * seen fits the calories better. `doubt` lists those that were missing, or not read the same way at least twice
 * without repair. Only a result with no doubts is sure. `noFibre` means no reading found a fibre row at all.
 */
export function combine(readings) {
  const fits = r => ['kcal', 'p', 'c', 'f'].every(k => r.n[k] !== null) && addsUp(r.n);
  const weight = r => r.sure ? 3 : fits(r) ? 2 : 1;
  const vote = list => {
    const counts = new Map();
    for (const { v, w } of list) if (v !== null && v !== undefined) counts.set(v, (counts.get(v) || 0) + w);
    return [...counts].sort((a, b) => b[1] - a[1]);
  };
  // Labels round their numbers, but a gap this wide between the calories and the rest usually means a wrong row was read.
  const loose = v => { const sum = v.p * 4 + v.c * 4 + v.f * 9; return Math.min(Math.abs(sum - v.kcal), Math.abs(sum - 2 * (v.b || 0) - v.kcal), Math.abs(sum - 4 * (v.b || 0) - v.kcal)) > Math.max(6, v.kcal * .07); };
  let per = vote(readings.map(r => ({ v: r.per, w: weight(r) })))[0]?.[0] ?? null;
  // A reading that missed the heading still has useful numbers when they match one that found it.
  const same = readings.filter(r => r.per === per || r.per === null);
  const seen = Object.fromEntries(['kcal', 'p', 'c', 'f', 'b'].map(k => [k, vote(same.map(r => ({ v: r.n[k], w: weight(r) - (r.fixed.includes(k) ? .5 : 0) }))).slice(0, 4)]));
  const n = Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v[0]?.[0] ?? null]));
  let mixed = false;
  if (['kcal', 'p', 'c', 'f'].every(k => seen[k].length) && !addsUp(n)) {
    let best = null;
    for (const [kcal, a] of seen.kcal) for (const [p, b] of seen.p) for (const [c, d] of seen.c) for (const [f, e] of seen.f)
      if (addsUp({ kcal, p, c, f, b: Math.min(n.b || 0, c) }) && (!best || a + b + d + e > best.votes)) best = { votes: a + b + d + e, v: { kcal, p, c, f } };
    if (best) { Object.assign(n, best.v); mixed = true; }
  }
  const noFibre = same.length > 1 && same.every(r => !r.fibreRow) && ['kcal', 'p', 'c', 'f'].every(k => n[k] !== null);
  const doubt = ['kcal', 'p', 'c', 'f', 'b'].filter(k => !(k === 'b' && noFibre) && (n[k] === null || same.filter(r => r.n[k] === n[k] && !r.fixed.includes(k)).length < 2));
  // Numbers that cannot be confirmed by the calories are all worth a look, however often they were read.
  if (!['kcal', 'p', 'c', 'f'].every(k => n[k] !== null) || !addsUp({ ...n, b: n.b ?? 0 }) || mixed || loose(n) || (per === 100 && tooMuch(n, 100))) for (const k of ['kcal', 'p', 'c', 'f', 'b']) if (!doubt.includes(k) && !(k === 'b' && noFibre)) doubt.push(k);
  const serving = vote(same.map(r => ({ v: r.serving, w: 1 })))[0]?.[0] ?? null;
  if (per === 'serving' && serving && n.kcal !== null && tooMuch(n, serving)) { // the same slip, seen only once the readings are put together
    if (addsUp({ ...n, b: n.b ?? 0 }) && !tooMuch(n, 100)) per = 100;
    if (!doubt.includes('kcal')) doubt.push('kcal');
  }
  const sure = !doubt.length && addsUp({ ...n, b: n.b ?? 0 }) && (per === 100 || (per === 'serving' && serving > 0));
  return { n, per, serving, unit: same.some(r => r.unit === 'ml') ? 'ml' : 'g', doubt, sure, ...(noFibre ? { noFibre } : {}) };
}
