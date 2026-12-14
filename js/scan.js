// Reads a photo of a nutrition label on the device. The photo is never uploaded.
import { readLabel, combine, hasNutrient } from './label.js';

let worker = null, next = 0;
const waiting = new Map();
function start() {
  worker = new Worker(new URL('./ocr-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const w = waiting.get(data.id);
    if (!w) return;
    if (data.part) return w.tell(data.part, data.p);
    waiting.delete(data.id);
    if (data.error) w.no(new Error(data.error)); else w.ok(data.result);
  };
  worker.onerror = e => { e.preventDefault?.(); for (const w of waiting.values()) w.no(new Error(e.message || 'The reader stopped')); waiting.clear(); worker?.terminate(); worker = null; };
}
const ask = (photo, options, tell) => new Promise((ok, no) => {
  if (!worker) start();
  const id = ++next;
  waiting.set(id, { ok, no, tell });
  worker.postMessage({ id, photo, options }, [photo.data.buffer]);
});

/** Pixels of part of a photo ({x,y,w,h} in shares of its size), at most `size` on the long side. */
function pixels(img, size, { x, y, w, h } = { x: 0, y: 0, w: 1, h: 1 }) {
  const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(size / Math.max(W * w, H * h), 2);
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(W * w * k)), height: Math.max(1, Math.round(H * h * k)) }), ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, W * x, H * y, W * w, H * h, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = canvas.height = 0; // gives the memory back on iPhones
  return { data, width, height };
}

const textOf = rows => rows.map(row => row.map(x => x.text).join('  ')).join('\n');
/** The part of the photo that holds the nutrition table, so it can be read again from closer by. */
function tableArea(r, area) {
  const rows = r.rows.filter(row => hasNutrient(row.map(x => x.text).join('  ')));
  if (rows.length < 3) return null;
  const all = rows.flat(), tall = all.map(b => b.h).sort((a, b) => a - b)[all.length >> 1];
  let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
  for (const b of all) { const c = Math.abs(Math.cos(b.a)), s = Math.abs(Math.sin(b.a)), w = (b.w * c + b.h * s) / 2, h = (b.w * s + b.h * c) / 2; x0 = Math.min(x0, b.x - w); x1 = Math.max(x1, b.x + w); y0 = Math.min(y0, b.y - h); y1 = Math.max(y1, b.y + h); }
  // Room for the headings above the first row, whichever way the photo is turned.
  const pad = tall * 5;
  x0 = Math.max(0, x0 - pad) / r.w; x1 = Math.min(r.w, x1 + pad) / r.w; y0 = Math.max(0, y0 - pad) / r.h; y1 = Math.min(r.h, y1 + pad) / r.h;
  return { x: area.x + x0 * area.w, y: area.y + y0 * area.h, w: (x1 - x0) * area.w, h: (y1 - y0) * area.h };
}

/** progress(0..1) is called while working. Returns what combine() returns. */
export async function scan(img, progress = () => {}) {
  const whole = { x: 0, y: 0, w: 1, h: 1 };
  let from = .3, span = .25, area = whole;
  const tell = (part, p) => progress(part === 'load' ? .3 * p : from + span * p);
  const all = [], debug = [];
  let best = null;
  // Each pass looks a little differently. A misread digit rarely repeats, so only matching readings are trusted.
  for (const [i, pass] of [{ size: 960, punch: 0 }, { size: 1280, punch: 1 }, { size: 1024, punch: 2.5 }, { size: 1600, punch: .5 }].entries()) {
    from = [.3, .55, .75, .88][i]; span = [.25, .2, .13, .12][i];
    const r = await ask(pixels(img, 1920, area), pass, tell);
    if (area === whole) area = tableArea(r, whole) || whole;
    debug.push(textOf(r.rows));
    all.push(readLabel(textOf(r.rows)));
    best = combine(all);
    if (best.sure) break;
  }
  progress(1);
  return globalThis.SCAN_DEBUG ? { ...best, debug } : best;
}
