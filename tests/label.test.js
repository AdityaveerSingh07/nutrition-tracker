import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLabel, addsUp, combine } from '../js/label.js';
const vals = r => [r.n.kcal, r.n.p, r.n.c, r.n.f, r.n.b];

test('Indian label with per 100 g, per serve and % RDA columns', () => {
  const r = readLabel(`NUTRITIONAL INFORMATION (Approx.)
Serving size: 30 g   Servings per pack: 5
Nutrients Per 100 g Per serve (30 g) % RDA per serve
Energy (kcal) 520 156 7.8%
Protein (g) 6.8 2.04 3.8%
Carbohydrate (g) 53.0 15.9
of which Total Sugars (g) 2.1 0.6
Added Sugars (g) 0 0 0%
Dietary Fibre (g) 4.0 1.2
Total Fat (g) 31.2 9.4 14%
Saturated Fat (g) 14.0 4.2 19%
Trans Fat (g) 0.1 0.03
Sodium (mg) 620 186 9%`);
  assert.deepEqual(vals(r), [520, 6.8, 53, 31.2, 4]);
  assert.deepEqual([r.per, r.serving, r.sure], [100, 30, true]);
});
test('per serve column first', () => {
  const r = readLabel('Per Serving (25g) Per 100g\nEnergy 100 kcal 400 kcal\nProtein 20 g 80 g\nCarbohydrate 1.5 g 6 g\nFibre 0 g 0 g\nFat 1.5 g 6 g');
  assert.deepEqual(vals(r), [400, 80, 6, 6, 0]); assert.equal(r.sure, true);
});
test('US label, per serving, ignoring calories from fat', () => {
  const r = readLabel('Nutrition Facts\n8 servings per container\nServing size 2/3 cup (55g)\nAmount per serving\nCalories 230 Calories from Fat 72\n% Daily Value*\nTotal Fat 8g 10%\nSaturated Fat 1g 5%\nTrans Fat 0g\nCholesterol 0mg 0%\nSodium 160mg 7%\nTotal Carbohydrate 37g 13%\nDietary Fiber 4g 14%\nTotal Sugars 12g\nIncludes 10g Added Sugars 20%\nProtein 3g\nVitamin D 2mcg 10%\n* 2,000 calories a day is used for general nutrition advice.');
  assert.deepEqual(vals(r), [230, 3, 37, 8, 4]);
  assert.deepEqual([r.per, r.serving, r.sure], ['serving', 55, true]);
});
test('kJ and kcal together, in any layout', () => {
  const rest = '\nFat 33 g\nof which saturates 3 g\nCarbohydrate 53 g\nof which sugars 0.5 g\nFibre 4.4 g\nProtein 6 g';
  for (const e of ['Energy 2230 kJ / 534 kcal', 'Energy (kJ/kcal) 2230/534', 'Energy 2230 kJ\n534 kcal', 'Energy (kJ) 2230\nEnergy (kcal) 534', 'Energy (kJ) 2234'])
    assert.equal(readLabel('Typical values per 100g\n' + e + rest).n.kcal, 534, e);
});
test('drinks per 100 ml, decimal commas, spelling slips', () => {
  const r = readLabel('Nutrition per 100 ml\nEnergy 64 kcal\nProtien 3,2 g\nCarbohydrale 4,8 g\nFat 3,5 g\nDietary Fibra O g');
  assert.deepEqual(vals(r), [64, 3.2, 4.8, 3.5, 0]); assert.equal(r.unit, 'ml');
});
test('"g" read as 9 is repaired, and then always shown for checking', () => {
  const r = readLabel('Serving size 1 bar (559)\nCalories 230\nTotal Fat 89 10%\nTotal Carbohydrate 379 13%\nDietary Fiber 4g\nProtein 39');
  assert.deepEqual(vals(r), [230, 3, 37, 8, 4]); assert.deepEqual([r.serving, r.sure], [55, false]);
});
test('lost decimal points are repaired', () => {
  const r = readLabel('Nutrients Per 100 g Per serve (30 g)\nEnergy (kcal) 520 156\nProtein (g) 68 20\nCarbohydrate (g) 530 159\nDietary Fibre (g) 40 12\nTotal Fat (g) 312 94');
  assert.deepEqual(vals(r), [520, 6.8, 53, 31.2, 4]); assert.equal(r.sure, false);
});
test('missing, inconsistent or unrelated text is never called sure', () => {
  assert.equal(readLabel('Per 100 g\nEnergy 400 kcal\nProtein 10 g').sure, false);
  assert.equal(readLabel('Per 100 g\nEnergy 120 kcal\nProtein 10 g\nCarbohydrate 60 g\nFat 20 g\nFibre 2 g').sure, false);
  assert.equal(readLabel('Energy 520 kcal\nProtein 6.8 g\nCarbohydrate 53 g\nFat 31.2 g\nFibre 4 g').per, null);
  assert.deepEqual(vals(readLabel('Ingredients: milk solids 5%, vegetable fat\nBest before 12.10.2026')), [null, null, null, null, null]);
  assert.deepEqual(vals(readLabel('')), [null, null, null, null, null]);
});
test('several nutrients on one line', () => {
  assert.deepEqual(vals(readLabel('Per 100g: Energy 380 kcal, Protein 13 g, Carbohydrate 67 g, Fat 6.5 g, Dietary fibre 10 g')), [380, 13, 67, 6.5, 10]);
});
test('energy check', () => { assert.ok(addsUp({ kcal: 520, p: 6.8, c: 53, f: 31.2, b: 4 })); assert.ok(!addsUp({ kcal: 520, p: 6.8, c: 53, f: 3.2, b: 4 })); });

test('only matching readings are trusted', () => {
  const good = readLabel('Per 100 g\nEnergy 520 kcal\nProtein 6.8 g\nCarbohydrate 53 g\nFat 31.2 g\nFibre 4.0 g');
  const slip = readLabel('Per 100 g\nEnergy 520 kcal\nProtein 6.8 g\nCarbohydrate 53 g\nFat 31.2 g\nFibre 40 g');
  assert.equal(combine([good]).sure, false);
  assert.equal(combine([good, good]).sure, true);
  assert.deepEqual(combine([good, slip]).doubt, ['b']);
  const r = combine([slip, good, good]); assert.equal(r.n.b, 4); assert.equal(r.sure, true);
});
test('"(g)" read as "(9)", and a column that disagrees with the other', () => {
  const t = p => `Nutrients Per 100 g Per serve (30 g)\nEnergy (kcal) 520 156\nProtein (9) ${p}\nCarbohydrate (9) 53.0 15.9\nDietary Fibre (g) 4.0 1.2\nTotal Fat (9) 31.2 9.4`;
  assert.deepEqual(vals(readLabel(t('6.8 2.0'))), [520, 6.8, 53, 31.2, 4]);
  assert.equal(readLabel(t('6.8 2.0')).sure, true);
  assert.deepEqual(readLabel(t('8.8 2.0')).fixed, ['p']);
});

test('a misread heading cannot turn per 100 g numbers into per serving ones', () => {
  const r = readLabel('Nutrition per serve 35g\nEnergy(kcal)  398  139.3\nProtein(g)  17.8  6.2\nCarbohydrate(g)  65.1  22.8\nTotal Fat(g)  7.4  2.6\nDietary Fibre(g)  14.1  4.9');
  assert.deepEqual([r.per, r.n.kcal, r.n.p], [100, 398, 17.8]);
  assert.equal(r.sure, false);
});

test('per serve before per 100 g, with the serving size above', () => {
  const r = readLabel('Serving Size: 32g  Per Serve  Per 100g\nEnergy (Kcal)  200  625\nProtein (g)  8  26\nTotal Carbohydrate (g)  6  19\nDietary fiber (g)  2  5\nTotal Fat (g)  16  50');
  assert.deepEqual([r.per, r.n], [100, { kcal: 625, p: 26, c: 19, f: 50, b: 5 }]);
});

test('impossible amounts are never reported as certain', () => {
  const r = readLabel('Nutrition per 100 g\nEnergy kcal 610\nProtein 35\nCarbohydrate 48\nTotal fat 30\nFibre 2'), out = combine([r, r]);
  assert.equal(out.sure, false);
});
