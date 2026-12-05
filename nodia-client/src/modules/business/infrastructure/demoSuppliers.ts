import { demoStorageErrorKey } from "../../../demo/demoQuerySync";
import { DemoBusinessError, readBusinessDemo, requireDemoBusiness, writeBusinessDemo, type BusinessDemoState } from "./demoBusinessState";
import { demoSupplierValuesSchema, type DemoSupplier } from "./demoSupplierSchemas";
import type { PaginationMeta } from "./types";

type SupplierListOptions = { page?: number; limit?: number; search?: string; active?: boolean };

export function demoSupplierErrorKey(error: unknown) {
  return error instanceof DemoBusinessError ? error.key : demoStorageErrorKey(error);
}

export function requireDemoSupplier(state: BusinessDemoState, businessId: string, supplierId: string): DemoSupplier {
  requireDemoBusiness(state, businessId);
  const supplier = state.suppliers.find(row => row.id === supplierId && row.business_id === businessId);
  if (!supplier) throw new DemoBusinessError("business:demo_supplier_missing");
  return supplier;
}

export async function getDemoSupplier(businessId: string, supplierId: string, signal?: AbortSignal): Promise<DemoSupplier> {
  return requireDemoSupplier(await readBusinessDemo(signal), businessId, supplierId);
}

export async function listDemoSuppliers(
  businessId: string,
  options: SupplierListOptions = {},
  signal?: AbortSignal,
): Promise<{ data: DemoSupplier[]; meta: PaginationMeta }> {
  const { page = 1, limit = 25, search, active } = options;
  const state = await readBusinessDemo(signal);
  requireDemoBusiness(state, businessId);
  const term = search?.trim().toLowerCase() ?? "";
  const rows = state.suppliers.filter(row => row.business_id === businessId &&
    (row.name.includes(term) || row.id === term) &&
    (active === undefined || row.is_active === active)).reverse();
  const totalPages = Math.ceil(rows.length / limit);
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const start = (currentPage - 1) * limit;
  return {
    data: rows.slice(start, start + limit),
    meta: { page: currentPage, limit, total_items: rows.length, total_pages: totalPages },
  };
}

type SupplierValues = Pick<DemoSupplier, "name" | "tax" | "is_active">;

export async function saveDemoSupplier(businessId: string, values: Partial<SupplierValues>, previous?: { id: string; revision?: number }) {
  return writeBusinessDemo(state => {
    const current = previous ? requireDemoSupplier(state, businessId, previous.id) : undefined;
    if (current && current.revision !== previous?.revision) throw new DemoBusinessError("business:demo_supplier_conflict");
    const parsed = demoSupplierValuesSchema.safeParse({ tax: 19, is_active: true, ...current, ...values });
    if (!parsed.success) throw new DemoBusinessError("business:demo_supplier_invalid", "invalid");
    const now = new Date().toISOString();
    if (current) {
      Object.assign(current, parsed.data, { revision: current.revision + 1, updated_at: now });
      return current;
    }
    const supplier = {
      ...parsed.data, id: crypto.randomUUID(), business_id: businessId, use_ocr: false as const,
      revision: 1, created_at: now, updated_at: now,
    };
    requireDemoBusiness(state, businessId);
    state.suppliers.push(supplier);
    return supplier;
  });
}
