import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flatten, resize, findBoxes, straighten, decode, rowsOf } from '../js/ocr.js';

const photo = (w, h, f) => { const data = new Uint8ClampedArray(w * h * 4).fill(255); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.fill(f(x, y), (y * w + x) * 4, (y * w + x) * 4 + 3); return { data, width: w, height: h }; };
test('a dark photo and a shadow come out evenly lit', () => {
  const out = flatten(photo(200, 100, (x, y) => (x + y) % 10 < 3 ? 2 : 10 + x / 4)), at = x => out.data[(51 * 200 + x) * 4];
  const paper = [25, 95, 175].map(x => Math.max(...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => at(x + d))));
  assert.ok(Math.min(...paper) > 120 && Math.max(...paper) - Math.min(...paper) < 60, String(paper));
});

/** A probability map with a few bars on it, turned by an angle. */
function page(angle, size = 400) {
  const prob = new Float32Array(size * size), c = Math.cos(angle), s = Math.sin(angle);
  const bars = [[-120, -60, 140, 16], [60, -60, 30, 16], [-120, 0, 120, 16], [60, 0, 14, 16], [-120, 60, 150, 16], [60, 60, 40, 16]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = (x - 200) * c + (y - 200) * s, v = (y - 200) * c - (x - 200) * s; if (bars.some(([a, b, w, h]) => u >= a && u < a + w && Math.abs(v - b) < h / 2)) prob[y * size + x] = .9; }
  return findBoxes(prob, size, size);
}
for (const deg of [0, 8, -20, 88, 90, 92, -90]) test(`writing turned by ${deg}° ends up in three rows of two`, () => {
  const boxes = page(deg * Math.PI / 180);
  assert.equal(boxes.length, 6);
  const { main, lines } = straighten(boxes);
  for (const l of lines) assert.ok(Math.abs(l.a - main) < .2, `${l.a} against ${main}`); // no piece may be upside down
  assert.deepEqual(rowsOf(lines, main).map(r => r.length), [2, 2, 2]);
});
test('rows on a round jar stay together', () => {
  // Every row bends down to the right by more than the distance between rows.
  const items = [];
  for (let r = 0; r < 8; r++) [[0, 90], [75, 30], [130, 30], [190, 30], [250, 30]].forEach(([u, w]) => items.push({ x: u, y: r * 24 + (u * u) / 1400, w, h: 16, a: 0, slope: Math.atan(2 * u / 1400), id: r }));
  const rows = rowsOf(items, 0);
  assert.equal(rows.length, 8);
  for (const r of rows) assert.equal(new Set(r.map(x => x.id)).size, 1);
});
test('a wide gap inside a line splits two columns', () => {
  const chars = ['0', '.', '4', '8'], write = [1, 2, 3, 0, 0, 0, 0, 0, 0, 1, 2, 4], p = new Float32Array(write.length * 5);
  write.forEach((c, t) => { p[t * 5 + c] = .9; });
  assert.deepEqual(decode(p, 0, write.length, 5, chars).text, '0.4  0.8');
});
test('resizing keeps the picture the right way round', () => {
  const p = photo(40, 20, (x, y) => (x < 20 ? 0 : 100) + (y < 10 ? 0 : 50)), out = resize(p, 20, 30), at = (x, y) => out[(y * 20 + x) * 4];
  assert.equal(out.length, 20 * 30 * 4);
  assert.deepEqual([at(3, 4), at(16, 4), at(3, 25), at(16, 25)], [0, 100, 50, 150]);
});
