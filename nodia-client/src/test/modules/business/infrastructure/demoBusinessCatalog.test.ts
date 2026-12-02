import { describe, expect, it } from "vitest";
import { DemoStorageError } from "../../../../demo/demoStorage";
import {
  applyDemoProductCreate, applyDemoProductUpdate, demoCatalogErrorKey, projectDemoProductHistory, projectDemoProducts,
} from "../../../../modules/business/infrastructure/demoBusinessCatalog";
import { parseBusinessDemo, type BusinessDemoState } from "../../../../modules/business/infrastructure/demoBusinessState";
import type { CreateProductPayload } from "../../../../modules/business/infrastructure/types";

const businessA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const businessB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const now = "2026-11-30T14:00:00.000Z";

const makeState = (): BusinessDemoState => ({
  ...parseBusinessDemo(undefined),
  businesses: [businessA, businessB].map((id, index) => ({
    id, name: `Negocio ${index + 1}`, is_active: true, translates: [],
    revision: 1, created_at: now, updated_at: now,
  })),
});

function add(state: BusinessDemoState, data: Partial<CreateProductPayload> = {}) {
  return applyDemoProductCreate(state, {
    business_id: businessA, name: "Café de prueba", sale_price: 2504, cost_price: 832,
    cost_price_tax: 990, ...data,
  }, now);
}

function rejects(action: () => unknown, key: string) {
  try {
    action();
    throw new Error("expected rejected product command");
  } catch (error) {
    expect(error).toBeInstanceOf(DemoStorageError);
    expect(demoCatalogErrorKey(error)).toBe(key);
  }
}

describe("demo product catalog", () => {
  it("pages the selected product's saved snapshots in reverse order without crossing businesses", () => {
    const state = makeState();
    const original = add(state, { stock: 0 });
    add(state, { business_id: businessB });
    applyDemoProductUpdate(state, businessA, original.id, { expected_version: 1, stock: 1 }, now);

    const first = projectDemoProductHistory(state, businessA, original.id, 1, 1);
    expect(first.meta).toMatchObject({ total_items: 2, total_pages: 2 });
    expect(first.data[0]).toMatchObject({ product_version: 2, stock: 1 });
    expect(projectDemoProductHistory(state, businessA, original.id, 2, 1).data[0])
      .toMatchObject({ product_version: 1, stock: 0 });
    rejects(() => projectDemoProductHistory(state, businessB, original.id, 1, 1), "product:not_found");
  });

  it("stores tracking defaults and derives the effective price from the chosen price", () => {
    const state = makeState();
    const regular = add(state);
    const offer = add(state, { offer_price: 1725, is_offer_enabled: true, track_stock: false });

    expect(regular).toMatchObject({ version: 1, stock: 0, track_stock: true,
      allow_zero_stock_sales: false, sale_price: 2500, effective_price: "2500", price_source: "regular" });
    expect(offer).toMatchObject({ track_stock: false, offer_price: 1725, effective_price: "1725", price_source: "offer" });
    rejects(() => add(state, { is_offer_enabled: true }), "product:selected_price_missing");
    expect(parseBusinessDemo(state).productLogs).toHaveLength(2);
  });

  it("keeps literal identifiers, uniqueness, scope and filters through pagination", () => {
    const state = makeState();
    const tracked = add(state, { barcode: "00142", code: "  Ref_05  ", alias: "Taza", stock: 1.25 });
    const noStock = add(state, { name: "Té", code: null });
    add(state, { name: "Agua", barcode: null, is_active: false, track_stock: false });
    add(state, { business_id: businessB, code: "Ref_05", barcode: "00142" });
    rejects(() => add(state, { barcode: "00142" }), "product:barcode_conflict");
    rejects(() => add(state, { code: "Ref_05" }), "product:code_conflict");
    rejects(() => add(state, { barcode: "00142\u0081" }), "product:invalid_barcode");

    expect(projectDemoProducts(state, { q: { business_id_eq: businessA, catalog_search: "_05" } }).data).toEqual([tracked]);
    expect(projectDemoProducts(state, { q: { business_id_eq: businessA, barcode_eq: "00142" } }).data).toEqual([tracked]);
    expect(projectDemoProducts(state, { q: { business_id_eq: businessA, is_active_eq: true, code_presence: "missing" } }).data).toEqual([noStock]);
    expect(projectDemoProducts(state, { q: { business_id_eq: businessA, is_active_eq: true, tracked_stock_lteq: 1.25, sellable_stock_eq: true } }).data).toEqual([tracked]);
    expect(projectDemoProducts(state, { limit: 1, q: { business_id_eq: businessA } }).meta).toMatchObject({ total_items: 3, total_pages: 3 });
  });

  it("updates exact fractional stock with an expected revision and preserves untracked balances", () => {
    const state = makeState();
    const product = add(state, { stock: 5.875 });
    const write = (data: Parameters<typeof applyDemoProductUpdate>[3]) =>
      applyDemoProductUpdate(state, businessA, product.id, data, now);
    rejects(() => write({ expected_version: 1, measurement_unit: "kg" }), "product:stock_quantity_required");
    rejects(() => write({ expected_version: 1, stock: 1.0001 }), "product:invalid_stock");
    expect(write({ expected_version: 1, measurement_unit: "kg", stock: 2.375 })).toMatchObject({
      version: 2, measurement_unit: "kg", stock: 2.375,
    });
    rejects(() => write({ expected_version: 1, stock: 2 }), "product:version_conflict");
    expect(write({ expected_version: 2, track_stock: false })).toMatchObject({ version: 3, track_stock: false, stock: 2.375 });
    rejects(() => write({ expected_version: 3, stock: 2 }), "product:stock_tracking_disabled");
    rejects(() => applyDemoProductUpdate(state, businessB, product.id, { expected_version: 3, stock: 2 }, now), "product:not_found");
  });

  it("links a local supplier only within the business and preserves the historical catalog", () => {
    const state = makeState();
    const supplier = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const other = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    state.suppliers = [[businessA, supplier], [businessB, other]].map(([business_id, id]) => ({
      id, business_id, name: "proveedor", is_active: true, tax: 19, use_ocr: false, revision: 1,
      created_at: now, updated_at: now,
    }));

    rejects(() => add(state, { provider_id: other }), "product:demo_provider_unavailable");
    const product = add(state, { provider_id: supplier });
    expect(parseBusinessDemo(state).products[0].provider_id).toBe(supplier);
    rejects(() => applyDemoProductUpdate(state, businessA, product.id,
      { expected_version: 1, provider_id: other }, now), "product:demo_provider_unavailable");
    expect(state.productLogs).toHaveLength(1);
    const unlinked = applyDemoProductUpdate(state, businessA, product.id, { expected_version: 1, provider_id: null }, now);
    expect(unlinked).toMatchObject({ provider_id: null, version: 2 });
    expect(parseBusinessDemo({ ...state, suppliers: undefined, supplierContacts: undefined }).products).toHaveLength(1);
  });

  it("requires a reviewed destination and applies one price rule without cascading", () => {
    const state = makeState();
    const origin = add(state, { sale_price: 1500 });
    const target = add(state, { sale_price: 2900 });
    const third = add(state, { sale_price: 3900 });
    const write = (id: string, data: Parameters<typeof applyDemoProductUpdate>[3]) =>
      applyDemoProductUpdate(state, businessA, id, data, now);
    write(target.id, { expected_version: 1, price_update_rule: { target_product_id: third.id, fields: ["sale_price"] } });
    write(origin.id, { expected_version: 1, price_update_rule: { target_product_id: target.id, fields: ["sale_price"] }, price_update_divisor: 2 });
    expect(state.products[1].sale_price).toBe(2900);
    rejects(() => write(third.id, { expected_version: 1, price_update_rule: { target_product_id: origin.id, fields: ["sale_price"] } }), "product:price_update_cycle");
    rejects(() => write(origin.id, { expected_version: 2, sale_price: 1700, price_update_target_expected_version: 1 }), "product:price_update_target_conflict");
    expect(state.products.map(row => row.sale_price)).toEqual([1500, 2900, 3900]);
    write(origin.id, { expected_version: 2, sale_price: 1705, price_update_target_expected_version: 2 });
    expect(state.products.map(row => row.sale_price)).toEqual([1710, 860, 3900]);
    expect(state.productLogs.filter(row => row.product_id === target.id)).toHaveLength(3);
  });
});
