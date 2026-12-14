import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, CAT_EMOJI } from '../js/foods.js';
import { parseMeal, searchFoods } from '../js/parser.js';
import { targets } from '../js/nutrition.js';

const parse = t => parseMeal(t, FOODS).map(r => r.status === 'ok' ? `${r.food.name}:${Math.round(r.grams * 10) / 10}` : `${r.status}:${r.query}`);

test('food data is well formed and energy matches macros', () => {
  assert.equal(new Set(FOODS.map(f => f.id)).size, FOODS.length);
  const bad = [];
  for (const f of FOODS) {
    const { kcal, p, c, f: fat, b } = f.n;
    if (![kcal, p, c, fat, b].every(v => Number.isFinite(v) && v >= 0) || !CAT_EMOJI[f.cat] || !Object.values(f.units).every(v => v > 0) || p + c + fat > 101 || b > c) bad.push(f.name + ' malformed');
    if (f.cat === 'alcohol') continue;
    const est = p * 4 + (c - b) * 4 + b * 2 + fat * 9;
    if (Math.abs(est - kcal) > Math.max(15, kcal * .12)) bad.push(`${f.name}: ${kcal} vs ${Math.round(est)}`);
  }
  assert.deepEqual(bad, []);
});

test('every name and alias finds its own food', () => {
  const bad = [], owner = {};
  for (const f of FOODS) for (const a of [f.name, ...f.aliases]) {
    const k = a.toLowerCase();
    if (owner[k] && owner[k] !== f.name) bad.push(`duplicate alias ${a}`);
    owner[k] = f.name;
    const top = searchFoods(a, FOODS)[0]?.food.name;
    if (top !== f.name) bad.push(`${a} -> ${top}, wanted ${f.name}`);
  }
  assert.deepEqual(bad, []);
});

const CASES = [
  ['20g soyabean', ['Soyabean (dry):20']],
  ['50g paneer', ['Paneer:50']],
  ['20g soyabean, 50g paneer', ['Soyabean (dry):20', 'Paneer:50']],
  ['20g soyabean 50g paneer', ['Soyabean (dry):20', 'Paneer:50']],
  ['20g soyabean\n50g paneer\n', ['Soyabean (dry):20', 'Paneer:50']],
  ['paneer 50g rice 100 gm', ['Paneer:50', 'Rice (cooked):100']],
  ['50 grams of Paneer and 2 rotis', ['Paneer:50', 'Roti:80']],
  ['2 eggs + 1 banana', ['Egg (boiled):100', 'Banana:110']],
  ['1/2 cup milk', ['Milk (toned):100']],
  ['1 1/2 katori dal', ['Dal (cooked):225']],
  ['1½ cup milk', ['Milk (toned):300']],
  ['half kg chicken breast', ['Chicken breast (cooked):500']],
  ['half a banana', ['Banana:55']],
  ['a glass of milk', ['Milk (toned):250']],
  ['200ml milk', ['Milk (toned):200']],
  ['1 tbsp oil', ['Cooking oil:14']],
  ['100 paneer', ['Paneer:100']],
  ['0.25kg rice', ['Rice (cooked):250']],
  ['50g panner', ['Paneer:50']],
  ['30g soya chunks', ['Soya chunks (dry):30']],
  ['two eggs, one apple', ['Egg (boiled):100', 'Apple:180']],
  ['1 scoop whey', ['Whey protein:33']],
  ['2 slices brown bread', ['Brown bread:60']],
  ['10 almonds', ['Almonds:12']],
  ['paneer', ['Paneer:20']],
  ['250g oats with milk', ['Oats with milk:250']],
  ['100g xyzzy', ['unknown:xyzzy']],
  ['50g constructor', ['unknown:constructor']],
  ['50g', ['incomplete:']],
  ['0g paneer', ['incomplete:paneer']],
  ['90kg rice', ['toobig:rice']],
  ['', []],
];
for (const [input, want] of CASES) test(`parse: ${JSON.stringify(input)}`, () => assert.deepEqual(parse(input), want));

test('nutrients scale with weight', () => {
  assert.deepEqual(parseMeal('50g paneer', FOODS)[0].n, { kcal: 148, p: 9.5, c: 1.5, f: 11.5, b: 0 });
});
test('a remembered choice wins', () => {
  assert.equal(parseMeal('100g rice', FOODS, { rice: 'rice-raw' })[0].food.name, 'Rice (raw)');
});

test('targets', () => {
  const t = targets({ gender: 'male', age: 25, ft: 5, inch: 9, kg: 70, activity: 'moderate', goal: 'maintain' });
  assert.equal(t.bmr, 1675); // 700 + 1095.4 - 125 + 5
  assert.ok(Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) <= 4);
  for (const gender of ['male', 'female', 'other']) for (const kg of [30, 70, 200]) for (const age of [13, 60, 100]) for (const goal of ['lose', 'maintain', 'gain']) {
    const x = targets({ gender, age, ft: 5, inch: 4, kg, activity: 'high', goal });
    assert.ok(x.p > 0 && x.c > 0 && x.f > 0 && x.b > 0 && x.kcal >= 1200, JSON.stringify(x));
  }
  assert.ok(targets({ gender: 'male', age: 15, ft: 5, inch: 5, kg: 60, activity: 'light', goal: 'lose' }).noDeficit);
});

test('own calories: protein first, then carbs, then fat, then fibre', () => {
  const me = { gender: 'male', age: 25, ft: 5, inch: 9, kg: 70, activity: 'moderate', goal: 'maintain' };
  assert.ok(!targets(me).manual);
  for (const gender of ['male', 'female', 'other']) for (const kg of [35, 70, 180]) for (let kcalGoal = 1000; kcalGoal <= 6000; kcalGoal += 37) {
    const t = targets({ ...me, gender, kg, kcalGoal });
    assert.equal(t.kcal, kcalGoal);
    assert.ok(Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - kcalGoal) <= 4, JSON.stringify(t));
    const share = (g, e) => g * e / kcalGoal;
    assert.ok(share(t.p, 4) > .145 && share(t.p, 4) < .355 && share(t.f, 9) > .19 && share(t.f, 9) < .305 && share(t.c, 4) > .44 && share(t.c, 4) < .56, JSON.stringify(t));
    assert.equal(t.b, Math.round(kcalGoal * .014));
  }
  // Fewer calories take from carbs and fat before protein.
  const high = targets({ ...me, kcalGoal: 2600 }), low = targets({ ...me, kcalGoal: 1800 });
  assert.equal(low.p, high.p); assert.ok(low.c < high.c && low.f < high.f);
  assert.ok(targets({ ...me, kcalGoal: 1200 }).low && !high.low);
});
