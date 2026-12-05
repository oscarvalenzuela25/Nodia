import type { ProductEntity } from "../../../../../../infrastructure/types";
import { invoiceOptionError, type InvoiceProvisionalRow, type InvoiceUpdateField } from "./helpers";

type BarcodeRow = Pick<InvoiceProvisionalRow, "id" | "barcode" | "provider_id" | "manual_match" | "catalogOptions">;
type BarcodeProduct = Pick<ProductEntity, "id" | "business_id" | "name" | "barcode" | "provider_id">;
type ProviderId = string | null | undefined;

export interface InvoiceBarcodeConflict {
  rowIndex: number;
  barcode: string;
  providerId: ProviderId;
  match:
    | { kind: "row"; rowIndex: number; providerId: ProviderId }
    | { kind: "catalog"; productId: string; name: string; rowIndex?: number; providerId: ProviderId };
}

function submits(row: BarcodeRow, field: InvoiceUpdateField) {
  return !row.manual_match || row.manual_match.fields.includes(field);
}

function resolveInvoiceRowProvider(row: BarcodeRow, catalog: Map<string, BarcodeProduct>, invoiceProviderId: string): ProviderId {
  if (submits(row, "provider_id") && row.provider_id !== undefined) return row.provider_id;
  if (!row.id) return invoiceProviderId || undefined;
  const providerId = catalog.get(row.id)?.provider_id;
  return providerId === undefined ? row.catalogOptions?.provider_id : providerId;
}

export function findInvoiceBarcodeConflicts(
  rows: readonly BarcodeRow[],
  products: readonly BarcodeProduct[],
  businessId: string,
  invoiceProviderId: string,
): InvoiceBarcodeConflict[] {
  const candidates = rows.flatMap((row, rowIndex) => {
    if (!submits(row, "barcode") || typeof row.barcode !== "string" || invoiceOptionError(row, "barcode")) return [];
    return [{ row, rowIndex, barcode: row.barcode }];
  });
  if (!candidates.length) return [];

  const catalog = new Map<string, BarcodeProduct>();
  const catalogOwners = new Map<string, BarcodeProduct>();
  for (const product of products) {
    if (product.business_id !== businessId) continue;
    catalog.set(product.id, product);
    if (product.barcode) catalogOwners.set(product.barcode, product);
  }
  const rowIndexes = new Map<string, number>();
  for (const [index, row] of rows.entries()) {
    if (row.id && !rowIndexes.has(row.id)) rowIndexes.set(row.id, index);
  }

  const previousRows = new Map<string, { rowIndex: number; productId: string | undefined; providerId: ProviderId }>();
  const conflicts: InvoiceBarcodeConflict[] = [];
  for (const { row, rowIndex, barcode } of candidates) {
    const providerId = resolveInvoiceRowProvider(row, catalog, invoiceProviderId);
    const base = { rowIndex, barcode, providerId };
    const owner = catalogOwners.get(barcode);
    const previous = previousRows.get(barcode);

    if (owner && owner.id !== row.id) {
      conflicts.push({
        ...base,
        match: {
          kind: "catalog", productId: owner.id, name: owner.name,
          rowIndex: rowIndexes.get(owner.id), providerId: owner.provider_id,
        },
      });
    } else if (previous && (!row.id || previous.productId !== row.id)) {
      conflicts.push({ ...base, match: { kind: "row", rowIndex: previous.rowIndex, providerId: previous.providerId } });
    }

    if (!previous) previousRows.set(barcode, { rowIndex, productId: row.id, providerId });
  }
  return conflicts;
}
