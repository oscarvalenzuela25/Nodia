import { Temporal } from "temporal-polyfill";
import { DemoBusinessError, readBusinessDemo, requireDemoBusiness, type BusinessDemoState } from "./demoBusinessState";
import { demoCashCategoryKey, emptyDemoAccounting, projectDemoCashMovement } from "./demoBusinessAccounting";
import type { DemoBusinessAccounting, DemoCashMovement, DemoInvoice } from "./demoBusinessAccountingSchema";
import type { CashCategoryFilters, CashCategoryList, CashMonthlySummary, CashMovementFilters, CashMovementList, CashSummary } from "./cashTypes";
import { CASH_TIME_ZONE, cashToday, trimCashText } from "./cashValues";
import type { InvoiceEditSource } from "./services";
import type { GetInvoicesParams, GetInvoicesResponse, InvoiceEntity } from "./types";

const byValue = <T extends string | bigint>(left: T, right: T) => left === right ? 0 : left < right ? -1 : 1;
const contains = (value: string | null | undefined, search: string) => (value ?? "").toLocaleLowerCase("es").includes(search);
const searchKey = (value?: string) => trimCashText(value ?? "").toLocaleLowerCase("es");

async function scopedBusiness(businessId: string, signal?: AbortSignal) {
  const state = await readBusinessDemo(signal);
  requireDemoBusiness(state, businessId);
  return state;
}

function pageOf<T>(items: T[], page: number, limit: number) {
  const from = (page - 1) * limit;
  return { data: items.slice(from, from + limit), meta: { page, limit, total_items: items.length, total_pages: Math.ceil(items.length / limit) } };
}

function find<T extends { id: string; business_id: string }>(rows: readonly T[], businessId: string, id: string): T {
  const record = rows.find(row => row.business_id === businessId && row.id === id);
  if (!record) throw new DemoBusinessError("business:resource_not_found", "invalid");
  return record;
}

export async function getDemoCashCategories(businessId: string, filters: CashCategoryFilters, signal?: AbortSignal): Promise<CashCategoryList> {
  const state = await scopedBusiness(businessId, signal);
  const search = searchKey(filters.search);
  const rows = (state.accounting?.categories ?? []).filter(row => row.business_id === businessId &&
    (filters.active === undefined || row.is_active === filters.active) && contains(row.name, search));
  rows.sort((a, b) => byValue(demoCashCategoryKey(a.name), demoCashCategoryKey(b.name)) || byValue(BigInt(a.id), BigInt(b.id)));
  return pageOf(rows, filters.page, filters.limit);
}

export async function getDemoCashCategory(businessId: string, id: string, signal?: AbortSignal) {
  const state = await scopedBusiness(businessId, signal);
  return find(state.accounting?.categories ?? [], businessId, id);
}

function inBusiness(row: DemoCashMovement, businessId: string) {
  return row.business_id === businessId && (row.source === "manual" || !row.withdrawn);
}

function total(movements: readonly DemoCashMovement[]): CashSummary {
  const parts = { income: { count: 0, amount: 0n }, expense: { count: 0, amount: 0n } };
  for (const row of movements) {
    parts[row.type].count += 1;
    parts[row.type].amount += BigInt(row.amount);
  }
  return {
    currency: "CLP", income: { count: parts.income.count, total_amount: parts.income.amount.toString() },
    expense: { count: parts.expense.count, total_amount: parts.expense.amount.toString() },
  };
}

export function projectDemoCashMonthlySummary(state: BusinessDemoState, businessId: string, today = cashToday()): CashMonthlySummary {
  const first = Temporal.PlainDate.from(today).with({ day: 1 });
  const from = first.toString();
  const to = first.with({ day: first.daysInMonth }).toString();
  const rows = (state.accounting?.movements ?? []).filter(row => inBusiness(row, businessId) && row.is_active &&
    row.occurred_on >= from && row.occurred_on <= to);
  return { period: { from, to, time_zone: CASH_TIME_ZONE }, summary: total(rows) };
}

export async function getDemoCashMonthlySummary(businessId: string, signal?: AbortSignal): Promise<CashMonthlySummary> {
  const state = await scopedBusiness(businessId, signal);
  return projectDemoCashMonthlySummary(state, businessId);
}

export async function getDemoCashMovements(businessId: string, filters: CashMovementFilters, signal?: AbortSignal): Promise<CashMovementList> {
  const state = await scopedBusiness(businessId, signal);
  const data = state.accounting ?? emptyDemoAccounting();
  const search = searchKey(filters.search);
  const rows = data.movements.filter(row => inBusiness(row, businessId) &&
    (filters.active === undefined || row.is_active === filters.active) &&
    (!filters.categoryId || row.category_id === filters.categoryId) &&
    (!filters.from || row.occurred_on >= filters.from) && (!filters.to || row.occurred_on <= filters.to));
  const selected = rows.map(row => ({ row, item: projectDemoCashMovement(data, row) })).filter(({ item }) =>
    !search || contains(item.description, search) || contains(item.category.name, search) ||
    contains(item.invoice?.code, search) || contains(item.invoice?.id, search));
  const sort = filters.sort ?? "occurred_on desc";
  const sign = sort.endsWith(" asc") ? 1 : -1;
  selected.sort(({ item: a }, { item: b }) => sign * (sort.startsWith("amount")
    ? byValue(BigInt(a.amount), BigInt(b.amount)) : byValue(a.occurred_on, b.occurred_on)) || byValue(a.id, b.id));
  return { ...pageOf(selected.map(({ item }) => item), filters.page, filters.limit), summary: total(selected.map(({ row }) => row)) };
}

export async function getDemoCashMovement(businessId: string, id: string, signal?: AbortSignal) {
  const state = await scopedBusiness(businessId, signal);
  const data = state.accounting ?? emptyDemoAccounting();
  const row = find(data.movements, businessId, id);
  if (!inBusiness(row, businessId)) throw new DemoBusinessError("business:resource_not_found", "invalid");
  return projectDemoCashMovement(data, row);
}

function projectInvoice(state: BusinessDemoState, data: DemoBusinessAccounting, record: DemoInvoice): InvoiceEntity & InvoiceEditSource {
  const { id, business_id, provider_id, code, total_amount, version, is_active, created_at, updated_at, issueDate, notes, attachment } = record;
  const provider = state.suppliers?.find(row => row.id === provider_id && row.business_id === business_id) ?? null;
  const movement = data.movements.find(row => row.source === "invoice" && row.invoiceId === id && !row.withdrawn);
  const projected = movement && projectDemoCashMovement(data, movement);
  return {
    id, business_id, provider_id, code, total_amount, version, is_active, created_at, updated_at, provider,
    path_storage: attachment?.name ?? "", data: { issue_date: issueDate, notes },
    cash_expense: projected ? { movement_id: projected.id, category: projected.category } : null,
  };
}

export async function getDemoInvoices(businessId: string, { q = {}, page = 1, limit = 25 }: GetInvoicesParams, signal?: AbortSignal): Promise<GetInvoicesResponse> {
  const state = await scopedBusiness(businessId, signal);
  const data = state.accounting ?? emptyDemoAccounting();
  const search = searchKey(q.code_cont);
  const rows = data.invoices.filter(row => row.business_id === businessId && contains(row.code, search) &&
    (!q.code_eq || row.code === q.code_eq) && (!q.code_in?.length || (row.code !== null && q.code_in.includes(row.code))) &&
    (!q.provider_id_eq || row.provider_id === q.provider_id_eq) &&
    (!q.provider_id_in?.length || (row.provider_id !== null && q.provider_id_in.includes(row.provider_id))) &&
    (!q.issue_date_gteq || row.issueDate >= q.issue_date_gteq) &&
    (!q.issue_date_lteq || Boolean(row.issueDate && row.issueDate <= q.issue_date_lteq)) &&
    (q.is_active_eq === undefined || row.is_active === q.is_active_eq));
  rows.sort((a, b) => (q.s === "code asc" ? (a.code ?? "").localeCompare(b.code ?? "", "es")
    : byValue(b.created_at, a.created_at)) || byValue(BigInt(b.id), BigInt(a.id)));
  const result = pageOf(rows, page, limit);
  return { ...result, data: result.data.map(record => projectInvoice(state, data, record)) };
}

export async function getDemoInvoiceEditSource(businessId: string, id: string, signal?: AbortSignal): Promise<InvoiceEditSource> {
  const state = await scopedBusiness(businessId, signal);
  const data = state.accounting ?? emptyDemoAccounting();
  return projectInvoice(state, data, find(data.invoices, businessId, id));
}

export async function getDemoInvoiceAttachment(businessId: string, id: string, signal?: AbortSignal) {
  const state = await scopedBusiness(businessId, signal);
  return find(state.accounting?.invoices ?? [], businessId, id).attachment;
}
