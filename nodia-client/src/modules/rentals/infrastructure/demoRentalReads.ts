import { Temporal } from "temporal-polyfill";
import type {
  RentalAvailability, RentalCalendar, RentalDetailMap, RentalListResource, RentalOverview, RentalPage,
  RentalQuery, RentalRecordMap,
} from "../types";
import { addCivilDays, countNights, todayInZone } from "../utils/dates";
import { denyRental } from "./demoRentalError";
import { readDemoRentals, requireDemoProperty, requireRentalRecord, viewDemoProperty, type DemoProperty, type DemoRentalState } from "./demoRentalState";
import { demoAvailability, intersects, occupies, rentalDateRule, turnoverFacts } from "./demoRentalRules";
import { validateRentalListQuery } from "./queries";

function propertyRows<T extends { property_id: string }>(rows: readonly T[], id?: string) {
  return rows.filter(row => row.property_id === id);
}

function allRows(state: DemoRentalState, propertyId?: string): { [R in RentalListResource]: RentalRecordMap[R][] } {
  return {
    properties: state.properties.map(viewDemoProperty),
    reservations: propertyRows(state.reservations, propertyId),
    blocks: propertyRows(state.blocks, propertyId),
    turnovers: propertyRows(state.turnovers, propertyId),
    payments: propertyRows(state.payments, propertyId),
    expenses: propertyRows(state.expenses, propertyId),
    "cancellation-policies": propertyRows(state.policies, propertyId),
    collaborators: [], "collaborator-candidates": [], "audit-events": [],
  };
}

function inPeriod(value: string, query: RentalQuery) {
  return !query.from_on || !query.to_on || (value >= query.from_on && value < query.to_on);
}

const defaultSort: Partial<Record<RentalListResource, string>> = {
  properties: "name asc", "cancellation-policies": "name asc",
  reservations: "check_in_on desc", payments: "occurred_on desc", expenses: "incurred_on desc",
  blocks: "starts_at desc", turnovers: "check_in_on asc",
};

type SortFieldRow = Partial<Record<string, unknown>>;
function matchesFilters(row: SortFieldRow, query: RentalQuery) {
  if (typeof row.is_active === "boolean" && query.active !== "all" && row.is_active !== (query.active !== "inactive")) return false;
  for (const key of ["reservation_id", "type", "status", "category", "incoming_reservation_id", "cleaning_status"] as const) {
    if (query[key] !== undefined && row[key] !== query[key]) return false;
  }
  if (query.status_in && !query.status_in.some(value => row.status === value)) return false;
  if (query.channel_in && !query.channel_in.some(value => row.channel === value)) return false;
  if (query.linen_ready !== undefined && (row.linen_ready === null ? "unknown" : String(row.linen_ready)) !== query.linen_ready) return false;
  return Object.entries(query.q ?? {}).every(([key, value]) => {
    if (key === "s") return true;
    const field = row[key.slice(0, -5)];
    return typeof field === "string" && field.toLowerCase().includes(value.trim().toLowerCase());
  });
}

function sortField(row: SortFieldRow, key: string, entries: Map<unknown, string>) {
  return key === "check_in_on" && "incoming_reservation_id" in row ? entries.get(row.incoming_reservation_id) : row[key];
}

export function listDemoRentals<R extends RentalListResource>(state: DemoRentalState, resource: R, propertyId: string | undefined, query: RentalQuery): RentalPage<RentalRecordMap[R]> {
  if (resource !== "properties") requireDemoProperty(state, propertyId);
  const rows = allRows(state, propertyId)[resource];
  const entries = new Map<unknown, string>(state.reservations.map(row => [row.id, row.check_in_on]));
  const [key, dir] = (query.q?.s?.toLowerCase() ?? defaultSort[resource] ?? "id asc").split(" ");
  const order = dir === "desc" ? -1 : 1;
  const from = query.from_on;
  const to = query.to_on;
  const filtered = rows.filter(row => {
    if (!matchesFilters(row, query)) return false;
    if ("check_in_on" in row && "check_out_on" in row && from && to &&
      !(row.check_in_on < to && row.check_out_on >= from)) return false;
    if ("occurred_on" in row && !inPeriod(row.occurred_on, query)) return false;
    if ("incurred_on" in row && !inPeriod(row.incurred_on, query)) return false;
    if ("incoming_reservation_id" in row) {
      const start = entries.get(row.incoming_reservation_id);
      if (!start || !inPeriod(start, query)) return false;
    }
    if ("starts_at" in row && "ends_at" in row && query.starts_at && query.ends_at &&
      !intersects(new Date(row.starts_at).toISOString(), new Date(row.ends_at).toISOString(),
        new Date(query.starts_at).toISOString(), new Date(query.ends_at).toISOString())) return false;
    return true;
  }).sort((a, b) => {
    const first = sortField(a, key, entries), second = sortField(b, key, entries);
    if (first == null && second != null) return 1;
    if (second == null && first != null) return -1;
    const identity = BigInt(a.id) < BigInt(b.id) ? -1 : Number(a.id !== b.id);
    return order * ((typeof first === "string" && typeof second === "string" ? first.localeCompare(second) : 0) || identity);
  });
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const start = (page - 1) * limit;
  return { data: filtered.slice(start, start + limit), meta: {
    page, limit, total_items: filtered.length, total_pages: Math.ceil(filtered.length / limit),
  } };
}

export async function getDemoRentalList<R extends RentalListResource>(resource: R, propertyId: string | undefined, query: RentalQuery, signal?: AbortSignal) {
  validateRentalListQuery(resource, query);
  return listDemoRentals(await readDemoRentals(signal), resource, propertyId, query);
}

export async function getDemoRentalRecord<R extends RentalListResource>(resource: R, propertyId: string | undefined, id: string, signal?: AbortSignal): Promise<RentalDetailMap[R]> {
  const state = await readDemoRentals(signal);
  if (resource === "properties") return viewDemoProperty(requireDemoProperty(state, id)) as RentalDetailMap[R];
  const property = requireDemoProperty(state, propertyId);
  if (resource === "turnovers") {
    const row = requireRentalRecord(state.turnovers, property.id, id);
    const { same_day_required, plan_valid, needs_approval, current_previous_reservation_id } = turnoverFacts(state, property, row);
    return { ...row, same_day_required, plan_valid, needs_approval, current_previous_reservation_id } as RentalDetailMap[R];
  }
  const record = allRows(state, property.id)[resource].find(row => row.id === id);
  return (record ?? denyRental("not_found")) as RentalDetailMap[R];
}

function validatedPeriod(query: RentalQuery, max: number) {
  const { from_on, to_on } = query;
  if (!from_on || !to_on || rentalDateRule(() => countNights(from_on, to_on)) > max) denyRental("invalid_period");
  return { from_on, to_on };
}

function calendarBounds(day: string, timezone: string) {
  return Temporal.PlainDate.from(day).toZonedDateTime(timezone).toInstant().toString({ smallestUnit: "millisecond" });
}

function publicPreparation(row: DemoRentalState["turnovers"][number]) {
  const { id, property_id, incoming_reservation_id, previous_reservation_id, linen_ready, cleaning_status,
    planned_ready_at, ready_at, same_day_approved_at } = row;
  return { id, property_id, incoming_reservation_id, previous_reservation_id, linen_ready, cleaning_status,
    planned_ready_at, ready_at, same_day_approved_at };
}

export function readDemoCalendar(state: DemoRentalState, property: DemoProperty, query: RentalQuery): RentalCalendar {
  const period = validatedPeriod(query, 93);
  const from = calendarBounds(period.from_on, property.timezone);
  const to = calendarBounds(period.to_on, property.timezone);
  const reservations = propertyRows(state.reservations, property.id)
    .filter(row => (query.include_non_occupying || occupies(row)) && intersects(row.check_in_at, row.check_out_at, from, to))
    .map(({ id, property_id, guest_name, check_in_on, check_out_on, check_in_time, check_out_time, check_in_at, check_out_at, channel, status, is_active }) => ({
      id, property_id, guest_name, check_in_on, check_out_on, check_in_time, check_out_time, check_in_at, check_out_at, channel, status, is_active,
    }));
  const shown = new Set(reservations.map(row => row.id));
  const blocks = propertyRows(state.blocks, property.id)
    .filter(row => row.is_active && intersects(row.starts_at, row.ends_at, from, to))
    .map(({ id, property_id, starts_at, ends_at, reason, is_active }) => ({ id, property_id, starts_at, ends_at, reason, is_active }));
  const turnovers = propertyRows(state.turnovers, property.id).filter(row => shown.has(row.incoming_reservation_id)).map(publicPreparation);
  if ([reservations, blocks, turnovers].some(rows => rows.length > 1000)) denyRental("invalid_period");
  return { scope: { property_id: property.id, timezone: property.timezone, ...period, includes_archived_occupancy: true }, reservations, blocks, turnovers };
}

const sum = (values: readonly string[]) => values.reduce((total, value) => total + BigInt(value), 0n);

export function readDemoOverview(state: DemoRentalState, property: DemoProperty, query: RentalQuery, now: string): RentalOverview {
  const period = validatedPeriod(query, 366);
  const reservations = propertyRows(state.reservations, property.id);
  const confirmed = reservations.filter(row => row.status === "confirmed");
  const ongoing = reservations.filter(row => row.status === "in_progress");
  const draftsWithMoney = reservations.filter(row => row.status === "draft" && row.received_amount !== "0");
  const cancelled = reservations.filter(row => row.status === "cancelled");
  const payments = propertyRows(state.payments, property.id).filter(row => row.status === "confirmed" && inPeriod(row.occurred_on, query));
  const expenses = propertyRows(state.expenses, property.id);
  const pendingExpenses = expenses.filter(row => row.status === "pending");
  const received = sum(payments.filter(row => row.type === "payment").map(row => row.amount));
  const refunded = sum(payments.filter(row => row.type === "refund").map(row => row.amount));
  const outgoing = sum(expenses.filter(row => row.status === "paid" && row.paid_on && inPeriod(row.paid_on, query)).map(row => row.amount));
  const pendingFor = new Set(confirmed.map(row => row.id));
  const pendingTurnovers = propertyRows(state.turnovers, property.id)
    .filter(row => pendingFor.has(row.incoming_reservation_id) && !row.ready_at);
  const today = todayInZone(property.timezone, new Date(now));
  const nearby = calendarBounds(addCivilDays(today, 30), property.timezone);
  const upcoming = (rows: DemoRentalState["reservations"], key: "check_in_at" | "check_out_at") => rows
    .filter(row => row[key] >= now && row[key] < nearby).toSorted((a, b) => a[key].localeCompare(b[key]))
    .slice(0, 10).map(({ id, guest_name, status, check_in_on, check_out_on, check_in_at, check_out_at }) => ({
      id, guest_name, status, check_in_on, check_out_on, check_in_at, check_out_at,
    }));
  return {
    scope: { property_id: property.id, timezone: property.timezone, ...period, cash_dates: "occurred_on_and_paid_on",
      includes_archived_history: true, pending_scope: "all_current_property_records" },
    as_of: now,
    cash: { received_amount: received.toString(), refunded_amount: refunded.toString(), paid_expenses_amount: outgoing.toString(),
      net_amount: (received - refunded - outgoing).toString() },
    pending: {
      reservation_balance_amount: sum(reservations.filter(occupies).map(row => row.balance_due_amount)).toString(),
      refund_amount: sum(cancelled.map(row => row.refund_due_amount)).toString(),
      expense_amount: sum(pendingExpenses.map(row => row.amount)).toString(),
      draft_received_amount: sum(draftsWithMoney.map(row => row.received_amount)).toString(),
    },
    counts: { confirmed_reservations: confirmed.length, in_progress_reservations: ongoing.length,
      pending_turnovers: pendingTurnovers.length, draft_count: draftsWithMoney.length },
    upcoming_check_ins: upcoming(confirmed, "check_in_at"),
    upcoming_check_outs: upcoming([...confirmed, ...ongoing], "check_out_at"),
    pending_turnovers: pendingTurnovers.slice(0, 10).map(row => ({
      id: row.id, incoming_reservation_id: row.incoming_reservation_id, previous_reservation_id: row.previous_reservation_id,
      linen_ready: row.linen_ready, cleaning_status: row.cleaning_status, planned_ready_at: row.planned_ready_at,
      ready_at: row.ready_at, same_day_approved_at: row.same_day_approved_at,
    })),
  };
}

const reads = {
  calendar: readDemoCalendar, availability: demoAvailability, overview: readDemoOverview,
};
type RentalReadResult = { calendar: RentalCalendar; availability: RentalAvailability; overview: RentalOverview };
export async function getDemoRentalRead<K extends keyof RentalReadResult>(kind: K, propertyId: string, query: RentalQuery, signal?: AbortSignal): Promise<RentalReadResult[K]> {
  const state = await readDemoRentals(signal);
  return reads[kind](state, requireDemoProperty(state, propertyId), query, new Date().toISOString()) as RentalReadResult[K];
}
