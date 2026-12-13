// Reads a photo of a nutrition label on the device. The photo is never uploaded.
import { readLabel, combine } from './label.js';

const base = new URL('../vendor/tesseract/', import.meta.url).href;
let worker = null, report = () => {};
function reader() {
  return worker ||= import('../vendor/tesseract/tesseract.esm.min.js').then(({ default: T }) => T.createWorker('eng', 1, {
    workerPath: base + 'worker.min.js', corePath: base + 'tesseract-core-simd-lstm.wasm.js', langPath: base.slice(0, -1),
    workerBlobURL: false, cacheMethod: 'none', // the service worker keeps these files
    logger: m => report(m), errorHandler: () => {},
  })).catch(e => { worker = null; throw e; });
}

/** Whitens table borders, which otherwise hide the text inside them: any connected dark shape far bigger than a letter. */
function eraseLines(px, w, h) {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h);
  for (let s = 0; s < seen.length; s++) {
    if (seen[s] || px[s * 4] > 190) continue;
    let top = 0, end = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    stack[end++] = s; seen[s] = 1;
    while (top < end) { // stack keeps the whole shape, so it can be erased afterwards
      const i = stack[top++], x = i % w, y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[j] && px[j * 4] <= 190) { seen[j] = 1; stack[end++] = j; }
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bw > w * .3 || bh > h * .12 || (bw > w * .08 && bh < bw / 20)) for (let k = 0; k < end; k++) { const i = stack[k] * 4; px[i] = px[i + 1] = px[i + 2] = 255; }
  }
}

/** Greyscale with even lighting and dark text on white, at a size the reader likes. */
function prepare(img, size, paper, flip) {
  const w0 = img.naturalWidth, h0 = img.naturalHeight, long = Math.max(w0, h0);
  const k = Math.min(2.5, size / long);
  const w = Math.round(w0 * k), h = Math.round(h0 * k);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h), px = data.data, grey = new Float32Array(w * h);
  for (let i = 0; i < grey.length; i++) grey[i] = px[i * 4] * .299 + px[i * 4 + 1] * .587 + px[i * 4 + 2] * .114;
  // Sums over any rectangle in constant time, used for the average brightness around each pixel.
  const W = w + 1, sums = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += grey[y * w + x]; sums[(y + 1) * W + x + 1] = sums[y * W + x + 1] + row; } }
  const r = Math.round(Math.max(w, h) / 40);
  const invert = sums[h * W + w] / (w * h) < 110 !== flip; // light text on a dark pack
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), i = y * w + x;
      const mean = (sums[y1 * W + x1] - sums[y0 * W + x1] - sums[y1 * W + x0] + sums[y0 * W + x0]) / ((y1 - y0) * (x1 - x0));
      const d = (grey[i] - mean) * (invert ? -1 : 1);
      const v = Math.max(0, Math.min(255, paper + d * 2));
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255;
    }
  }
  eraseLines(px, w, h);
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/** progress(0..1) is called while working. Returns what readLabel returns. */
export async function scan(img, progress = () => {}) {
  let from = 0, span = .35;
  report = m => { if (m.status === 'recognizing text') progress(from + span * m.progress); else if (/loading|initial/.test(m.status)) progress(.02 + .28 * (/core/.test(m.status) ? .3 : /language/.test(m.status) ? .7 : 1) * (m.progress || 0)); };
  const w = await reader(), seen = r => Object.values(r.n).filter(v => v !== null).length;
  const read = async (size, paper, threshold, mode, flip) => {
    await w.setParameters({ tessedit_pageseg_mode: mode, thresholding_method: threshold, preserve_interword_spaces: '1' });
    return readLabel((await w.recognize(prepare(img, size, paper, flip), { rotateAuto: true })).data.text);
  };
  from = .3; span = .2;
  let flip = false, first = await read(1600, 248, '2', '6', flip);
  if (seen(first) < 3) { // light text on a dark pack, which the brightness check can miss
    from = .4; span = .15;
    const other = await read(1600, 248, '2', '6', true);
    if (seen(other) > seen(first)) { first = other; flip = true; }
  }
  // Read it again at other sizes and settings: a misread digit or lost decimal point rarely repeats, so only matching readings are trusted.
  const all = [first];
  let best = combine(all);
  for (const [i, pass] of [[2200, 215, '2', '6'], [1600, 248, '0', '6'], [1300, 215, '2', '6'], [1900, 248, '2', '4']].entries()) {
    from = .55 + i * .11; span = .11;
    all.push(await read(...pass, flip));
    best = combine(all);
    if (best.sure) break;
  }
  progress(1);
  return best;
}
