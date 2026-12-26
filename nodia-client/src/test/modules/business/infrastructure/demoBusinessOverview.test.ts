import { expect, it } from "vitest";
import { projectDemoBusinessOverview } from "../../../../modules/business/infrastructure/demoBusinessOverview";
import { parseBusinessDemo } from "../../../../modules/business/infrastructure/demoBusinessState";

it("derives invoice and cash totals from the selected business and the civil month", () => {
  const own = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const created = "2026-11-30T15:00:00.000Z";
  const provider = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const state = parseBusinessDemo(undefined);
  state.businesses = [own, other].map(id => ({ id, name: "Negocio", revision: 1, is_active: true,
    translates: [], created_at: created, updated_at: created }));
  const supplier = { tax: 19, revision: 1, is_active: true, use_ocr: false as const, created_at: created, updated_at: created };
  state.suppliers = [
    { ...supplier, id: provider, business_id: own, name: "proveedor propio" },
    { ...supplier, id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", business_id: own, name: "proveedor inactivo", is_active: false },
    { ...supplier, id: "ffffffff-ffff-4fff-8fff-ffffffffffff", business_id: other, name: "proveedor ajeno" },
  ];
  const invoice = { provider_id: null, code: "A-07", version: 1, notes: "", total_amount: 3500, issueDate: "2026-11-28",
    is_active: true, created_at: created, updated_at: created };
  const movement = { source: "manual" as const, type: "expense" as const, description: "Compra", category_id: "5", version: 1,
    amount: "1230", occurred_on: "2026-11-29", is_active: true };
  const category = { name: "Categoría", is_active: true, description: "", version: 1 };
  const movementId = (suffix: number) => `cccccccc-cccc-4ccc-8ccc-ccccccccccc${suffix}`;
  state.accounting = { lastNumber: "6", categories: [
    { ...category, id: "5", business_id: own }, { ...category, id: "6", business_id: other },
  ], receipts: {}, invoices: [
    { ...invoice, id: "1", business_id: own, provider_id: provider,
      attachment: { name: "factura.pdf", bytes: new Blob(["%PDF-"], { type: "application/pdf" }) } },
    { ...invoice, id: "2", business_id: own, issueDate: "2026-10-31", total_amount: 1400, is_active: false },
    { ...invoice, id: "3", business_id: other, total_amount: 9900 },
  ], movements: [
    { ...movement, id: movementId(1), business_id: own },
    { ...movement, id: movementId(2), business_id: own, is_active: false },
    { ...movement, id: movementId(3), business_id: other, category_id: "6", type: "income" },
    { ...movement, id: movementId(4), business_id: own, type: "income", occurred_on: "2026-12-01" },
  ] };

  const overview = projectDemoBusinessOverview(parseBusinessDemo(state), own, "2026-11-30");
  expect(overview).toMatchObject({
    monthlyBilled: "3500", monthlyExpense: "1230", monthlyIncome: "0", month: "2026-11", providersCount: 2,
    billedByMonth: [{ period: "2026-11", amount: "3500" }, { period: "2026-10", amount: "1400" }],
    activeProviders: [{ id: provider, name: "proveedor propio" }],
    recentInvoices: [{ id: "1", code: "A-07", date: "2026-11-28", amount: "3500",
      providerName: "proveedor propio", attachmentName: "factura.pdf" }],
  });
  expect(overview.recentInvoices[0]).not.toHaveProperty("attachment");
});
