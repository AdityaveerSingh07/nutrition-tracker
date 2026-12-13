// About 8,500 packaged foods sold in India (see data/README.md). Loaded after the app has started, as it is large.
let list = null;
export async function loadProducts() {
  if (list) return list;
  const res = await fetch('data/products.json');
  if (!res.ok) throw new Error('products');
  list = (await res.json()).map(([name, kcal, p, c, f, b, serving, pack, code]) => ({
    id: 'off-' + code, name, cat: 'custom', pack: true, n: { kcal, p, c, f, b },
    units: { ...(serving ? { serving } : {}), ...(pack ? { packet: pack } : {}) },
  }));
  return list;
}
