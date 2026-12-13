// EC-F0-06: consistency checks for synthetic inputs and expected F1 results only.
// Run after building nodia-server. No database, account, network or runtime seed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { parseCatalogTransfer } from '../../../nodia-server/dist/ecommerce/catalog-transfer/transfer-format.js';
import { catalogPrice } from '../../../nodia-server/dist/product/product-catalog.js';
import profile from './profile.fixture.json' with { type: 'json' };

const { stores, quotes, currency, timeZone, taxBpsIncluded } = profile;
const { naranjo, bruma } = stores;

for (const [key, store] of Object.entries(stores)) {
  test(key + ': Shopify preview matches the opening manifest and isolates a duplicate', async () => {
    const csv = await readFile(new URL('./lab-' + key + '.csv', import.meta.url), 'utf8');
    const parse = (data) => parseCatalogTransfer(Readable.from([Buffer.from(data)]), 'shopify_products_v1', currency);
    const { groups, warnings } = await parse(csv);
    assert.ok(warnings.some((w) => w.code === 'SHOPIFY_LOCATION_QUANTITIES_IGNORED'));
    assert.deepEqual(groups.flatMap((g) => g.issues), []);
    assert.deepEqual(groups.map((g) => g.lines), [[2], [3, 4, 5]]);
    assert.equal(groups[1].mediaRefs.length, 1);
    const variants = groups.flatMap((g) => g.variants);
    assert.deepEqual(variants.map((v) => [v.skuCode, v.commercial.price, v.commercial.stock]),
      store.skus.map((s) => [s.code, String(s.base), String(s.units)]));
    const bad = await parse(csv.replace(store.skus[2].code, store.skus[1].code));
    assert.deepEqual(bad.groups[0], groups[0]);
    assert.deepEqual(bad.groups[1].issues, [{ code: 'DUPLICATE_SKU', field: 'sku_code', line: 4 }]);
    const option = key === 'naranjo' ? '1 L' : 'Oliva';
    const renamed = await parse(csv.replace(option, option + ' edición'));
    assert.equal(renamed.groups[1].variants[1].key === variants[2].key, key === 'naranjo');
  });
}

function delivery(store, items, method) {
  const zone = store.zones.filter((z) => z.destination === method);
  const option = store.pickup?.point === method ? store.pickup : zone[0];
  if (zone.length > 1 || !option || !/^(0|[1-9]\d*)$/.test(option.fee)) return null;
  for (const [code, quantity] of Object.entries(items)) {
    const sku = store.skus.find((s) => s.code === code);
    if (!sku || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > sku.units) return null;
    if (option.destination && sku.zones && !sku.zones.includes(method)) return null;
  }
  return option;
}

test('delivery: store, stock, product restriction, pickup, unknown fee and overlapping zones', () => {
  assert.equal(profile.acceptsNewOrders, false);
  const { items, method } = quotes[0];
  for (const dest of ['CL/R1/C2', 'CL/R2/C1', 'XX/R1/C1', 'B-01']) {
    assert.equal(delivery(naranjo, items, dest), null);
  }
  assert.equal(delivery(naranjo, { 'leche-1l': 1 }, 'CL/R1/C2').fee, '2990');
  assert.equal(delivery(naranjo, { 'leche-500ml': 1 }, method), null);
  assert.equal(delivery(bruma, items, method), null);
  assert.equal(delivery(bruma, quotes[2].items, 'A-01'), null);
  const first = naranjo.zones[0];
  for (const zones of [[first, first], [{ ...first, fee: null }], [{ ...first, fee: '' }]]) {
    assert.equal(delivery({ ...naranjo, zones }, items, method), null);
  }
});

// Closed test calendar. Day zero is the processing date, cutoff 12:00 local.
const days = ['2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
function promiseDates(utc, option) {
  const parts = new Intl.DateTimeFormat('es-CL', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(utc));
  const { year, month, day, hour } = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const date = [year, month, day].join('-');
  const start = days.findIndex((d) => date < d || (date === d && Number(hour) < 12));
  assert.ok(start >= 0 && start + option.days[1] < days.length);
  return option.days.map((offset) => days[start + offset]);
}

const price = (sku) => catalogPrice({
  sale_price: sku.base, is_offer_enabled: Object.hasOwn(sku, 'offer'), offer_price: sku.offer,
}).effective_price;
function tax(gross, bps) {
  assert.ok(Number.isInteger(bps) && bps >= 0, 'missing or invalid tax rate');
  const rate = BigInt(bps);
  const divisor = 10000n + rate;
  return (gross * rate + divisor / 2n) / divisor;
}

for (const { store, items, method, dates, totals } of quotes) {
  test(store + ' ' + method + ': civil promise and CLP including tax per line', () => {
    const option = delivery(stores[store], items, method);
    assert.deepEqual(promiseDates('2026-12-11T14:59:59Z', option), dates);
    const shipping = BigInt(option.fee);
    let subtotal = 0n, discount = 0n, iva = tax(shipping, taxBpsIncluded);
    for (const [code, count] of Object.entries(items)) {
      const sku = stores[store].skus.find((s) => s.code === code);
      const base = BigInt(sku.base) * BigInt(count);
      const gross = BigInt(price(sku)) * BigInt(count);
      subtotal += base;
      discount += base - gross;
      iva += tax(gross, taxBpsIncluded);
    }
    const total = subtotal - discount + shipping;
    assert.deepEqual({ subtotal, discount, shipping, net: total - iva, tax: iva, total },
      Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, BigInt(v)])));
  });
}

test('cutoff, packaging and rounding differ from order-wide tax', () => {
  assert.deepEqual(promiseDates('2026-12-11T15:00:00Z', naranjo.zones[0]), ['2026-12-15', '2026-12-16']);
  const milk = naranjo.skus.filter((s) => s.ml);
  assert.deepEqual(milk.map((s) => BigInt(price(s)) * 1000n / BigInt(s.ml)), [1780n, 1290n]);
  assert.equal(price({ ...milk[1], offer: null }), null);
  assert.equal(tax(1990n, 0), 0n);
  assert.throws(() => tax(1990n, null), /invalid tax rate/);
  const { totals } = quotes[0];
  assert.equal(BigInt(totals.tax) - tax(BigInt(totals.total), taxBpsIncluded), 1n);
});

test('Bruma: successive refunds preserve line tax and reconcile separately from freight', () => {
  const { totals } = quotes[2];
  const lineTax = BigInt(totals.tax) - tax(BigInt(totals.shipping), taxBpsIncluded);
  const unitTaxes = [0n, 1n, 2n].map((n) => lineTax / 3n + (n < lineTax % 3n ? 1n : 0n));
  assert.deepEqual(unitTaxes, [2394n, 2393n, 2393n]);
  const unit = BigInt(price(bruma.skus[1]));
  const remaining = BigInt(totals.total) - unit;
  assert.equal(remaining, 32970n);
  assert.equal(remaining - 2n * unit, BigInt(totals.shipping));
  assert.equal(unit - unitTaxes[0], 12596n);
  const post = profile.settlement;
  assert.equal(post.store, quotes[2].store);
  assert.equal(post.currency, currency);
  assert.equal(BigInt(post.captured), BigInt(totals.total));
  assert.equal(BigInt(post.refunded), unit);
  function compare({ fee, withheld, adjustment, net }) {
    if ([fee, withheld, adjustment, net].some((amount) => amount == null)) return 'unverified';
    const expected = remaining - BigInt(fee) - BigInt(withheld) + BigInt(adjustment);
    return expected === BigInt(net) ? 'matched' : 'amount_mismatch';
  }
  assert.equal(compare(post), 'matched');
  assert.equal(compare({ ...post, fee: '0' }), 'amount_mismatch');
  assert.equal(compare({ ...post, fee: null }), 'unverified');
});
