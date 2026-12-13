import { beforeEach, describe, expect, it, vi } from "vitest";
import * as storage from "../../../../demo/demoStorage";
import { parseBusinessDemo } from "../../../../modules/business/infrastructure/demoBusinessState";
import {
  DemoEcommerceConflict,
  mutateDemoEcommerce,
  readDemoEcommerce,
  readDemoEcommerceStorefront,
} from "../../../../modules/business/infrastructure/demoEcommerce";
import type { DemoEcommerceDraft } from "../../../../modules/business/infrastructure/demoEcommerce";
import { parseDemoEcommerceState } from "../../../../modules/business/infrastructure/demoEcommerceSchema";
import type { ProductEntity } from "../../../../modules/business/infrastructure/types";

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof storage>(),
  readDemoBusinessEcommerce: vi.fn(),
  writeDemoBusinessEcommerce: vi.fn(),
}));

const businessA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const businessB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const simpleA = "aaaaaaaa-aaaa-4aaa-8aaa-111111111111";
const hiddenA = "aaaaaaaa-aaaa-4aaa-8aaa-222222222222";
const archivedA = "aaaaaaaa-aaaa-4aaa-8aaa-333333333333";
const offeredA = "aaaaaaaa-aaaa-4aaa-8aaa-444444444444";
const unknownA = "aaaaaaaa-aaaa-4aaa-8aaa-555555555555";
const productB = "bbbbbbbb-bbbb-4bbb-8bbb-111111111111";
const now = "2026-12-12T14:00:00.000Z";
const imageA = new Blob(["media mercado"], { type: "image/jpeg" });
const imageB = new Blob(["media taller"], { type: "image/jpeg" });

let saved: unknown;
let ecommerce: unknown;

function product(id: string, business_id: string, fields: Partial<ProductEntity> = {}): ProductEntity {
  return {
    id, business_id, name: "Producto", is_active: true, code: "sku-local", barcode: "99999",
    cost_price: 100, cost_price_tax: 119, sale_price: 300, stock: 16, ...fields,
  };
}

const notes = { description: "", category: null, options: [], hidden: false } as const;

beforeEach(() => {
  saved = {
    version: 1,
    businesses: [
      { id: businessA, name: "Mercado del Faro", is_active: true, translates: [], revision: 1, created_at: now, updated_at: now },
      { id: businessB, name: "Casa Bruma", is_active: true, translates: [], revision: 1, created_at: now, updated_at: now },
    ],
    products: [
      product(simpleA, businessA, { name: "Té", sale_price: 0, measurement_unit: "g" }),
      product(hiddenA, businessA, { name: "Secreto" }),
      product(archivedA, businessA, { name: "Archivado", is_active: false }),
      product(offeredA, businessA, { name: "Avena", is_offer_enabled: true, offer_price: 50, effective_price: "50", price_source: "offer" }),
      product(unknownA, businessA, { name: "Arroz", is_offer_enabled: true }),
      product(productB, businessB, { name: "Lámpara" }),
    ],
    productImages: { [simpleA]: { blob: imageA, width: 1, height: 1 }, [productB]: { blob: imageB, width: 1, height: 1 } },
    sales: [], saleReceipts: {}, productLogs: [],
  };
  ecommerce = undefined;
  vi.mocked(storage.readDemoBusinessEcommerce).mockImplementation(async () => ({ business: saved, ecommerce }));
  vi.mocked(storage.writeDemoBusinessEcommerce).mockImplementation(async write => {
    const next = write({ business: saved, ecommerce });
    if (next !== undefined) ecommerce = next;
  });
});

async function command(businessId: string, action: "activate" | "deactivate" | "publish" | "withdraw") {
  const { revision } = await readDemoEcommerce(businessId);
  return mutateDemoEcommerce({ businessId, action, expectedRevision: revision });
}

async function save(businessId: string, draft: DemoEcommerceDraft) {
  const { revision } = await readDemoEcommerce(businessId);
  return mutateDemoEcommerce({ businessId, action: "save", expectedRevision: revision, draft });
}

describe("Market demo Ecommerce", () => {
  it("loads a workspace created before Ecommerce, then admits one active selection", async () => {
    expect(await readDemoEcommerce(businessA)).toMatchObject({ revision: null, active: null, store: null });
    expect(await readDemoEcommerceStorefront()).toBeNull();

    const [first, other] = await Promise.allSettled([
      mutateDemoEcommerce({ businessId: businessA, action: "activate", expectedRevision: null, locale: "en" }),
      mutateDemoEcommerce({ businessId: businessB, action: "activate", expectedRevision: null }),
    ]);

    expect(first.status).toBe("fulfilled");
    expect(other).toEqual({ status: "rejected", reason: expect.any(DemoEcommerceConflict) });
    expect(other).toMatchObject({ reason: { activeName: "Mercado del Faro" } });
    expect(await readDemoEcommerce(businessB)).toMatchObject({ active: { businessId: businessA }, store: null });
    expect(await readDemoEcommerce(businessA)).toMatchObject({
      store: { draft: { name: "Mercado del Faro", locale: "en" }, publishedRevision: null },
    });
    expect(await readDemoEcommerceStorefront()).toBeNull();

    await expect(mutateDemoEcommerce({ businessId: businessA, action: "deactivate", expectedRevision: null }))
      .rejects.toMatchObject({ key: "business:demo_ecommerce.errors.stale" });
    expect(await readDemoEcommerce(businessA)).toMatchObject({ active: { businessId: businessA } });
  });

  it("publishes only visible fields, retains its revision and media across switching, and supports withdrawal", async () => {
    const draft: DemoEcommerceDraft = {
      name: "  La vitrina del Faro ",
      description: "Venta de prueba",
      locale: "en",
      products: {
        [simpleA]: {
          description: " Té de regalo ", category: " Infusiones ",
          options: [{ name: "Sabor", values: [" Jazmín "] }], hidden: false,
        },
        [hiddenA]: { ...notes, options: [], hidden: true },
      },
    };
    await save(businessA, draft);
    await expect(command(businessA, "publish")).rejects.toMatchObject({ key: "business:demo_ecommerce.errors.not_active" });
    await command(businessA, "activate");
    await command(businessA, "publish");

    const publishedA = await readDemoEcommerceStorefront();
    expect(publishedA).toEqual({
      revision: expect.any(String), name: "La vitrina del Faro", description: "Venta de prueba", locale: "en",
      products: [
        { id: simpleA, title: "Té", description: "Té de regalo", category: "Infusiones", unit: "gram", price: 0,
          options: [{ name: "Sabor", values: ["Jazmín"] }], image: imageA },
        { id: offeredA, title: "Avena", description: "", category: null, unit: "unit", price: 50, options: [], image: null },
        { id: unknownA, title: "Arroz", description: "", category: null, unit: "unit", price: null, options: [], image: null },
      ],
    });
    await save(businessA, { ...draft, name: "Edición sin publicar" });
    const market = parseBusinessDemo(saved);
    market.products = market.products.map(row => row.id === simpleA ? { ...row, name: "Té nuevo", sale_price: 1290 } : row);
    saved = market;
    expect(await readDemoEcommerceStorefront()).toEqual(publishedA);

    await command(businessA, "deactivate");
    expect(await readDemoEcommerceStorefront()).toBeNull();
    await command(businessB, "activate");
    expect(await readDemoEcommerceStorefront()).toBeNull();
    await command(businessB, "publish");
    expect(await readDemoEcommerceStorefront()).toMatchObject({ name: "Casa Bruma", products: [{ id: productB, image: imageB }] });
    await command(businessB, "deactivate");
    await command(businessA, "activate");
    expect(await readDemoEcommerceStorefront()).toEqual(publishedA);
    expect(await readDemoEcommerce(businessA)).toMatchObject({ store: { draft: { name: "Edición sin publicar" } } });
    await command(businessA, "publish");
    expect(await readDemoEcommerceStorefront()).toMatchObject({
      name: "Edición sin publicar", products: [{ id: simpleA, title: "Té nuevo", price: 1290 }, expect.any(Object), expect.any(Object)],
    });
    await command(businessA, "withdraw");
    expect(await readDemoEcommerceStorefront()).toBeNull();
    expect(await readDemoEcommerce(businessA)).toMatchObject({
      active: { businessId: businessA }, store: { draft: { name: "Edición sin publicar" }, publishedRevision: null },
    });
  });

  it("rejects cross-business draft data and corrupt persisted publications", async () => {
    const draft: DemoEcommerceDraft = { name: "Vitrina", locale: "es", description: "", products: { [productB]: { ...notes, options: [] } } };
    await expect(save(businessA, draft)).rejects.toMatchObject({ key: "business:demo_ecommerce.errors.invalid_draft" });
    expect(await readDemoEcommerce(businessA)).toMatchObject({ revision: null, store: null });

    await command(businessB, "activate");
    await command(businessB, "publish");
    const store = parseDemoEcommerceState(ecommerce, parseBusinessDemo(saved));
    const published = store?.stores[businessB].published;
    if (!published) throw new Error("Missing test publication");
    published.products[0].id = simpleA;
    ecommerce = store;
    await expect(readDemoEcommerceStorefront()).rejects.toMatchObject({ code: "invalid" });
  });

  it("rejects an over-budget publication without replacing the last revision", async () => {
    await command(businessA, "activate");
    await command(businessA, "publish");
    const original = await readDemoEcommerceStorefront();
    const before = await readDemoEcommerce(businessA);
    const market = parseBusinessDemo(saved);
    const largeImage = new Blob([new Uint8Array(2 * 1024 * 1024)], { type: "image/jpeg" });
    for (let count = 0; count < 13; count += 1) {
      const id = crypto.randomUUID();
      market.products.push(product(id, businessA));
      market.productImages![id] = { blob: largeImage, width: 1, height: 1 };
    }
    saved = market;

    await expect(command(businessA, "publish")).rejects.toMatchObject({ key: "business:demo_ecommerce.errors.projection_limit" });
    expect(await readDemoEcommerceStorefront()).toEqual(original);
    expect((await readDemoEcommerce(businessA)).revision).toBe(before.revision);
  });

  it("returns maintenance after a workspace reset and rejects a queued command for the old business", async () => {
    await command(businessA, "activate");
    await command(businessA, "publish");
    const { revision } = await readDemoEcommerce(businessA);
    saved = undefined;
    ecommerce = undefined;

    expect(await readDemoEcommerceStorefront()).toBeNull();
    await expect(mutateDemoEcommerce({ businessId: businessA, action: "publish", expectedRevision: revision }))
      .rejects.toMatchObject({ key: "business:demo_business_missing" });
  });
});
