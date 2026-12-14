// Runs the label reader away from the page, so the app stays smooth. Everything happens on the device.
import * as ort from '../vendor/ocr/ort.mjs';
import { flatten, resize, findBoxes, straighten, cut, decode, rowsOf } from './ocr.js';

const base = new URL('../vendor/ocr/', import.meta.url).href;
let ready = null;
async function get(file, done) {
  const r = await fetch(base + file);
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  const b = await r.arrayBuffer();
  done();
  return b;
}
const load = tell => ready ||= (async () => {
  let n = 0;
  const done = () => tell(++n / 5);
  const [wasm, det, rec, chars] = await Promise.all(['ort-wasm-simd-threaded.wasm', 'det.onnx', 'rec.onnx', 'chars.txt'].map(f => get(f, done)));
  Object.assign(ort.env.wasm, { wasmBinary: wasm, numThreads: 1, proxy: false });
  ort.env.logLevel = 'error';
  const open = m => ort.InferenceSession.create(new Uint8Array(m), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  const out = { det: await open(det), rec: await open(rec), chars: [...new TextDecoder().decode(chars).split('\n')] };
  done();
  return out;
})().catch(e => { ready = null; throw e; });

async function detect(m, img, size) {
  const k = Math.min(size / Math.max(img.width, img.height), 3), w = Math.max(32, Math.round(img.width * k / 32) * 32), h = Math.max(32, Math.round(img.height * k / 32) * 32);
  const px = resize(img, w, h), n = w * h, x = new Float32Array(3 * n), mean = [.485, .456, .406], std = [.229, .224, .225];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 4 + 2 - c] / 255 - mean[c]) / std[c];
  const out = await m.det.run({ [m.det.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, h, w]) });
  return { boxes: findBoxes(out[m.det.outputNames[0]].data, w, h), sx: img.width / w, sy: img.height / h };
}
async function recognise(m, crops, tick = () => {}) {
  const order = crops.map((c, i) => i).sort((a, b) => crops[a].W - crops[b].W), out = [];
  for (let i = 0; i < order.length;) {
    const group = [order[i]], small = crops[order[i]].W; i++;
    while (i < order.length && group.length < 8 && crops[order[i]].W <= small * 1.25 + 24) group.push(order[i++]);
    const H = 48, W = Math.ceil(Math.max(...group.map(g => crops[g].W)) / 8) * 8, x = new Float32Array(group.length * 3 * H * W);
    group.forEach((g, n) => { const c = crops[g]; for (let p = 0; p < 3; p++) for (let y = 0; y < H; y++) x.set(c.px.subarray((p * H + y) * c.W, (p * H + y + 1) * c.W), (n * 3 + p) * H * W + y * W); });
    const t = (await m.rec.run({ [m.rec.inputNames[0]]: new ort.Tensor('float32', x, [group.length, 3, H, W]) }))[m.rec.outputNames[0]];
    const [, steps, classes] = t.dims;
    group.forEach((g, n) => { out[g] = decode(t.data, n * steps * classes, steps, classes, m.chars); });
    tick(i / order.length);
  }
  return out;
}
const flip = b => ({ ...b, a: b.a + Math.PI });

/** Reads the whole picture once. Returns the rows of text with their positions, as shares of the picture's size. */
async function read(m, photo, { size, punch }, tick) {
  const img = flatten(photo, punch), { boxes, sx, sy } = await detect(m, img, size);
  tick(.4);
  if (!boxes.length) return { rows: [], boxes: 0 };
  const scale = (sx + sy) / 2;
  let { main, lines } = straighten(boxes);
  lines = lines.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 220);
  // Right way up? Read a few long lines both ways and keep the better one.
  const test = [...lines].filter(b => b.w > b.h * 3).sort((a, b) => Math.abs(a.w / a.h - 8) - Math.abs(b.w / b.h - 8)).slice(0, 8);
  if (test.length) {
    const crop = list => list.map(b => cut(img, b, scale));
    const score = r => r.reduce((t, x) => t + x.conf * Math.min(x.text.length, 20), 0);
    const up = score(await recognise(m, crop(test))), down = score(await recognise(m, crop(test.map(flip))));
    if (down > up) { main += Math.PI; lines = lines.map(b => ({ ...b, a: b.a + Math.PI, slope: b.slope + Math.PI })); }
  }
  const text = await recognise(m, lines.map(b => cut(img, b, scale)), p => tick(.45 + .55 * p));
  const items = lines.map((b, i) => ({ ...b, ...text[i] })).filter(b => b.text && b.conf > .5);
  return { boxes: boxes.length, main, w: photo.width / scale, h: photo.height / scale, rows: rowsOf(items, main).map(r => r.map(({ text, x, y, w, h, a }) => ({ text, x, y, w, h, a }))) };
}
onmessage = async ({ data: { id, photo, options } }) => {
  const tell = (part, p) => postMessage({ id, part, p });
  try {
    const m = await load(p => tell('load', p));
    postMessage({ id, result: await read(m, photo, options, p => tell('read', p)) });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
