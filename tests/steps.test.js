import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addSteps, readCount, clean, merge, restore, toDocs, fromDoc, wipe, canon } from '../js/store.js';
import { stepCounter } from '../js/motion.js';

const day = '2026-12-14';
const withSteps = (n, m, src = 'typed') => clean({ days: { [day]: { steps: { n, src, m } } } });

test('a day without steps is stored exactly as before', () => assert.ok(!('steps' in clean({ days: { [day]: { entries: [] } } }).days[day])));
test('phone counts only ever raise a day', () => {
  const s = clean({});
  assert.ok(addSteps(s, [{ key: day, n: 4000 }, { key: day, n: 5200.6 }, { key: day, n: 900 }]));
  assert.equal(s.days[day].steps.n, 5201);
  assert.equal(s.days[day].steps.src, 'health');
  assert.ok(!addSteps(s, [{ key: day, n: 0 }, { key: day, n: 5000 }, { key: 'bad', n: 9 }, { key: day, n: 9e9 }, { key: day, n: NaN }]));
});
test('the latest change to steps wins, either way round', () => {
  const a = withSteps(3000, 10), b = withSteps(2500, 20);
  assert.equal(merge(a, b).days[day].steps.n, 2500);
  assert.equal(canon(merge(a, b)), canon(merge(b, a)));
});
test('a copy from an older app version does not lose steps or the step link', () => {
  const key = 'a'.repeat(40), mine = { ...withSteps(3000, 10), stepKey: { id: key, m: 5 } };
  const m = merge(mine, clean({ days: { [day]: { entries: [] } } }));
  assert.equal(m.days[day].steps.n, 3000);
  assert.equal(m.stepKey.id, key);
  assert.equal(fromDoc('meta', toDocs(m).meta).stepKey.id, key);
  assert.equal(fromDoc(day, toDocs(m)[day]).days[day].steps.n, 3000);
});
test('erase removes steps and the link; restore brings steps back', () => {
  const s = { ...withSteps(3000, 10), stepKey: { id: 'a'.repeat(40), m: 5 } }, w = wipe(s);
  assert.ok(!w.days[day].steps && !w.stepKey);
  assert.equal(restore(w, s).days[day].steps.n, 3000);
});

// Simulated motion readings at 60 per second.
function feed(seconds, size, start = 0, count = stepCounter()) {
  let n = 0;
  for (let i = 0; i < seconds * 60; i++) { const t = i / 60; n += count(.3, 9.8 + size(t), .5, 1000 + start + t * 1000); }
  return n;
}
let seed = 7; const noise = a => { seed = seed * 16807 % 2147483647; return (seed / 2147483647 - .5) * 2 * a; };
for (const [name, rate, strength] of [['slow walk', 1.5, 1.8], ['normal walk', 1.9, 3], ['run', 2.8, 8]]) test(`counts a ${name}`, () => {
  const n = feed(60, t => strength * Math.sin(2 * Math.PI * rate * t) + noise(.4));
  assert.ok(Math.abs(n - rate * 60) <= rate * 60 * .06, `${n} of ${rate * 60}`);
});
test('ignores a still phone, car vibration and a brief shake', () => {
  assert.equal(feed(60, () => noise(.3)), 0);
  assert.equal(feed(60, t => .8 * Math.sin(2 * Math.PI * 14 * t) + noise(.2)), 0);
  assert.equal(feed(10, t => t > 4 && t < 6 ? 6 * Math.sin(2 * Math.PI * 2.5 * t) : 0), 0);
});
test('a day keeps its own step target, also through sync', () => {
  const s = clean({ days: { [day]: { steps: { n: 7000, src: 'typed', m: 5 }, targets: { kcal: 2000, p: 1, c: 1, f: 1, b: 1, steps: 6000, m: 5 } } } });
  assert.equal(s.days[day].targets.steps, 6000);
  assert.equal(fromDoc(day, toDocs(merge(s, clean({})))[day]).days[day].targets.steps, 6000);
  assert.ok(!('steps' in clean({ days: { [day]: { targets: { kcal: 2000, m: 1 } } } }).days[day].targets));
});
test('counts sent by an iPhone and by the Android app', () => {
  const at = new Date(2026, 11, 15, 0, 10).getTime();
  assert.deepEqual(readCount('6543', at), { key: '2026-12-15', n: 6543 });
  assert.deepEqual(readCount('6,543.0', at), { key: '2026-12-15', n: 6543 });
  assert.deepEqual(readCount('9001d20261214', at), { key: '2026-12-14', n: 9001 }); // yesterday's last count, sent after midnight
  assert.equal(readCount('9001d20200101', at).n, 0);
  assert.equal(readCount('9 steps', at).n, 9); assert.equal(readCount('abc', at).n, 0);
});
