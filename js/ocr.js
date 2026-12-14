// Geometry and image work for the label reader: evens out the light, finds lines of text, straightens them
// and puts them back into rows. No browser APIs here, so the tests can run it in Node.

/**
 * Evens out the light, so dark photos, shadows and glare look like a normal page.
 * Takes and returns RGBA pixels. `punch` adds sharpening for soft photos (0 for none).
 */
export function flatten({ data, width: w, height: h }, punch = 0) {
  const n = w * h, lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = data[i * 4] * .299 + data[i * 4 + 1] * .587 + data[i * 4 + 2] * .114;
  // Average brightness of a wide area around each pixel, worked out on a coarse grid.
  const cell = Math.max(8, Math.round(Math.max(w, h) / 48)), gw = Math.ceil(w / cell) + 1, gh = Math.ceil(h / cell) + 1;
  let grid = new Float32Array(gw * gh);
  const count = new Float32Array(gw * gh);
  for (let y = 0; y < h; y++) for (let x = 0, r = (y / cell | 0) * gw; x < w; x++) { const g = r + (x / cell | 0); grid[g] += lum[y * w + x]; count[g]++; }
  for (let i = 0; i < grid.length; i++) grid[i] = count[i] ? grid[i] / count[i] : -1;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(grid.length);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      let s = 0, k = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < gw && Y < gh && grid[Y * gw + X] >= 0) { s += grid[Y * gw + X]; k++; }
      }
      next[y * gw + x] = k ? s / k : 128;
    }
    grid = next;
  }
  const out = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, (y + .5) / cell - .5), y0 = fy | 0, ty = fy - y0, y1 = Math.min(y0 + 1, gh - 1);
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, (x + .5) / cell - .5), x0 = fx | 0, tx = fx - x0, x1 = Math.min(x0 + 1, gw - 1);
      const mean = (grid[y0 * gw + x0] * (1 - tx) + grid[y0 * gw + x1] * tx) * (1 - ty) + (grid[y1 * gw + x0] * (1 - tx) + grid[y1 * gw + x1] * tx) * ty;
      const gain = Math.min(14, 140 / Math.max(mean, 6)), i = y * w + x;
      let extra = 0;
      if (punch) {
        const l = lum[x > 1 ? i - 2 : i], r = lum[x < w - 2 ? i + 2 : i], u = lum[y > 1 ? i - 2 * w : i], d = lum[y < h - 2 ? i + 2 * w : i];
        extra = (lum[i] - (l + r + u + d) / 4) * punch;
      }
      for (let c = 0; c < 3; c++) out[i * 4 + c] = (data[i * 4 + c] + extra) * gain;
      out[i * 4 + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

/** Resizes RGBA pixels, averaging when shrinking. Done by hand because older iPhones have no canvas in workers. */
export function resize({ data, width, height }, w, h) {
  const along = (src, n, m, rows, stride, step) => { // one direction at a time
    const out = new Float32Array(m * rows * 3), k = n / m, r = Math.max(1, k);
    for (let i = 0; i < m; i++) {
      const c = (i + .5) * k - .5, a = Math.max(0, Math.ceil(c - r)), b = Math.min(n - 1, Math.floor(c + r));
      let total = 0;
      const ws = [];
      for (let j = a; j <= b; j++) { const t = Math.max(0, 1 - Math.abs(j - c) / r); ws.push(t); total += t; }
      for (let y = 0; y < rows; y++) for (let p = 0; p < 3; p++) {
        let s = 0;
        for (let j = a; j <= b; j++) s += src[y * stride + j * step + p] * ws[j - a];
        out[(i * rows + y) * 3 + p] = s / total; // turned on its side, ready for the other direction
      }
    }
    return out;
  };
  const tall = along(data, width, w, height, width * 4, 4), flat = along(tall, height, h, w, height * 3, 3), out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { out[i * 4] = flat[i * 3]; out[i * 4 + 1] = flat[i * 3 + 1]; out[i * 4 + 2] = flat[i * 3 + 2]; out[i * 4 + 3] = 255; }
  return out;
}

/** The rectangle around points at a given angle: centre, size and angle. */
function boxAt(pts, a) {
  const c = Math.cos(a), s = Math.sin(a);
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, y] of pts) { const u = x * c + y * s, v = y * c - x * s; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
  return { x: u * c - v * s, y: u * s + v * c, w: u1 - u0 + 1, h: v1 - v0 + 1, a };
}
function hull(pts) {
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = list => { const o = []; for (const p of list) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
  return pts.length < 3 ? pts : [...half(pts), ...half([...pts].reverse())];
}

/** Finds the text areas in the detector's probability map (w × h). */
export function findBoxes(prob, w, h, { on = .3, keep = .5, grow = 1.6 } = {}) {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), out = [];
  for (let s = 0; s < seen.length; s++) {
    if (seen[s] || prob[s] < on) continue;
    let top = 0, end = 0, total = 0;
    const rows = new Map();
    stack[end++] = s; seen[s] = 1;
    while (top < end) {
      const i = stack[top++], x = i % w, y = (i - x) / w, r = rows.get(y);
      total += prob[i];
      if (!r) rows.set(y, [x, x]); else if (x < r[0]) r[0] = x; else if (x > r[1]) r[1] = x;
      for (const j of [x && i - 1, x < w - 1 && i + 1, y && i - w, y < h - 1 && i + w]) if (j !== false && j !== 0 && !seen[j] && prob[j] >= on) { seen[j] = 1; stack[end++] = j; }
    }
    if (end < 12 || total / end < keep) continue;
    const pts = hull([...rows].flatMap(([y, [a, b]]) => a === b ? [[a, y]] : [[a, y], [b, y]]));
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], b = boxAt(pts, Math.atan2(q[1] - p[1], q[0] - p[0]));
      if (!best || b.w * b.h < best.w * best.h) best = b;
    }
    if (!best || Math.min(best.w, best.h) < 3) continue;
    out.push({ pts, area: end, ...best, grow });
  }
  return out;
}
const turn = a => { while (a > Math.PI / 2) a -= Math.PI; while (a <= -Math.PI / 2) a += Math.PI; return a; };

/** Gives every box the direction of the writing around it. Returns the main direction (0 to 180°, so possibly upside down). */
export function straighten(boxes) {
  const long = boxes.map(b => b.w >= b.h ? { ...b, a: turn(b.a) } : { ...b, w: b.h, h: b.w, a: turn(b.a + Math.PI / 2) });
  // Average of doubled angles, so 89° and −89° count as neighbours.
  const mean = (list, weight) => { let c = 0, s = 0; for (const b of list) { const k = weight(b); c += Math.cos(2 * b.a) * k; s += Math.sin(2 * b.a) * k; } return Math.atan2(s, c) / 2; };
  const sure = long.filter(b => b.w > b.h * 3);
  let main = mean(sure.length ? sure : long, b => b.w);
  const near = (a, m) => Math.abs(turn(a - m));
  const good = sure.filter(b => near(b.a, main) < .45);
  if (good.length) main = mean(good, b => b.w);
  const lines = boxes.map((b, i) => {
    const l = long[i];
    // Short pieces such as "0 g" have no clear direction of their own, so they borrow it from lines close by.
    const local = good.length ? main + turn(mean(good, g => g.w * Math.exp(-Math.hypot(g.x - b.x, g.y - b.y) / (l.h * 8)) + 1e-9) - main) : main;
    const own = l.w > l.h * 3 && near(l.a, local) < .3 ? main + turn(l.a - main) : local;
    const r = boxAt(b.pts, own), pad = r.w * r.h * b.grow / (2 * (r.w + r.h));
    return { x: r.x, y: r.y, w: r.w + pad * 2, h: r.h + pad * 2, a: own, slope: l.w > l.h * 1.5 && near(l.a, main) < .5 ? main + turn(l.a - main) : local };
  });
  return { main, lines };
}

/** Cuts one line of text out of the photo, upright, `H` pixels high. Returns BGR values from −1 to 1. */
export function cut({ data, width, height }, b, scale, H = 48, maxW = 1600) {
  const bw = b.w * scale, bh = b.h * scale, W = Math.max(16, Math.min(maxW, Math.round(H * bw / bh)));
  const c = Math.cos(b.a), s = Math.sin(b.a), cx = b.x * scale, cy = b.y * scale, out = new Float32Array(3 * H * W), lum = new Float32Array(H * W);
  // Average several samples when shrinking, or small print breaks up.
  const k = Math.max(1, Math.min(4, Math.round(bh / H)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let R = 0, G = 0, B = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const u = ((x + (i + .5) / k) / W - .5) * bw, v = ((y + (j + .5) / k) / H - .5) * bh;
      const px = Math.min(Math.max(cx + u * c - v * s - .5, 0), width - 1.001), py = Math.min(Math.max(cy + u * s + v * c - .5, 0), height - 1.001);
      const x0 = px | 0, y0 = py | 0, tx = px - x0, ty = py - y0, p = (y0 * width + x0) * 4, q = p + (height > 1 ? width * 4 : 0);
      const a1 = (1 - tx) * (1 - ty), a2 = tx * (1 - ty), a3 = (1 - tx) * ty, a4 = tx * ty;
      R += data[p] * a1 + data[p + 4] * a2 + data[q] * a3 + data[q + 4] * a4;
      G += data[p + 1] * a1 + data[p + 5] * a2 + data[q + 1] * a3 + data[q + 5] * a4;
      B += data[p + 2] * a1 + data[p + 6] * a2 + data[q + 2] * a3 + data[q + 6] * a4;
    }
    const i = y * W + x, d = k * k;
    out[i] = B / d; out[H * W + i] = G / d; out[2 * H * W + i] = R / d;
    lum[i] = (R * .299 + G * .587 + B * .114) / d;
  }
  // Stretch faint print to full contrast.
  const sorted = lum.slice().sort(), lo = sorted[sorted.length * .02 | 0], hi = sorted[sorted.length * .98 | 0], gain = Math.min(8, Math.max(1, 215 / Math.max(hi - lo, 1))), mid = (hi + lo) / 2;
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(-1, (gain > 1 ? (out[i] - mid) * gain + 128 : out[i]) / 127.5 - 1));
  return { px: out, W, H };
}

/** Turns the recogniser's output for one line into text and how sure it is (0 to 1). */
export function decode(probs, from, steps, classes, chars) {
  let text = '', conf = 0, n = 0, was = 0, last = -1;
  for (let t = 0; t < steps; t++) {
    let best = 0, at = from + t * classes, top = probs[at];
    for (let c = 1; c < classes; c++) if (probs[at + c] > top) { top = probs[at + c]; best = c; }
    if (best && best !== was) {
      // Two table columns are sometimes found as one line ("0.4 0.8"); the gap between them shows here.
      if (last >= 0 && t - last > 5 && text.at(-1) !== ' ') text += '  ';
      text += chars[best - 1] ?? ' '; conf += top; n++; last = t;
    } else if (best) last = t;
    was = best;
  }
  return { text: text.trim(), conf: n ? conf / n : 0 };
}

/** Joins pieces that sit side by side into rows, following lines that slope or curve. Returns the rows, top to bottom. */
export function rowsOf(items, main) {
  const c = Math.cos(main), s = Math.sin(main);
  const list = items.map(b => ({ ...b, u: b.x * c + b.y * s, v: b.y * c - b.x * s, t: Math.tan(Math.max(-.6, Math.min(.6, turn(b.slope - main)))) }));
  const tall = [...list].map(b => b.h).sort((a, b) => a - b)[list.length >> 1] || 1;
  // Start from the slope of the print itself, then learn from the rows already joined: on a round jar or a
  // creased pouch the slope changes across the label, and neighbouring rows bend the same way.
  // Longer pieces show their slope more exactly.
  let known = list.filter(b => b.w > b.h * 1.5).map(b => ({ u: b.u, v: b.v, t: b.t, k: Math.min(.6, (b.w / b.h - 1) * .2) }));
  const slope = (a, b) => {
    const u = (a.u + b.u) / 2, v = (a.v + b.v) / 2, reach = Math.max(tall * 4, Math.abs(b.u - a.u) / 2);
    let sum = 0, total = 1e-6;
    for (const p of known) { const k = p.k * Math.exp(-(((p.u - u) / reach) ** 2) - ((p.v - v) / (tall * 3)) ** 2); sum += p.t * k; total += k; }
    return (sum + (a.t + b.t) / 2 * 1e-6) / total;
  };
  let links = [];
  for (let round = 0; round < 4; round++) {
    links = [];
    for (const a of list) for (const b of list) {
      const gap = (b.u - b.w / 2) - (a.u + a.w / 2), h = Math.min(a.h, b.h);
      if (a === b || b.u <= a.u || gap < -h * 1.2 || Math.max(a.h, b.h) > h * 2.6 || Math.abs(b.v - a.v) > Math.abs(b.u - a.u) * .6 + h) continue;
      const off = Math.abs(b.v - a.v - slope(a, b) * (b.u - a.u));
      if (off < h * .62) links.push({ a, b, gap, cost: off / h + Math.max(0, gap) / h * .05 });
    }
    links.sort((x, y) => x.cost - y.cost);
    for (const x of list) x.next = x.prev = null;
    links = links.filter(l => !l.a.next && !l.b.prev && (l.a.next = l.b, l.b.prev = l.a));
    known = [...known.filter(p => p.k < 1), ...links.filter(l => l.cost < .6).map(({ a, b }) => ({ u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, t: (b.v - a.v) / (b.u - a.u), k: 1 }))];
  }
  return list.filter(b => !b.prev).sort((a, b) => a.v - b.v).map(b => { const row = []; for (let x = b; x; x = x.next) row.push(x); return row; });
}
