import { z } from "zod";
import { cashCatalogIdSchema, cashCategorySchema, cashDateSchema, cashUuidSchema, cashVersionSchema, cashWriteResultSchema } from "./cashSchemas";
import { CASH_AMOUNT_PATTERN } from "./cashValues";
import { invoiceAttachmentMaxBytes, invoiceAttachmentMimeTypes } from "./invoiceAttachment";

export const demoInvoiceFileLimit = invoiceAttachmentMaxBytes;
const invoiceFileMime = z.enum(invoiceAttachmentMimeTypes);
const attachment = z.strictObject({
  name: z.string().min(1).max(255),
  bytes: z.instanceof(Blob).refine(value => value.size > 0 && value.size <= demoInvoiceFileLimit && invoiceFileMime.safeParse(value.type).success),
});

const invoice = z.strictObject({
  id: cashCatalogIdSchema,
  business_id: cashUuidSchema,
  provider_id: z.string().min(1).max(100).nullable(),
  code: z.string().max(255).nullable(),
  total_amount: z.int().nonnegative().max(2_147_483_647),
  issueDate: z.union([cashDateSchema, z.literal("")]),
  notes: z.string(),
  is_active: z.boolean(),
  version: cashVersionSchema,
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
  attachment: attachment.optional(),
});

const movementFields = {
  id: cashUuidSchema,
  category_id: cashCatalogIdSchema,
  business_id: cashUuidSchema,
  amount: z.string().regex(CASH_AMOUNT_PATTERN),
  occurred_on: cashDateSchema,
  is_active: z.boolean(),
  version: cashVersionSchema,
};
const manualMovement = z.strictObject({
  ...movementFields,
  type: z.enum(["income", "expense"]),
  source: z.literal("manual"),
  description: z.string(),
});
const invoiceMovement = z.strictObject({
  ...movementFields,
  type: z.literal("expense"),
  source: z.literal("invoice"),
  invoiceId: cashCatalogIdSchema,
  withdrawn: z.boolean(),
});

const acknowledged = cashWriteResultSchema.refine(row =>
  row.status === "committed" && row.operation !== "invoice_ocr_confirm" && row.operation !== "ocr_product_save");
export const demoBusinessAccountingSchema = z.strictObject({
  lastNumber: z.union([cashCatalogIdSchema, z.literal("0")]),
  categories: z.array(cashCategorySchema),
  invoices: z.array(invoice),
  movements: z.array(z.discriminatedUnion("source", [manualMovement, invoiceMovement])),
  receipts: z.record(z.string(), z.strictObject({
    businessId: cashUuidSchema,
    fingerprint: z.string().regex(/^[0-9a-f]{64}$/u),
    receipt: acknowledged,
  })),
});

export type DemoBusinessAccounting = z.infer<typeof demoBusinessAccountingSchema>;
export type DemoInvoice = z.infer<typeof invoice>;
export type DemoInvoiceAttachment = z.infer<typeof attachment>;
export type DemoCashMovement = DemoBusinessAccounting["movements"][number];

export function accountingMatchesBusinesses(accounting: DemoBusinessAccounting, businessIds: ReadonlySet<string>): boolean {
  const categories = new Map(accounting.categories.map(row => [row.id, row.business_id]));
  const invoices = new Map(accounting.invoices.map(row => [row.id, row]));
  const movementIds = new Set(accounting.movements.map(row => row.id));
  const invoiceMovementIds = accounting.movements.flatMap(row => row.source === "invoice" ? [row.invoiceId] : []);
  const numberIsAllocated = (id: string) => BigInt(id) <= BigInt(accounting.lastNumber);
  return categories.size === accounting.categories.length && invoices.size === accounting.invoices.length &&
    movementIds.size === accounting.movements.length && new Set(invoiceMovementIds).size === invoiceMovementIds.length &&
    accounting.categories.every(row => numberIsAllocated(row.id) && businessIds.has(row.business_id)) &&
    accounting.invoices.every(row => numberIsAllocated(row.id) && businessIds.has(row.business_id)) &&
    accounting.movements.every(row => {
      if (categories.get(row.category_id) !== row.business_id) return false;
      if (row.source === "manual") return true;
      const invoice = invoices.get(row.invoiceId);
      return invoice?.business_id === row.business_id && (row.withdrawn ? !row.is_active :
        String(invoice.total_amount) === row.amount && invoice.issueDate === row.occurred_on);
    }) &&
    Object.entries(accounting.receipts).every(([key, { businessId, receipt }]) =>
      businessIds.has(businessId) && key === `${businessId}:${receipt.request_key}`);
}
