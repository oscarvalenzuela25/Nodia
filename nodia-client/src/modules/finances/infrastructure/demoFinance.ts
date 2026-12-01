import { readDemoRecord, writeDemoAggregate } from "../../../demo/demoStorage";
import type {
  FinanceActive, FinanceMovement, FinanceMutationInput, FinanceOverviewData,
  FinancePage, FinanceQuery, FinanceRecordMap, FinanceResource, FinanceScope, FinanceSummaryPage,
} from "../types";
import {
  confirmedFinanceMovement, deleteLedgerRecord, DemoFinanceError,
  projectLedger, readLedger, saveLedgerRecord,
} from "./demoFinanceLedger";

const store = "personalFinance";
const key = "current";
const byName = new Intl.Collator("es-CL", { sensitivity: "base" });

async function readRecords(signal?: AbortSignal) {
  return projectLedger(readLedger(await readDemoRecord(store, key, signal)));
}

type LedgerRecords = Awaited<ReturnType<typeof readRecords>>;

function matchesActivity(row: { is_active: boolean }, active: FinanceActive = "active") {
  return active === "all" || row.is_active === (active === "active");
}

function contains(value: string, search?: string) {
  return search === undefined || value.toLocaleLowerCase("es-CL").includes(search.toLocaleLowerCase("es-CL"));
}

function catalogRows<R extends {
  id: string; name: string; key: string; is_active: boolean; type?: string;
}>(rows: R[], query: FinanceQuery) {
  const { name_cont, key_cont, type_eq } = query.q ?? {};
  return rows.filter(row => matchesActivity(row, query.active) &&
    contains(row.name, name_cont) && contains(row.key, key_cont) &&
    (type_eq === undefined || type_eq === row.type))
    .sort((a, b) => byName.compare(a.name, b.name) || compareId(a.id, b.id));
}

const compareId = (a: string, b: string) => a.length - b.length || a.localeCompare(b);

function movementRows(records: LedgerRecords, query: FinanceQuery) {
  const { name_cont, type_eq, status_eq, created_at_gteq, created_at_lt } = query.q ?? {};
  const categories = new Set(query.category_ids ?? []);
  const groupIds = new Set(query.category_group_ids ?? []);
  const groupCategories = new Set(records["category-groups"].flatMap(group =>
    groupIds.has(group.id) ? (group.categories ?? []).map(category => category.id) : []));
  const from = created_at_gteq === undefined ? -Infinity : Date.parse(created_at_gteq);
  const until = created_at_lt === undefined ? Infinity : Date.parse(created_at_lt);
  return records.movements.filter(row => {
    const created = Date.parse(row.created_at);
    return matchesActivity(row, query.active) && contains(row.name, name_cont) &&
      (type_eq === undefined || row.type === type_eq) && (status_eq === undefined || row.status === status_eq) &&
      created >= from && created < until &&
      (!categories.size || categories.has(row.category_id)) && (!groupIds.size || groupCategories.has(row.category_id)) &&
      (query.obligation_id === undefined || row.obligation_id === query.obligation_id);
  }).sort((a, b) => b.created_at.localeCompare(a.created_at) || compareId(b.id, a.id));
}

function page<T>(rows: T[], query: FinanceQuery): FinancePage<T> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const offset = (page - 1) * limit;
  return {
    data: rows.slice(offset, offset + limit),
    meta: { page, limit, total_items: rows.length, total_pages: Math.ceil(rows.length / limit) },
  };
}

function find<R extends FinanceResource>(records: LedgerRecords, resource: R, id: string): FinanceRecordMap[R] {
  const rows: FinanceRecordMap[R][] = records[resource];
  const result = rows.find(row => row.id === id);
  if (!result) throw new DemoFinanceError("finance:not_found");
  return result;
}

function totals() {
  return { income: 0n, expense: 0n, movement_count: 0, pending_count: 0, cancelled_count: 0 };
}

type FinanceTotals = ReturnType<typeof totals>;

function accumulate(sum: FinanceTotals, row: FinanceMovement) {
  sum.movement_count++;
  if (row.status === "pending") sum.pending_count++;
  if (row.status === "cancelled") sum.cancelled_count++;
  if (confirmedFinanceMovement(row)) sum[row.type] += BigInt(row.amount);
}

function amountProjection(sum: FinanceTotals) {
  return {
    income_amount: sum.income.toString(), expense_amount: sum.expense.toString(),
    net_amount: (sum.income - sum.expense).toString(), movement_count: sum.movement_count,
  };
}

function buildScope(query: FinanceQuery): FinanceScope {
  const q = { ...query.q };
  delete q.s;
  const active = query.active ?? "active";
  return {
    active,
    movement_filters: {
      q, category_ids: query.category_ids ?? [], category_group_ids: query.category_group_ids ?? [],
      obligation_id: query.obligation_id ?? null,
    },
    obligation_balances: {
      active,
      repayments: "all_confirmed_history", includes_inactive_repayments: true, ignores_movement_filters: true,
    },
  };
}

export async function getFinanceList<R extends FinanceResource>(
  resource: R, query: FinanceQuery, signal?: AbortSignal,
): Promise<FinancePage<FinanceRecordMap[R]>> {
  const records = await readRecords(signal);
  const rows: { [K in FinanceResource]: FinanceRecordMap[K][] } = {
    get categories() { return catalogRows(records.categories, query); },
    get "category-groups"() { return catalogRows(records["category-groups"], query); },
    get movements() { return movementRows(records, query); },
    get obligations() { return catalogRows(records.obligations, query); },
  };
  return page<FinanceRecordMap[R]>(rows[resource], query);
}

export async function getFinanceRecord<R extends FinanceResource>(
  resource: R, id: string, signal?: AbortSignal,
): Promise<FinanceRecordMap[R]> {
  return find(await readRecords(signal), resource, id);
}

export async function getFinanceOverview(query: FinanceQuery, signal?: AbortSignal): Promise<FinanceOverviewData> {
  const records = await readRecords(signal);
  const sum = totals();
  for (const row of movementRows(records, query)) accumulate(sum, row);
  const loans = { count: 0, remaining: 0n };
  const debts = { count: 0, remaining: 0n };
  for (const row of records.obligations) {
    if (!matchesActivity(row, query.active)) continue;
    const bucket = row.type === "loan" ? loans : debts;
    bucket.count++;
    if (row.remaining_amount !== null) bucket.remaining += BigInt(row.remaining_amount);
  }
  return {
    scope: buildScope(query),
    totals: { ...amountProjection(sum), pending_count: sum.pending_count, cancelled_count: sum.cancelled_count },
    counts: {
      categories: records.categories.filter(row => matchesActivity(row, query.active)).length,
      category_groups: records["category-groups"].filter(row => matchesActivity(row, query.active)).length,
      loans: loans.count, debts: debts.count,
    },
    obligations: { loan_remaining_amount: loans.remaining.toString(), debt_remaining_amount: debts.remaining.toString() },
  };
}

export async function getFinanceSummary(
  kind: "categories" | "category-groups", query: FinanceQuery, signal?: AbortSignal,
): Promise<FinanceSummaryPage> {
  const records = await readRecords(signal);
  const movementQuery = { ...query.q };
  delete movementQuery.name_cont;
  delete movementQuery.key_cont;
  const categoryTotals = new Map<string, FinanceTotals>();
  for (const row of movementRows(records, { ...query, q: movementQuery })) {
    const sum = categoryTotals.get(row.category_id) ?? totals();
    accumulate(sum, row);
    categoryTotals.set(row.category_id, sum);
  }
  const getSummary = (
    { id, name, key, is_active, updated_at }: Pick<FinanceRecordMap["categories"], "id" | "name" | "key" | "is_active" | "updated_at">,
    sum: FinanceTotals,
  ) => ({ id, name, key, is_active, updated_at, ...amountProjection(sum) });
  const rows = kind === "categories"
    ? catalogRows(records.categories, query).map(row => getSummary(row, categoryTotals.get(row.id) ?? totals()))
    : catalogRows(records["category-groups"], query).map(row => {
      const sum = totals();
      for (const category of row.categories ?? []) {
        const bucket = categoryTotals.get(category.id);
        if (!bucket) continue;
        sum.income += bucket.income;
        sum.expense += bucket.expense;
        sum.movement_count += bucket.movement_count;
      }
      return getSummary(row, sum);
    });
  return { ...page(rows, query), scope: buildScope(query), ...(kind === "category-groups" && { overlapping_groups: true }) };
}

export function saveFinanceRecord<R extends FinanceResource>(
  resource: R, command: FinanceMutationInput<R>,
): Promise<FinanceRecordMap[R]> {
  return writeDemoAggregate(store, current => {
    const data = readLedger(current);
    const id = saveLedgerRecord[resource](data, command);
    return { data, result: find(projectLedger(data), resource, id) };
  });
}

export function deleteFinanceRecord(resource: FinanceResource, id: string, expectedRevision?: string): Promise<void> {
  return writeDemoAggregate(store, current => {
    const data = readLedger(current);
    deleteLedgerRecord(data, resource, id, expectedRevision);
    return { data, result: undefined };
  });
}
