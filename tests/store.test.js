import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canon, clean, fromDoc, merge, restore, stamp, toDocs, wipe } from '../js/store.js';

const D = '2026-12-13';
const n = { kcal: 100, p: 10, c: 5, f: 4, b: 1 };
const e = (id, m, grams = 50) => ({ id, t: 1000, m, foodId: 'paneer', name: 'Paneer', cat: 'dairy', grams, label: '', n });
const st = (entries, gone = {}, extra = {}) => clean({ days: { [D]: { entries, gone } }, ...extra });
const ids = s => s.days[D].entries.map(x => x.id).join();
const profile = (name, m) => ({ name, gender: 'male', age: 28, ft: 5, inch: 9, kg: 70, activity: 'light', goal: 'gain', m });

test('old saves still load', () => {
  const s = clean({ v: 1, profile: { name: 'A', gender: 'male', age: 28, ft: 5, inch: 9, kg: 70, activity: 'light', goal: 'gain' }, days: { [D]: { entries: [{ id: 'a', t: 5000, foodId: 'x', name: 'X', cat: 'veg', grams: 10, label: '', n }], targets: n } }, custom: [{ id: 'my-1', name: 'Mine', n }], choices: { rice: 'rice-raw' } });
  assert.equal(s.days[D].entries[0].m, 5000);
  assert.deepEqual(s.choices.rice, { id: 'rice-raw', m: 0 });
  const again = merge(s, clean(null));
  assert.equal(again.custom.length, 1); assert.equal(ids(again), 'a'); assert.equal(again.profile.name, 'A'); assert.ok(again.choices.rice);
});
test('entries from two devices are both kept', () => assert.equal(ids(merge(st([e('a', 1)]), st([e('b', 2)]))), 'a,b'));
test('the latest edit wins', () => assert.equal(merge(st([e('a', 1, 50)]), st([e('a', 9, 80)])).days[D].entries[0].grams, 80));
test('a delete reaches the other device', () => assert.equal(ids(merge(st([e('a', 1)]), st([], { a: 5 }))), ''));
test('undoing a delete brings it back everywhere', () => assert.equal(ids(merge(st([e('a', 9)]), st([], { a: 5 }))), 'a'));
test('merge gives the same result in any order, and repeating it changes nothing', () => {
  const states = [
    st([e('a', 3, 10), e('b', 1)], { c: 4 }, { profile: profile('One', 5), choices: { rice: { id: 'x', m: 2 } } }),
    st([e('a', 3, 20), e('c', 2)], {}, { profile: profile('Two', 5), choices: { rice: { id: 'y', m: 2 } }, custom: [{ id: 'q', name: 'Q', n, m: 3 }] }),
    st([e('d', 7)], { b: 1 }, { customGone: { q: 1 } }),
  ];
  const [x, y, z] = states, want = canon(merge(merge(x, y), z));
  for (const [p, q, r] of [[x, z, y], [y, x, z], [y, z, x], [z, x, y], [z, y, x]]) { assert.equal(canon(merge(merge(p, q), r)), want); assert.equal(canon(merge(p, merge(q, r))), want); }
  const m = merge(merge(x, y), z);
  assert.equal(canon(merge(m, m)), canon(m));
});
test('cloud documents round-trip', () => {
  const s = merge(st([e('a', 3)], { z: 2 }, { profile: profile('One', 5) }), clean(null));
  let back = clean(null);
  for (const [id, d] of Object.entries(toDocs(s))) back = merge(back, fromDoc(id, JSON.parse(canon(d))));
  assert.equal(canon(back), canon(s));
});
test('erase empties every copy, and later food survives it', () => {
  const s = st([e('a', stamp())], {}, { profile: profile('One', 5), custom: [{ id: 'q', name: 'Q', n, m: 3 }], choices: { rice: 'x' } });
  const w = wipe(s);
  assert.equal(w.profile, null); assert.equal(ids(w), ''); assert.equal(w.custom.length, 0); assert.deepEqual(w.choices, {});
  assert.equal(ids(merge(s, w)), '');
  assert.equal(ids(merge(merge(s, w), st([e('b', stamp())]))), 'b');
});
test('restoring a backup adds back deleted food and keeps current food', () => {
  const now = st([e('b', 5, 99)], { a: 9 }, { profile: profile('Now', 5) });
  const r = restore(now, st([e('a', 1), e('b', 8, 10)], {}, { profile: profile('Old', 1) }));
  assert.equal(ids(r), 'b,a'); assert.equal(r.days[D].entries.find(x => x.id === 'b').grams, 99); assert.equal(r.profile.name, 'Now');
  assert.equal(merge(r, now).days[D].entries.length, 2);
});
test('own calories are kept, and only within safe limits', () => {
  const p = { gender: 'male', age: 25, ft: 5, inch: 9, kg: 70, activity: 'light', goal: 'lose', m: 1 }, goal = kcalGoal => clean({ profile: { ...p, kcalGoal } }).profile.kcalGoal;
  assert.equal(goal(1850), 1850); assert.equal(goal(20), 1000); assert.equal(goal(99999), 6000);
  for (const x of [undefined, null, 0, 'abc', NaN]) assert.ok(!('kcalGoal' in clean({ profile: { ...p, kcalGoal: x } }).profile), String(x));
});
