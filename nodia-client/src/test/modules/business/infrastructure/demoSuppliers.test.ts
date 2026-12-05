import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readDemoRecord, writeDemoAggregate } from "../../../../demo/demoStorage";
import { parseBusinessDemo } from "../../../../modules/business/infrastructure/demoBusinessState";
import type { DemoContactValues } from "../../../../modules/business/infrastructure/demoSupplierSchemas";
import { getDemoSupplier, listDemoSuppliers, saveDemoSupplier } from "../../../../modules/business/infrastructure/demoSuppliers";
import {
  createDemoSupplierContact, listDemoSupplierContacts, toggleDemoSupplierContact, updateDemoSupplierContact,
} from "../../../../modules/business/infrastructure/demoSupplierContacts";

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof import("../../../../demo/demoStorage")>(),
  readDemoRecord: vi.fn(),
  writeDemoAggregate: vi.fn(),
}));

const businessA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const businessB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const requestKey = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const timestamp = "2026-12-01T14:00:00.000Z";
const values: DemoContactValues = {
  name: "María", phone: [{ number: "+56998765432" }], email: null, description: null, is_active: true,
  schedule: { monday: [{ from: null, to: null, description: "Despacho" }] }, visit_date: "2028-02-29",
};

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  let saved: unknown = {
    ...parseBusinessDemo(undefined),
    businesses: [businessA, businessB].map((id, index) => ({
      id, name: `Business ${index + 1}`, is_active: true, translates: [], revision: 1,
      created_at: timestamp, updated_at: timestamp,
    })),
  };
  vi.mocked(readDemoRecord).mockImplementation(async () => structuredClone(saved));
  vi.mocked(writeDemoAggregate).mockImplementation(async (_store, write) => {
    const { data, result } = write(structuredClone(saved), {} as IDBTransaction);
    saved = data;
    return result;
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("demo suppliers and contacts", () => {
  it("keeps supplier lookups scoped, filters activity while preserving historical IDs, and rejects a stale edit", async () => {
    const first = await saveDemoSupplier(businessA, { name: "  Cooperativa Sur  ", tax: 0 });
    await saveDemoSupplier(businessA, { name: "Cooperativa Norte", tax: 10 });
    const other = await saveDemoSupplier(businessB, { name: "Cooperativa Sur", tax: 19 });
    expect(first).toMatchObject({ name: "cooperativa sur", tax: 0, is_active: true, use_ocr: false, revision: 1 });
    expect(await listDemoSuppliers(businessA, { search: " COOPERATIVA ", limit: 1, page: 2 })).toMatchObject({
      data: [first], meta: { total_items: 2, total_pages: 2 },
    });
    expect((await listDemoSuppliers(businessA, { search: first.id.toUpperCase() })).data).toEqual([first]);
    expect((await listDemoSuppliers(businessA, { search: first.id.slice(0, -1) })).data).toEqual([]);
    expect((await listDemoSuppliers(businessA, { search: other.id })).data).toEqual([]);
    await expect(getDemoSupplier(businessA, other.id)).rejects.toMatchObject({ key: "business:demo_supplier_missing" });
    await saveDemoSupplier(businessA, { is_active: false }, first);
    await expect(saveDemoSupplier(businessA, { tax: 19 }, first)).rejects.toMatchObject({ key: "business:demo_supplier_conflict" });
    expect(await listDemoSuppliers(businessA, { active: true, page: 2, limit: 1 })).toMatchObject({
      data: [{ name: "cooperativa norte" }], meta: { page: 1, total_items: 1 },
    });
    expect((await listDemoSuppliers(businessA, { search: first.id, active: true })).data).toEqual([]);
    expect(await getDemoSupplier(businessA, first.id)).toMatchObject({ tax: 0, is_active: false, revision: 2 });
  });

  it("stores a civil visit date and pending weekday, and creates exactly one row per contact intent", async () => {
    const supplier = await saveDemoSupplier(businessA, { name: "Cooperativa Sur" });
    await expect(createDemoSupplierContact(businessA, supplier.id, { ...values, visit_date: "2026-02-29" }, requestKey))
      .rejects.toMatchObject({ key: "business:demo_supplier_contact_invalid" });
    const contact = await createDemoSupplierContact(businessA, supplier.id, values, requestKey);
    await expect(createDemoSupplierContact(businessA, supplier.id, values, requestKey)).resolves.toEqual(contact);
    await expect(createDemoSupplierContact(businessA, supplier.id, { ...values, name: "Otro" }, requestKey))
      .rejects.toMatchObject({ key: "business:demo_supplier_contact_conflict" });
    const page = { page: 1, limit: 25, search: "mar" };
    expect(await listDemoSupplierContacts(businessA, supplier.id, page)).toMatchObject({
      data: [{ visit_date: "2028-02-29", schedule: values.schedule }], meta: { total_items: 1 },
    });
    await expect(listDemoSupplierContacts(businessB, supplier.id, page)).rejects.toMatchObject({ key: "business:demo_supplier_missing" });

    await expect(updateDemoSupplierContact(businessA, supplier.id, contact.id, contact.version, { ...values, schedule: {} }))
      .rejects.toMatchObject({ key: "business:demo_supplier_contact_conflict" });
    await expect(updateDemoSupplierContact(businessA, supplier.id, contact.id, contact.version,
      { ...values, schedule: { monday: [] }, visit_date: null })).resolves.toMatchObject({ schedule: {}, visit_date: null, version: 2 });
    await expect(toggleDemoSupplierContact(businessA, supplier.id, contact.id, contact.version, false))
      .rejects.toMatchObject({ key: "business:demo_supplier_contact_conflict" });
    await expect(toggleDemoSupplierContact(businessA, supplier.id, contact.id, 2, false)).resolves.toMatchObject({ is_active: false, version: 3 });
  });
});
