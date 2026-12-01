import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as storage from "../../../../demo/demoStorage";
import useAuthStore from "../../../../store/authStore";
import { readDemoCashReceipt, writeDemoCash } from "../../../../modules/business/infrastructure/demoBusinessAccounting";
import {
  getDemoCashCategories, getDemoCashMovements, getDemoInvoiceAttachment, getDemoInvoices, projectDemoCashMonthlySummary,
} from "../../../../modules/business/infrastructure/demoBusinessAccountingReads";
import { parseBusinessDemo } from "../../../../modules/business/infrastructure/demoBusinessState";
import type { CashMutationCommand } from "../../../../modules/business/infrastructure/cashTypes";

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...await importOriginal<typeof storage>(),
  readDemoRecord: vi.fn(), writeDemoAggregate: vi.fn(),
}));

const businessA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const businessB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const date = "2026-11-30";
const now = `${date}T12:00:00.000Z`;
let db: unknown;
let attempt: string;

beforeEach(() => {
  vi.stubEnv("VITE_DEMO_MODE", "true");
  vi.stubGlobal("crypto", webcrypto);
  useAuthStore.getState().logout();
  db = {
    version: 1, businesses: [businessA, businessB].map(id => ({ id, revision: 1, name: "Demo business", is_active: true,
      translates: [], created_at: now, updated_at: now })), products: [], sales: [], productLogs: [], saleReceipts: {},
  };
  attempt = crypto.randomUUID();
  vi.mocked(storage.readDemoRecord).mockImplementation(async () => db);
  vi.mocked(storage.writeDemoAggregate).mockImplementation(async (_name, update) => {
    const next = update(db, {} as IDBTransaction);
    db = next.data;
    return next.result;
  });
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

function write(command: CashMutationCommand, business = businessA, key: string = crypto.randomUUID()) {
  return writeDemoCash(business, key, command);
}

async function makeCategory(name = "Mercadería", business = businessA) {
  const result = await write({ operation: "category_create", fields: { name, description: "" } }, business);
  if (result.operation !== "category_create") throw new Error("category fixture failed");
  return result.result.category;
}

function fakePdf(header = "%PDF-1.6"): File {
  const bytes = new TextEncoder().encode(header);
  const file = new File([bytes], "doc.pdf", { type: "application/pdf" });
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.buffer });
  return file;
}

describe("manual demo invoices and Cash", () => {
  it("commits file, invoice, expense and receipt together and replays an exact intent once", async () => {
    const { id } = await makeCategory();
    const command = { operation: "invoice_create", file: fakePdf(), fields: { code: " D-001 ", total_amount: 1900,
      cash_category_id: id, path_storage: "", data: { issue_date: date, notes: "manual" } } } as const;
    const receipt = await write(command, businessA, attempt);
    if (receipt.operation !== "invoice_create") throw new Error("unexpected receipt");
    expect(await write(command, businessA, attempt)).toEqual(receipt);
    expect(await readDemoCashReceipt(businessA, attempt)).toEqual(receipt);
    await expect(write({ ...command, file: fakePdf("%PDF-1.7") }, businessA, attempt)).rejects.toMatchObject({ key: "business:cash_request_key_conflict" });
    const { invoice_id, cash_movement_id } = receipt.result;
    expect(await getDemoInvoiceAttachment(businessA, invoice_id)).toMatchObject({ name: "doc.pdf", bytes: { type: "application/pdf", size: 8 } });
    const filtered = await getDemoInvoices(businessA, { q: { code_cont: "d-00" } });
    expect(filtered.data).toHaveLength(1);
    expect(filtered.data[0]).toMatchObject({ id: invoice_id, code: "D-001", total_amount: 1900, cash_expense: { movement_id: cash_movement_id } });
    expect(await getDemoCashMovements(businessA, { page: 1, limit: 5 })).toMatchObject({
      data: [{ id: cash_movement_id, amount: "1900", invoice: { id: invoice_id } }], summary: { expense: { total_amount: "1900", count: 1 } },
    });
    expect((await getDemoInvoices(businessB, {})).data).toEqual([]);
    await expect(getDemoInvoiceAttachment(businessB, invoice_id)).rejects.toMatchObject({ key: "business:resource_not_found" });
  });

  it("withdraws, restores and recategorizes one expense with its independent activity", async () => {
    const first = await makeCategory();
    const second = await makeCategory("Transporte");
    const create = await write({ operation: "invoice_create", fields: { path_storage: "", code: "T-01", total_amount: 760,
      cash_category_id: first.id, data: { issue_date: date } } });
    if (create.operation !== "invoice_create" || !create.result.cash_movement_id) throw new Error("invoice fixture failed");
    const { invoice_id: id, cash_movement_id: movement } = create.result;
    const edit = (version: number, fields: Partial<Extract<CashMutationCommand, { operation: "invoice_update" }>["fields"]>) =>
      write({ operation: "invoice_update", id, fields: { expected_version: version, ...fields } });
    await write({ operation: "movement_update", id: movement, fields: { expected_version: 1, is_active: false } });
    await edit(1, { cash_category_id: second.id, total_amount: 800 });
    expect((await getDemoCashMovements(businessA, { page: 1, limit: 10 })).data).toMatchObject([{ id: movement, amount: "800", category_id: second.id, is_active: false }]);
    await edit(2, { cash_category_id: null, total_amount: 0 });
    expect((await getDemoCashMovements(businessA, { page: 1, limit: 10 })).data).toEqual([]);
    await edit(3, { cash_category_id: first.id, total_amount: 900 });
    expect((await getDemoCashMovements(businessA, { page: 1, limit: 10, active: true })).data).toMatchObject([{ id: movement, is_active: true, amount: "900" }]);
    const state = parseBusinessDemo(db);
    expect(state.accounting?.movements).toHaveLength(1);
    expect(projectDemoCashMonthlySummary(state, businessA, date).summary.expense).toEqual({ count: 1, total_amount: "900" });
    await expect(edit(3, { total_amount: 850 })).rejects.toMatchObject({ key: "business:cash_version_conflict" });
    await expect(edit(4, { total_amount: 0 })).rejects.toMatchObject({ key: "business:cash_invoice_invalid_amount" });
    expect(parseBusinessDemo(db)).toEqual(state);
  });

  it("rejects invalid attachments, duplicate normalized categories, and cross-business links without effects", async () => {
    const category = await makeCategory("Ｍercadería");
    await expect(makeCategory("mer ca DERÍA")).rejects.toMatchObject({ key: "business:cash_category_name_exists" });
    await makeCategory("mercadería", businessB);
    await write({ operation: "movement_create", fields: { type: "income", description: "Feria", category_id: category.id,
      amount: "9999999999999", occurred_on: date } });
    const baseline = parseBusinessDemo(db);
    await expect(write({ operation: "invoice_create", file: fakePdf("<html>"), fields: { path_storage: "" } }))
      .rejects.toMatchObject({ key: "business:demo_invoice_file_invalid" });
    await expect(write({ operation: "invoice_create", fields: { path_storage: "", total_amount: 20,
      cash_category_id: category.id, data: { issue_date: date } } }, businessB)).rejects.toMatchObject({ key: "business:resource_not_found" });
    expect(parseBusinessDemo(db)).toEqual(baseline);
    expect((await getDemoCashCategories(businessB, { page: 1, limit: 1 })).data).toHaveLength(1);
    expect(projectDemoCashMonthlySummary(baseline, businessA, date).summary.income.total_amount).toBe("9999999999999");
  });

  it("discards an earlier visitor file write even after login and logout return to demo", async () => {
    const file = new File(["%PDF-1.6"], "doc.pdf", { type: "application/pdf" });
    let finishReading!: (bytes: ArrayBuffer) => void;
    const reading = new Promise<ArrayBuffer>(resolve => { finishReading = resolve; });
    Object.defineProperty(file, "arrayBuffer", { value: () => reading });
    const pending = write({ operation: "invoice_create", file, fields: { path_storage: "" } });
    useAuthStore.getState().login({ token: "test-token", expiresAt: Date.now() + 60_000, user: { id: "account-qa", name: "QA" } });
    useAuthStore.getState().logout();
    finishReading(new TextEncoder().encode("%PDF-1.6").buffer);
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(storage.writeDemoAggregate).not.toHaveBeenCalled();
    expect((await getDemoInvoices(businessA, {})).data).toEqual([]);
  });
});
