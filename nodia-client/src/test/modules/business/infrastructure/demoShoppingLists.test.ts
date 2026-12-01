import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyDemoProductCreate, applyDemoProductUpdate } from "../../../../modules/business/infrastructure/demoBusinessCatalog";
import { parseBusinessDemo } from "../../../../modules/business/infrastructure/demoBusinessState";
import { demoShoppingListTransport as lists } from "../../../../modules/business/infrastructure/demoShoppingLists";

const storage = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../demo/demoStorage")>(),
  readDemoRecord: async () => structuredClone(storage.value),
  writeDemoAggregate: async (_store: string, update: (current: unknown) => { data: unknown; result: unknown }) => {
    const result = update(structuredClone(storage.value));
    storage.value = structuredClone(result.data);
    return result.result;
  },
}));

const business = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherBusiness = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const requestKey = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const now = "2026-11-30T14:00:00.000Z";
const signal = new AbortController().signal;
let productId: string;
let otherProductId: string;

beforeEach(() => {
  const state = parseBusinessDemo(undefined);
  state.businesses.push(...[business, otherBusiness].map((id, index) => ({ id, name: `Negocio ${index + 1}`,
    is_active: true, translates: [], revision: 1, created_at: now, updated_at: now })));
  const details = { name: "Café de prueba", sale_price: 2500, cost_price: 830, cost_price_tax: 990 };
  productId = applyDemoProductCreate(state, { ...details, business_id: business }, now).id;
  otherProductId = applyDemoProductCreate(state, { ...details, business_id: otherBusiness }, now).id;
  storage.value = state;
});

function command(id = productId) {
  return { request_key: requestKey, name: " Provisión ", items: [{ product_id: id, quantity: "1.250" }] };
}

describe("Listas de Market en demo", () => {
  it("normaliza cantidades y búsqueda y conserva el recibo original tras editar", async () => {
    const created = await lists.createList(business, command());
    expect(created.items[0]).toMatchObject({ quantity: "1.25", available: true, checked: false });
    const update = await lists.updateList(business, created.id, { name: "Aprovisionamiento", version: created.version,
      items: [{ item_id: created.items[0].id, product_id: productId, quantity: "2" }] });
    expect(update.name).toBe("Aprovisionamiento");
    expect(update.items[0].quantity).toBe("2");
    expect(await lists.createList(business, command())).toEqual(created);
    expect(await lists.readListReceipt(business, requestKey)).toEqual(created);
    await expect(lists.createList(business, { ...command(), name: "Otra lista" })).rejects.toMatchObject({ status: 409 });
    const filtered = await lists.readLists(business, { page: 1, limit: 10, search: "APROVISIÓN" }, signal);
    expect(filtered.items.map(list => list.id)).toEqual([created.id]);
  });

  it("conserva una marca ante cambios de composición y rechaza revisiones e IDs obsoletos", async () => {
    const created = await lists.createList(business, command());
    const item = created.items[0];
    expect(await lists.updateListCheck(business, created.id, item.id, { check_version: 1, checked: true }))
      .toMatchObject({ check_version: 2, checked: true });
    await expect(lists.updateListCheck(business, created.id, item.id, { check_version: 1, checked: false }))
      .rejects.toMatchObject({ key: "business:shopping_list_check_conflict" });
    const changed = await lists.updateList(business, created.id, { name: created.name, version: 1,
      items: [{ item_id: item.id, product_id: productId, quantity: "3" }] });
    expect(changed.items[0]).toMatchObject({ id: item.id, checked: true, quantity: "3" });
    await expect(lists.updateListActivity(business, changed.id, { version: 1, is_active: false }))
      .rejects.toMatchObject({ key: "business:shopping_list_version_conflict" });
    const archived = await lists.updateListActivity(business, changed.id, { version: 2, is_active: false });
    expect(archived.items[0]).toMatchObject({ checked: true });
    expect((await lists.readLists(business, { page: 1, limit: 10 }, signal)).items[0]).toMatchObject({ is_active: false });
    const replacement = await lists.updateList(business, archived.id, { name: archived.name, version: 3,
      items: [{ product_id: productId, quantity: "3" }] });
    expect(replacement.items[0].id).not.toBe(item.id);
    await expect(lists.updateListCheck(business, replacement.id, item.id, { check_version: 2, checked: false }))
      .rejects.toMatchObject({ status: 404 });
  });

  it("aísla el negocio y conserva los datos históricos cuando el producto queda inactivo", async () => {
    await expect(lists.createList(business, command(otherProductId))).rejects.toMatchObject({ status: 409 });
    const created = await lists.createList(business, command());
    await expect(lists.readList(otherBusiness, created.id, signal)).rejects.toMatchObject({ status: 404 });
    expect(await lists.readListReceipt(otherBusiness, requestKey)).toBeNull();
    const state = parseBusinessDemo(storage.value);
    applyDemoProductUpdate(state, business, productId, { expected_version: 1, is_active: false }, now);
    storage.value = state;
    expect((await lists.readListCatalog(business, 1, "", signal)).data).toEqual([]);
    const detail = await lists.readList(business, created.id, signal);
    expect(detail.items[0]).toMatchObject({ name: "Café de prueba", quantity: "1.25", available: false });
  });
});
