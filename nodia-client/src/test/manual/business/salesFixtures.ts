// Synthetic browser QA only. No domain write, provider request, or real payment is performed.
import { lineSubtotal, quantityThousandths } from "../../../modules/business/infrastructure/saleQuantities";
import { AxiosError } from "axios";
import type { InternalAxiosRequestConfig } from "axios";
import type { ProductEntity } from "../../../modules/business/infrastructure/types";
import type { Sale, SaleCommand, SaleItem } from "../../../modules/business/infrastructure/salesTypes";
const sales = new Map<string, Sale>();
const receipts = new Map<string, Sale>();
let failedResponse = false;
let barcodeConflictUsed = false;
let productPriceFailureUsed = false;
export function salesFixture(request: InternalAxiosRequestConfig, products: ProductEntity[], businessId: string) {
  const url = request.url ?? "";
  const response = (data: unknown, status = 200) => ({ config: request, data, status, statusText: "Synthetic POS QA", headers: {} });
  const reject = (status: number, message: string): never => { throw new AxiosError(message, "ERR_BAD_RESPONSE", request, undefined, response({ message }, status)); };
  if (url.endsWith("/products/availability-summary")) {
    const active = products.filter((product) => product.is_active);
    const tracked = active.filter((product) => product.track_stock);
    return response({ total: active.length, tracked: tracked.length, untracked: active.length - tracked.length,
      in_stock: tracked.filter((product) => product.stock > 0).length,
      out_of_stock: tracked.filter((product) => product.stock === 0).length, activity: "active" });
  }
  if (url.endsWith("/products/by-barcode")) {
    const product = products.find((item) => item.barcode === request.params?.barcode);
    return product ? response(product) : reject(404, "Código no vinculado (fixture)");
  }
  if (/\/products\/[^/]+\/image$/.test(url) && request.method === "get") return response(null);
  const productId = /\/products\/([^/]+)$/.exec(url)?.[1];
  if (productId) {
    const product = products.find((item) => item.id === productId);
    if (!product) return reject(404, "Producto inexistente (fixture)");
    if (request.method === "put") {
      if (new URLSearchParams(location.search).get("barcodeConflict") === "1" && !barcodeConflictUsed) { barcodeConflictUsed = true; return reject(409, "product:barcode_conflict"); }
      const patch = JSON.parse(String(request.data));
      if (patch.expected_version !== undefined && patch.expected_version !== product.version) return reject(409, "product:version_conflict");
      if (patch.sale_price !== undefined && new URLSearchParams(location.search).get("failProductPrice") === "1" && !productPriceFailureUsed) {
        productPriceFailureUsed = true; return reject(400, "Precio rechazado antes de guardar (fixture)");
      }
      Object.assign(product, patch, { version: (product.version ?? 0) + 1 });
      product.effective_price = String(product.is_offer_enabled ? product.offer_price : product.sale_price);
      product.price_source = product.is_offer_enabled ? "offer" : "regular";
    }
    return response(product);
  }
  const receiptKey = /\/sale-mutation-requests\/([^/]+)$/.exec(url)?.[1];
  if (receiptKey) return response(receipts.has(receiptKey) ? { status: "completed", sale: receipts.get(receiptKey), result_version: receipts.get(receiptKey)!.version } : { status: "unconfirmed" });
  if (!/\/sales(?:\/[^/]+(?:\/(?:complete|cancel))?)?$/.test(url)) return null;
  if (request.method === "get" && url.endsWith("/sales")) {
    const data = [...sales.values()].filter((sale) => !request.params?.status || sale.status === request.params.status);
    return response({ data, meta: { total: data.length, page: 1, limit: 25, total_pages: data.length ? 1 : 0 } });
  }
  const command = JSON.parse(String(request.data ?? "{}")) as SaleCommand;
  if (receipts.has(command.request_key)) return response(receipts.get(command.request_key));
  const checkout = url.endsWith("/sales/checkout");
  const id = checkout ? undefined : /\/sales\/([^/]+)/.exec(url)?.[1];
  let sale = id ? sales.get(id) : undefined;
  if (request.method === "get") return sale ? response(sale) : reject(404, "Venta inexistente (fixture)");
  const now = new Date().toISOString();
  if (!id && request.method === "post") {
    sale = { id: crypto.randomUUID(), business_id: businessId, status: "draft", currency: "CLP", payment_method: command.payment_method ?? "cash", payment_method_description: command.payment_method_description ?? null,
      total_amount: "0", version: 1, created_at: now, updated_at: now, completed_at: null, cancelled_at: null, cancellation_reason: null, items: [] };
  }
  if (!sale) return reject(404, "Venta inexistente (fixture)");
  if (id && command.expected_version !== sale.version) return reject(409, "La venta cambió (fixture)");
  if (command.items) sale.items = command.items.map((line, index): SaleItem => {
    const product = products.find((item) => item.id === line.product_id);
    const scaled = quantityThousandths(line.quantity);
    if (scaled === null || scaled <= 0n) return reject(400, "Cantidad inválida (fixture)");
    if (!product || product.business_id !== businessId || !product.is_active || product.version !== line.expected_product_version || product.effective_price !== line.expected_unit_price) return reject(409, "business:sale_product_changed");
    return { id: crypto.randomUUID(), product_id: product.id, position: index, quantity: line.quantity, product_version: product.version!, product_code_snapshot: product.code, product_barcode_snapshot: product.barcode ?? null,
      product_name_snapshot: product.name, measurement_unit_snapshot: product.measurement_unit ?? "unit", regular_unit_price: String(product.sale_price), offer_price_snapshot: product.offer_price === null || product.offer_price === undefined ? null : String(product.offer_price), is_offer_enabled_snapshot: product.is_offer_enabled ?? false,
      price_source: line.unit_price_override == null ? (product.is_offer_enabled ? "offer" : "regular") : "manual", unit_price: line.unit_price_override ?? line.expected_unit_price, line_total: lineSubtotal(line.unit_price_override ?? line.expected_unit_price, line.quantity) };
  });
  if (command.payment_method) sale.payment_method = command.payment_method;
  if (command.payment_method_description !== undefined) sale.payment_method_description = command.payment_method_description;
  sale.total_amount = String(sale.items.reduce((sum, item) => sum + BigInt(item.line_total), 0n));
  if (checkout || url.endsWith("/complete")) {
    if (BigInt(sale.total_amount) === 0n) return reject(400, "Total cero (fixture)");
    const deductions = sale.items.flatMap((line) => {
      const product = products.find((candidate) => candidate.id === line.product_id);
      if (!product || product.version !== line.product_version) return reject(409, "business:sale_product_changed");
      if (!product.track_stock) return [];
      const quantity = quantityThousandths(line.quantity) ?? 0n;
      const stock = quantityThousandths(product.stock) ?? 0n;
      if (stock < quantity) return reject(409, "business:sale_stock_insufficient");
      return [{ product, stock: Number(stock - quantity) / 1000 }];
    });
    for (const deduction of deductions) {
      deduction.product.stock = deduction.stock;
      deduction.product.version = (deduction.product.version ?? 0) + 1;
    }
    sale.status = "completed";
    sale.completed_at = now;
  }
  if (url.endsWith("/cancel")) { sale.status = "cancelled"; sale.cancelled_at = now; sale.cancellation_reason = command.cancellation_reason ?? null; }
  if (request.method === "delete") sale.status = "discarded";
  if (id) sale.version++;
  sale.updated_at = now; sales.set(sale.id, sale); receipts.set(command.request_key, structuredClone(sale));
  if (new URLSearchParams(location.search).get("failSale") === "1" && !failedResponse) { failedResponse = true; return reject(503, "Respuesta perdida después de COMMIT (fixture)"); }
  return response(sale);
}
