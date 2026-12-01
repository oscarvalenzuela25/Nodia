import { describe, expect, it } from "vitest";
import { parseBusinessDemo } from "../../../../modules/business/infrastructure/demoBusinessState";
import { applyDemoSale, listDemoSales } from "../../../../modules/business/infrastructure/demoSales";
import type { SalePayment } from "../../../../modules/business/infrastructure/salesTypes";
import type { ProductEntity } from "../../../../modules/business/infrastructure/types";

const now = "2026-11-30T18:00:00.000Z";
const next = "2026-11-30T18:01:00.000Z";
const businessId = "c7f0a77d-a300-4dfe-a044-a72a57fa35a0";
const otherBusiness = "8b276584-8b77-41d5-99e7-ab142407305e";
const productId = "ef694ac1-14bc-4bd8-94d6-044196c581be";
const requestKey = "944b36f9-2abb-4801-8867-186e704e08e4";
const secondRequest = "b7d3462f-24f9-424e-8ab2-948d6f8030ea";
const firstHash = "1".repeat(64);
const secondHash = "2".repeat(64);
const payments: SalePayment[] = [
  { payment_method: "cash", amount: "1000" },
  { payment_method: "card", amount: "1101" },
];

function demoCatalog(product: Partial<ProductEntity> = {}) {
  return parseBusinessDemo({
    version: 1,
    businesses: [businessId, otherBusiness].map(id => ({ id, revision: 1, name: "Negocio de prueba",
      is_active: true, translates: [], created_at: now, updated_at: now })),
    products: [{
      id: productId, business_id: businessId, code: "DEMO", barcode: "123456789", name: "Avena",
      measurement_unit: "kg", cost_price: 1000, cost_price_tax: 1200, sale_price: 2800, offer_price: 2401,
      is_offer_enabled: true, effective_price: "2401", price_source: "offer", stock: 1.125, track_stock: true,
      allow_zero_stock_sales: false, version: 1, is_active: true, created_at: now, updated_at: now,
      ...product,
    }],
    sales: [], saleReceipts: {}, productLogs: [],
  });
}

function checkout(input: { key?: string; version?: number; quantity?: number; expectedPrice?: string; split?: SalePayment[] } = {}) {
  return {
    operation: "checkout" as const,
    command: {
      request_key: input.key ?? requestKey,
      ...(input.split ? { payments: input.split } : { payment_method: "cash" as const }),
      items: [{ product_id: productId, quantity: input.quantity ?? .875,
        expected_product_version: input.version ?? 1, expected_unit_price: input.expectedPrice ?? "2401" }],
    },
  };
}

describe("checkout local de Negocios", () => {
  it("descuenta fracciones exactas, congela el acuerdo y permite recuperar la misma venta sin duplicar el stock", () => {
    const state = demoCatalog();
    const sale = applyDemoSale(state, businessId, checkout({ split: payments }), firstHash, now);
    expect(sale).toMatchObject({ status: "completed", total_amount: "2101", payment_method: "mixed", payments });
    expect(sale.items).toMatchObject([{ quantity: .875, unit_price: "2401", line_total: "2101", measurement_unit_snapshot: "kg" }]);
    expect(state.products[0]).toMatchObject({ stock: .25, version: 2, updated_at: now });
    expect(applyDemoSale(state, businessId, checkout({ split: payments }), firstHash, next)).toEqual(sale);
    expect(state.sales).toHaveLength(1);
    expect(state.products[0].stock).toBe(.25);
    expect(() => applyDemoSale(state, businessId, checkout({ quantity: 1 }), secondHash, next))
      .toThrow(expect.objectContaining({ key: "business:sale_request_conflict" }));
  });

  it("rechaza cotizaciones obsoletas y pagos desequilibrados conservando el agregado original", () => {
    const state = demoCatalog();
    const before = structuredClone(state);
    expect(() => applyDemoSale(state, businessId, checkout({ expectedPrice: "2800" }), firstHash, now))
      .toThrow(expect.objectContaining({ key: "business:sale_product_changed" }));
    expect(() => applyDemoSale(state, businessId, checkout({ split: [
      { payment_method: "cash", amount: "1000" }, { payment_method: "card", amount: "1100" },
    ] }), firstHash, now)).toThrow(expect.objectContaining({ key: "business:sale_payment_total_mismatch" }));
    expect(() => applyDemoSale(state, otherBusiness, checkout(), firstHash, now))
      .toThrow(expect.objectContaining({ key: "business:sale_product_unavailable" }));
    expect(state).toEqual(before);
    applyDemoSale(state, businessId, checkout(), firstHash, now);
    expect(() => applyDemoSale(state, businessId, checkout({ key: secondRequest }), secondHash, next))
      .toThrow(expect.objectContaining({ key: "business:sale_product_changed" }));
    expect(() => applyDemoSale(state, businessId, checkout({ key: secondRequest, version: 2, quantity: .251 }), secondHash, next))
      .toThrow(expect.objectContaining({ key: "business:sale_stock_insufficient" }));
    expect(state.sales).toHaveLength(1);
  });

  it("vende con stock cero cuando se habilita expresamente e ignora el saldo de productos sin control", () => {
    const permission = demoCatalog({ stock: .125, allow_zero_stock_sales: true });
    applyDemoSale(permission, businessId, checkout(), firstHash, now);
    expect(permission.products[0]).toMatchObject({ stock: 0, version: 2 });
    applyDemoSale(permission, businessId, checkout({ key: secondRequest, version: 2 }), secondHash, next);
    expect(permission.products[0]).toMatchObject({ stock: 0, version: 2 });
    const untracked = demoCatalog({ stock: .125, track_stock: false });
    applyDemoSale(untracked, businessId, checkout(), firstHash, now);
    expect(untracked.products[0]).toMatchObject({ stock: .125, version: 1 });
  });

  it("aplica la anulación sin reponer unidades y pagina los registros de pago por importe filtrado", () => {
    const state = demoCatalog();
    const sale = applyDemoSale(state, businessId, checkout({ split: payments }), firstHash, now);
    const original = listDemoSales(state, businessId, { page: 2, limit: 1 });
    expect(original.meta).toMatchObject({ total: 2, total_amount: "2101", page: 2 });
    expect(original.data).toHaveLength(1);
    const cash = listDemoSales(state, businessId, { payment_method: "cash", search: "avena" });
    expect(cash.meta).toMatchObject({ total: 1, total_amount: "1000" });
    expect(cash.data[0].record_payment).toMatchObject({ payment_method: "cash", amount: "1000" });
    expect(listDemoSales(state, businessId, { from: "2026-11-30T17:00:00Z", to_exclusive: now }).meta.total).toBe(0);
    expect(listDemoSales(state, otherBusiness, {}).meta.total).toBe(0);
    const cancelled = applyDemoSale(state, businessId, { operation: "cancel", saleId: sale.id, command: {
      request_key: secondRequest, expected_version: 1, cancellation_reason: "Prueba de reversa comercial",
    } }, secondHash, next);
    expect(cancelled).toMatchObject({ status: "cancelled", version: 2, cancelled_at: next });
    expect(state.products[0].stock).toBe(.25);
    expect(listDemoSales(state, businessId, { status: "completed" }).meta.total).toBe(0);
    expect(parseBusinessDemo(state).saleReceipts[`${businessId}:${requestKey}`].sale.status).toBe("completed");
  });
});
