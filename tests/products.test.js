import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FOODS } from '../js/foods.js';
import { parseMeal, searchFoods } from '../js/parser.js';
import { loadProducts } from '../js/products.js';

const text = readFileSync(new URL('../data/products.json', import.meta.url), 'utf8');
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(text) });
const products = await loadProducts(), all = [...FOODS, ...products];

test('every product is complete and its calories match', () => {
  assert.ok(products.length > 8000);
  assert.equal(new Set(products.map(f => f.id)).size, products.length);
  for (const { name, n, units } of products) {
    assert.ok(name.length > 2 && name.length <= 80, name);
    assert.ok(Object.values(n).every(v => v >= 0) && n.p + n.c + n.f <= 102.5 && n.kcal <= 905, name);
    const low = n.p * 4 + Math.max(0, n.c - n.b) * 4 + n.f * 9, high = n.p * 4 + (n.c + n.b) * 4 + n.f * 9;
    assert.ok(n.kcal >= low * .86 - 9 && n.kcal <= high * 1.14 + 9, `${name} ${JSON.stringify(n)}`);
    assert.ok(Object.values(units).every(g => g >= 3 && g <= 400), name);
  }
});
for (const [typed, name] of Object.entries({
  '50g milky mist paneer': 'Milky Mist Paneer', '50g milkymist paneer': 'Milky Mist Paneer', '100g milky mist high protein paneer': 'Milky Mist High Protein Paneer', '100g anand paneer': 'Ananda Paneer',
  '80g heritage paneer': 'Heritage Paneer (approx)', '80g heritage high protein paneer': 'Heritage Nourish+ High Protein Paneer', '200g heritage curd': 'Heritage Curd', '50g amul paneer': 'Amul Paneer',
  '50g mother dairy paneer': 'Mother Dairy Paneer', '50g nandini paneer': 'Nandini Paneer', '50g gowardhan paneer': 'Gowardhan Paneer', '50g country delight paneer': 'Country Delight Paneer', '50g verka paneer': 'Verka Paneer',
})) test(`“${typed}” finds ${name}`, () => assert.equal(parseMeal(typed, all)[0].food.name, name));
test('plain words still mean the built-in foods', () => {
  for (const f of FOODS) for (const q of [f.name, ...f.aliases]) assert.equal(parseMeal(`50g ${q}`, all)[0].food?.id, parseMeal(`50g ${q}`, FOODS)[0].food?.id, q);
});
test('searching paneer lists many brands', () => assert.ok(searchFoods('paneer', all, 100).filter(m => m.food.pack).length >= 50));
