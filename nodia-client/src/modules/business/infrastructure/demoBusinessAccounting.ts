import { z } from "zod";
import { canUseDemoMarketData } from "../../../demo/demoQuerySync";
import useAuthStore from "../../../store/authStore";
import { DemoBusinessError, readBusinessDemo, requireDemoBusiness, writeBusinessDemo, type BusinessDemoState } from "./demoBusinessState";
import { demoInvoiceFileLimit, type DemoBusinessAccounting, type DemoCashMovement, type DemoInvoice, type DemoInvoiceAttachment } from "./demoBusinessAccountingSchema";
import { cashCatalogIdSchema, cashUuidSchema, cashVersionSchema } from "./cashSchemas";
import type { CashCategory, CashMovement, CashMutationCommand, CashReceipt } from "./cashTypes";
import { isCashCivilDate } from "./cashValues";
import { requireDemoSupplier } from "./demoSuppliers";
import { categoryFields, movementFields } from "../pages/BusinessDetail/components/CashTab/CashEditors/fields";

type OcrOperation = { operation: "invoice_ocr_confirm" | "ocr_product_save" };
type LocalCommand = Exclude<CashMutationCommand, OcrOperation>;
type Committed = Exclude<Extract<CashReceipt, { status: "committed" }>, OcrOperation>;

export function emptyDemoAccounting(): DemoBusinessAccounting {
  return { lastNumber: "0", categories: [], invoices: [], movements: [], receipts: {} };
}

function fail(key: string, code: DemoBusinessError["code"] = "conflict"): never {
  throw new DemoBusinessError(`business:${key}`, code);
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) return fail("cash_invalid_command", "invalid");
  return parsed.data;
}

function nextNumber(data: DemoBusinessAccounting): string {
  const number = (BigInt(data.lastNumber) + 1n).toString();
  data.lastNumber = parse(cashCatalogIdSchema, number);
  return number;
}

export function demoCashCategoryKey(name: string): string {
  return name.replace(/[\p{White_Space}\uFEFF]+/gu, "").toLocaleLowerCase("es").normalize("NFKC");
}

function scoped<T extends { id: string; business_id: string }>(rows: readonly T[], businessId: string, id: string): T {
  const row = rows.find(value => value.business_id === businessId && value.id === id);
  if (!row) return fail("resource_not_found", "invalid");
  return row;
}

function checkRevision(row: { version: number }, expected: number): void {
  if (row.version !== parse(cashVersionSchema, expected)) fail("cash_version_conflict");
}

function validateCategory(data: DemoBusinessAccounting, businessId: string, id: string, existing?: string): CashCategory {
  const category = scoped(data.categories, businessId, id);
  if (!category.is_active && existing !== id) fail("cash_category_inactive", "invalid");
  return category;
}

function checkName(data: DemoBusinessAccounting, businessId: string, name: string, previousId?: string): void {
  const key = demoCashCategoryKey(name);
  if (!key || new TextEncoder().encode(key).length > 1024) fail("cash_invalid_command", "invalid");
  if (data.categories.some(row => row.business_id === businessId && row.id !== previousId && demoCashCategoryKey(row.name) === key)) {
    fail("cash_category_name_exists");
  }
}

function saveCategory(data: DemoBusinessAccounting, businessId: string, command: Extract<LocalCommand, { operation: `category_${string}` }>): CashCategory {
  if (command.operation === "category_create") {
    const fields = parse(categoryFields, { ...command.fields, is_active: command.fields.is_active ?? true });
    checkName(data, businessId, fields.name);
    const row = { id: nextNumber(data), business_id: businessId, ...fields, version: 1 };
    data.categories.push(row);
    return row;
  }
  const row = scoped(data.categories, businessId, command.id);
  checkRevision(row, command.fields.expected_version);
  const patch = parse(categoryFields.partial(), command.fields);
  if (patch.name !== undefined) checkName(data, businessId, patch.name, row.id);
  if (Object.entries(patch).some(([key, value]) => row[key as keyof typeof patch] !== value)) {
    Object.assign(row, patch, { version: row.version + 1 });
  }
  return row;
}

export function projectDemoCashMovement(data: DemoBusinessAccounting, row: DemoCashMovement): CashMovement {
  const category = scoped(data.categories, row.business_id, row.category_id);
  const projection = {
    id: row.id, business_id: row.business_id, category_id: row.category_id,
    category: { id: category.id, name: category.name, is_active: category.is_active },
    amount: row.amount, occurred_on: row.occurred_on, version: row.version, is_active: row.is_active,
  };
  if (row.source === "manual") return { ...projection, source: "manual", type: row.type, description: row.description, invoice: null };
  const invoice = scoped(data.invoices, row.business_id, row.invoiceId);
  return { ...projection, source: "invoice", type: "expense", description: null, invoice: { id: invoice.id, code: invoice.code } };
}

function saveMovement(data: DemoBusinessAccounting, businessId: string, command: Extract<LocalCommand, { operation: `movement_${string}` }>): CashMovement {
  if (command.operation === "movement_create") {
    const fields = parse(movementFields, { ...command.fields, is_active: command.fields.is_active ?? true });
    validateCategory(data, businessId, fields.category_id);
    const row = {
      ...fields, id: crypto.randomUUID(), business_id: businessId, version: 1, source: "manual" as const,
      type: parse(z.enum(["income", "expense"]), command.fields.type),
    };
    data.movements.push(row);
    return projectDemoCashMovement(data, row);
  }
  const row = scoped(data.movements, businessId, command.id);
  checkRevision(row, command.fields.expected_version);
  const patch = parse(movementFields.partial(), command.fields);
  if (row.source === "invoice" && (row.withdrawn || Object.keys(patch).some(key => key !== "is_active"))) {
    fail("cash_invoice_review_required", "invalid");
  }
  if (patch.category_id !== undefined) validateCategory(data, businessId, patch.category_id, row.category_id);
  if (Object.entries(patch).some(([key, value]) => row[key as keyof typeof row] !== value)) {
    Object.assign(row, patch, { version: row.version + 1 });
  }
  return projectDemoCashMovement(data, row);
}

const invoiceFields = z.strictObject({
  expected_version: cashVersionSchema.optional(),
  provider_id: z.string().min(1).max(100).nullable().optional(),
  code: z.string().trim().max(255).nullable().optional(),
  total_amount: z.int().min(0).max(2_147_483_647).optional(),
  path_storage: z.literal("").optional(),
  data: z.strictObject({ issue_date: z.string().optional(), notes: z.string().optional() }).optional(),
  is_active: z.boolean().optional(),
  cash_category_id: cashCatalogIdSchema.nullable().optional(),
});

function syncInvoiceExpense(data: DemoBusinessAccounting, invoice: DemoInvoice, categoryId: string | null | undefined) {
  const prior = data.movements.find((row): row is Extract<DemoCashMovement, { source: "invoice" }> =>
    row.source === "invoice" && row.invoiceId === invoice.id);
  const currentCategory = prior && !prior.withdrawn ? prior.category_id : undefined;
  const category = categoryId === undefined ? currentCategory : categoryId;
  if (!category) {
    if (prior && !prior.withdrawn) Object.assign(prior, { withdrawn: true, is_active: false, version: prior.version + 1 });
    return null;
  }
  validateCategory(data, invoice.business_id, category, currentCategory);
  if (invoice.total_amount <= 0) return fail("cash_invoice_invalid_amount", "invalid");
  if (!isCashCivilDate(invoice.issueDate)) return fail("cash_invoice_invalid_date", "invalid");
  const amount = String(invoice.total_amount);
  if (prior) {
    if (prior.withdrawn || prior.category_id !== category || prior.amount !== amount || prior.occurred_on !== invoice.issueDate) {
      Object.assign(prior, {
        withdrawn: false, is_active: prior.withdrawn || prior.is_active, category_id: category,
        amount, occurred_on: invoice.issueDate, version: prior.version + 1,
      });
    }
    return prior.id;
  }
  const id = crypto.randomUUID();
  data.movements.push({
    id, business_id: invoice.business_id, invoiceId: invoice.id, category_id: category, amount,
    occurred_on: invoice.issueDate, type: "expense", source: "invoice", is_active: true, withdrawn: false, version: 1,
  });
  return id;
}

function saveInvoice(state: BusinessDemoState, data: DemoBusinessAccounting, businessId: string, command: Extract<LocalCommand, { operation: `invoice_${string}` }>, attachment?: DemoInvoiceAttachment) {
  const { expected_version, provider_id, code, total_amount, data: detail, is_active, cash_category_id } = parse(invoiceFields, command.fields);
  if (detail?.issue_date && !isCashCivilDate(detail.issue_date)) fail("cash_invoice_invalid_date", "invalid");
  if (provider_id) requireDemoSupplier(state, businessId, provider_id);
  const prior = command.operation === "invoice_update" ? scoped(data.invoices, businessId, command.id) : undefined;
  if (prior) checkRevision(prior, parse(cashVersionSchema, expected_version));
  const now = new Date().toISOString();
  const row: DemoInvoice = {
    id: prior?.id ?? nextNumber(data), business_id: businessId,
    provider_id: provider_id === undefined ? prior?.provider_id ?? null : provider_id,
    code: code === undefined ? prior?.code ?? null : code || null,
    total_amount: total_amount ?? prior?.total_amount ?? 0,
    issueDate: detail?.issue_date ?? prior?.issueDate ?? "", notes: detail?.notes ?? prior?.notes ?? "",
    is_active: is_active ?? prior?.is_active ?? true,
    version: prior ? prior.version + 1 : 1, created_at: prior?.created_at ?? now, updated_at: now,
    attachment: attachment ?? prior?.attachment,
  };
  const expense = syncInvoiceExpense(data, row, cash_category_id);
  if (prior) Object.assign(prior, row);
  else data.invoices.push(row);
  return { invoice_id: row.id, invoice_version: row.version, cash_movement_id: expense };
}

function matchesHeader(bytes: Uint8Array, type: string): boolean {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  switch (type) {
    case "application/pdf": return text(0, 5) === "%PDF-";
    case "image/png": return [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value);
    case "image/jpeg": return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case "image/webp": return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
    default: return false;
  }
}

async function sha256(bytes: BufferSource): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, value => value.toString(16).padStart(2, "0")).join("");
}

async function prepareAttachment(file: File) {
  const name = Array.from(file.name.replace(/[\p{Cc}/\\]/gu, "").trim()).slice(0, 255).join("");
  if (!name || !file.size || file.size > demoInvoiceFileLimit) return fail("demo_invoice_file_invalid", "invalid");
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength !== file.size) return fail("demo_invoice_file_invalid", "invalid");
  const header = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 12));
  if (!matchesHeader(header, file.type)) return fail("demo_invoice_file_invalid", "invalid");
  return { attachment: { name, bytes: new Blob([bytes], { type: file.type }) }, hash: await sha256(bytes) };
}

function ordered(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, entry]) => [key, ordered(entry)]));
}

export async function writeDemoCash(businessId: string, requestKey: string, input: CashMutationCommand): Promise<Committed> {
  if (input.operation === "invoice_ocr_confirm" || input.operation === "ocr_product_save")
    return fail("cash_invalid_command", "invalid");
  const sessionVersion = useAuthStore.getState().sessionVersion;
  if (!canUseDemoMarketData()) throw new DOMException("Visitor context ended", "AbortError");
  parse(cashUuidSchema, requestKey);
  const command: LocalCommand = input.operation === "invoice_create"
    ? { ...input, fields: structuredClone(input.fields) }
    : structuredClone(input);
  const prepared = command.operation === "invoice_create" && command.file ? await prepareAttachment(command.file) : undefined;
  const id = "id" in command ? command.id : null;
  const fingerprint = await sha256(new TextEncoder().encode(JSON.stringify([
    command.operation, id, ordered(command.fields), prepared?.attachment.name, prepared?.attachment.bytes.type, prepared?.hash,
  ])));
  if (useAuthStore.getState().sessionVersion !== sessionVersion || !canUseDemoMarketData()) {
    throw new DOMException("Visitor context ended", "AbortError");
  }
  return writeBusinessDemo(state => {
    requireDemoBusiness(state, businessId);
    const data = (state.accounting ??= emptyDemoAccounting());
    const key = `${businessId}:${requestKey}`;
    const prior = data.receipts[key];
    if (prior) {
      if (prior.fingerprint !== fingerprint || prior.receipt.status !== "committed") return fail("cash_request_key_conflict");
      return prior.receipt;
    }
    const base = { request_key: requestKey, status: "committed" as const };
    let receipt: Committed;
    switch (command.operation) {
      case "category_create":
      case "category_update": receipt = { ...base, operation: command.operation, result: { category: saveCategory(data, businessId, command) } }; break;
      case "movement_create":
      case "movement_update": receipt = { ...base, operation: command.operation, result: { movement: saveMovement(data, businessId, command) } }; break;
      case "invoice_create":
      case "invoice_update": receipt = { ...base, operation: command.operation, result: saveInvoice(state, data, businessId, command, prepared?.attachment) }; break;
    }
    data.receipts[key] = { businessId, fingerprint, receipt };
    return receipt;
  });
}

export async function readDemoCashReceipt(businessId: string, requestKey: string): Promise<CashReceipt> {
  const state = await readBusinessDemo();
  requireDemoBusiness(state, businessId);
  return state.accounting?.receipts[`${businessId}:${requestKey}`]?.receipt ?? { request_key: requestKey, status: "unconfirmed" };
}
