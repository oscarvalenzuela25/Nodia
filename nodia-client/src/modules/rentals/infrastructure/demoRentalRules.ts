import { z } from "zod";
import type { RentalAvailability, RentalCancellationPreview, RentalPayloadMap, RentalPreviewInput, RentalQuery } from "../types";
import { countNights, isLocalTime, localDateTimeToInstant, todayInZone } from "../utils/dates";
import { estimateRentalTotal, isRentalMoney, percentBasisPoints } from "../utils/money";
import { denyRental } from "./demoRentalError";
import { requireRentalRecord, type DemoProperty, type DemoRentalState, type DemoReservation, type DemoTurnover } from "./demoRentalState";

export const localTime = z.string().refine(isLocalTime);
export const rentalInstant = z.iso.datetime({ offset: true }).transform(value => new Date(value).toISOString());
export const clp = z.string().refine(value => isRentalMoney(value));
export const positiveClp = z.string().refine(value => isRentalMoney(value, true));
export const localText = (max: number) => z.string().trim().min(1).max(max);
export const nullableLocalText = (max: number) => z.string().trim().max(max).transform(value => value || null).nullable();
export const localPercent = z.string().regex(/^(0|[1-9]\d?|100)(\.\d{1,2})?$/).refine(value => Number(value) <= 100)
  .transform(value => Number(value).toFixed(2));

export function rentalInput<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  return result.success ? result.data : denyRental("invalid_input");
}

export function rentalDateRule<T>(run: () => T): T {
  try { return run(); }
  catch (cause) {
    if (cause instanceof Error && cause.message.startsWith("rental:")) return denyRental(cause.message.slice(7));
    throw cause;
  }
}

type StayFields = Pick<DemoReservation, "check_in_on" | "check_out_on" | "check_in_time" | "check_out_time">;
export function rentalStay(input: StayFields, timezone: string) {
  return rentalDateRule(() => {
    const nights = countNights(input.check_in_on, input.check_out_on);
    const check_in_at = localDateTimeToInstant(`${input.check_in_on}T${input.check_in_time}`, timezone);
    const check_out_at = localDateTimeToInstant(`${input.check_out_on}T${input.check_out_time}`, timezone);
    if (check_out_at <= check_in_at) denyRental("invalid_interval");
    return { nights, check_in_at, check_out_at, check_in_on: input.check_in_on, check_out_on: input.check_out_on };
  });
}

export function checkAgreement(row: Pick<DemoReservation, keyof RentalPayloadMap["reservation.create"]>, property: DemoProperty) {
  const stay = rentalStay(row, property.timezone);
  if (row.guests_count > property.max_guests) denyRental("capacity_exceeded");
  const total_amount = rentalDateRule(() => estimateRentalTotal(row.nightly_rate, stay.nights, row.cleaning_fee, row.discount_amount));
  const expected = BigInt(total_amount) - BigInt(row.commission_amount);
  if (expected <= 0n || BigInt(row.deposit_amount) > expected) denyRental("invalid_amount");
  if (row.channel === "airbnb" && (row.deposit_amount !== "0" || row.cancellation_policy_id !== null)) denyRental("invalid_platform_agreement");
  if ((row.deposit_due_at !== null && row.deposit_due_at > stay.check_in_at) ||
    (row.balance_due_at !== null && row.balance_due_at > stay.check_out_at) ||
    (row.deposit_due_at !== null && row.balance_due_at !== null && row.deposit_due_at > row.balance_due_at)) denyRental("invalid_due_date");
  return { ...stay, total_amount, expected_amount: expected.toString() };
}

export const occupies = (row: DemoReservation) => row.status === "confirmed" || row.status === "in_progress" || row.status === "completed";
export const intersects = (a: string, b: string, from: string, to: string) => a < to && from < b;
type TimedStay = ReturnType<typeof rentalStay> & { id?: string };

function occupyingStays(state: DemoRentalState, propertyId: string, excluded?: string) {
  return state.reservations.filter(row => row.property_id === propertyId && row.id !== excluded && occupies(row));
}

function priorStay(rows: readonly DemoReservation[], incoming: TimedStay) {
  return rows.filter(row => row.id !== incoming.id && row.check_out_at <= incoming.check_in_at)
    .sort((a, b) => b.check_out_at.localeCompare(a.check_out_at) || b.id.localeCompare(a.id))[0];
}

const turnaroundOnSameDay = (incoming: TimedStay, previous?: TimedStay) => previous?.check_out_on === incoming.check_in_on;
export function isTurnoverPlanValid(
  plan: DemoTurnover | undefined, incoming: TimedStay, previous: TimedStay | undefined, property: DemoProperty,
) {
  if (!plan?.linen_ready || !plan.planned_ready_at || plan.planned_ready_at > incoming.check_in_at) return false;
  return !previous || Date.parse(plan.planned_ready_at) >= Date.parse(previous.check_out_at) + property.minimum_turnover_minutes * 60_000;
}

export function blockConflicts(state: DemoRentalState, propertyId: string, start: string, end: string, ignored?: string) {
  return state.blocks.filter(row => row.property_id === propertyId && row.id !== ignored && row.is_active &&
    intersects(row.starts_at, row.ends_at, start, end));
}

export function reservationConflicts(state: DemoRentalState, propertyId: string, start: string, end: string, ignored?: string) {
  return occupyingStays(state, propertyId, ignored).filter(row => intersects(row.check_in_at, row.check_out_at, start, end));
}

export function demoAvailability(state: DemoRentalState, property: DemoProperty, input: RentalQuery, now: string): RentalAvailability {
  const { check_in_on, check_out_on, check_in_time, check_out_time, exclude_reservation_id } = input;
  if (!check_in_on || !check_out_on || !check_in_time || !check_out_time) denyRental("invalid_input");
  if (exclude_reservation_id) requireRentalRecord(state.reservations, property.id, exclude_reservation_id);
  const stay = rentalStay({ check_in_on, check_out_on, check_in_time, check_out_time }, property.timezone);
  const occupying = occupyingStays(state, property.id, exclude_reservation_id);
  const previous = priorStay(occupying, stay);
  const next = occupying.filter(row => row.check_in_at >= stay.check_out_at)
    .sort((a, b) => a.check_in_at.localeCompare(b.check_in_at) || a.id.localeCompare(b.id))[0];
  function requirement(incoming: TimedStay, outgoing?: TimedStay) {
    if (!turnaroundOnSameDay(incoming, outgoing)) return [];
    const turnover = state.turnovers.find(row => row.incoming_reservation_id === incoming.id);
    const plan_valid = isTurnoverPlanValid(turnover, incoming, outgoing, property);
    return [{
      incoming_reservation_id: incoming.id ?? null, turnover_id: turnover?.id ?? null,
      plan_valid, needs_approval: !plan_valid || !turnover?.same_day_approved_at ||
        turnover.previous_reservation_id !== (outgoing?.id ?? null),
    }];
  }
  const proposed = { ...stay, id: exclude_reservation_id };
  const nextPrevious = next && priorStay(occupying, next);
  const takesOverPrevious = !nextPrevious || nextPrevious.check_out_at < stay.check_out_at;
  const turnover_requirements = [...requirement(proposed, previous), ...(next && takesOverPrevious ? requirement(next, proposed) : [])];
  const conflicts: RentalAvailability["conflicts"] = [
    ...reservationConflicts(state, property.id, stay.check_in_at, stay.check_out_at, exclude_reservation_id).map(row => ({
      resource_type: "reservation" as const, id: row.id, starts_at: row.check_in_at, ends_at: row.check_out_at,
    })),
    ...blockConflicts(state, property.id, stay.check_in_at, stay.check_out_at).map(row => ({
      resource_type: "block" as const, id: row.id, starts_at: row.starts_at, ends_at: row.ends_at,
    })),
  ];
  if (conflicts.length > 100) denyRental("invalid_interval");
  return {
    available: conflicts.length === 0 && turnover_requirements.every(row => !row.needs_approval),
    checked_at: now, check_in_at: stay.check_in_at, check_out_at: stay.check_out_at, conflicts, turnover_requirements,
  };
}

export function turnoverFacts(state: DemoRentalState, property: DemoProperty, row: DemoTurnover) {
  const incoming = requireRentalRecord(state.reservations, property.id, row.incoming_reservation_id);
  const previous = priorStay(occupyingStays(state, property.id), incoming);
  const same_day_required = turnaroundOnSameDay(incoming, previous);
  const plan_valid = isTurnoverPlanValid(row, incoming, previous, property);
  const current_previous_reservation_id = previous?.id ?? null;
  const needs_approval = same_day_required &&
    (!row.same_day_approved_at || !plan_valid || current_previous_reservation_id !== row.previous_reservation_id);
  return { incoming, previous, same_day_required, plan_valid, current_previous_reservation_id, needs_approval };
}

export function syncTurnovers(state: DemoRentalState, property: DemoProperty, now: string, approved: readonly string[] = []) {
  const accepted = new Set(approved);
  if (accepted.size !== approved.length) denyRental("invalid_approval");
  for (const row of state.turnovers) {
    if (row.property_id !== property.id) continue;
    const facts = turnoverFacts(state, property, row);
    const changed = row.previous_reservation_id !== facts.current_previous_reservation_id;
    if (changed) {
      row.previous_reservation_id = facts.current_previous_reservation_id;
      row.same_day_approved_at = null;
      row.ready_at = null;
      row.cleaning_status = "pending";
      row.updated_at = now;
    }
    if (accepted.delete(row.id)) {
      if (!occupies(facts.incoming) || !facts.same_day_required || !facts.plan_valid || !facts.needs_approval) denyRental("invalid_approval");
      row.same_day_approved_at = now;
      row.updated_at = now;
    }
    if (facts.incoming.status === "confirmed" && facts.incoming.check_out_at > now &&
      facts.same_day_required && (!facts.plan_valid || !row.same_day_approved_at)) denyRental("turnover_required");
  }
  if (accepted.size > 0) denyRental("invalid_approval");
}

export function localPaymentTotals(state: DemoRentalState, reservation: DemoReservation) {
  const ledger = state.payments.filter(row => row.reservation_id === reservation.id && row.status === "confirmed");
  let received = 0n;
  let refunded = 0n;
  for (const entry of ledger) {
    if (entry.type === "payment") received += BigInt(entry.amount);
    else refunded += BigInt(entry.amount);
  }
  return { ledger, received, refunded };
}

export function refreshRentalMoney(state: DemoRentalState, row: DemoReservation) {
  const { received, refunded } = localPaymentTotals(state, row);
  const refund = row.refund_amount === null ? null : BigInt(row.refund_amount);
  row.received_amount = received.toString();
  row.refunded_amount = refunded.toString();
  row.net_received_amount = (received - refunded).toString();
  row.balance_due_amount = row.status === "cancelled" ? "0" : (BigInt(row.expected_amount) - received).toString();
  row.refund_due_amount = refund !== null ? (refund - refunded).toString() : "0";
  row.retained_amount = refund !== null ? (received - refund).toString() : null;
}

const platformSchema = z.strictObject({ reference: localText(255), description: localText(5000) });

export function captureLocalPolicy(
  state: DemoRentalState, property: DemoProperty, row: DemoReservation, now: string,
  input?: { reference: string; description: string },
) {
  if (row.channel === "airbnb") {
    const platform = platformSchema.safeParse(input);
    if (!row.external_reference || !platform.success) denyRental("invalid_platform_agreement");
    const current = row.policy_snapshot;
    if (current?.kind === "platform") {
      if (current.platform_reference !== platform.data.reference || current.platform_description !== platform.data.description)
        denyRental("agreement_immutable");
      return current;
    }
    return {
      schema_version: 1, kind: "platform", channel: "airbnb", captured_at: now, timezone: property.timezone,
      platform_reference: platform.data.reference, platform_description: platform.data.description, resolution: "manual_external",
    } as const;
  }
  if (input) denyRental("invalid_platform_agreement");
  if (row.policy_snapshot) return row.policy_snapshot;
  const policy = state.policies.find(rule => rule.id === row.cancellation_policy_id && rule.property_id === property.id && rule.is_active);
  if (!policy || row.deposit_amount === "0") denyRental("policy_required");
  return {
    schema_version: 1, kind: "direct", policy_id: policy.id, policy_name: policy.name,
    captured_at: now, timezone: property.timezone, days_basis: "local_calendar_days", refund_basis: "confirmed_received_amount",
    rounding: "floor_clp", rules: policy.rules.map(({ min_days_before, refund_percent }) => ({ min_days_before, refund_percent })),
  } as const;
}

export const cancellationLedgerKey = (state: DemoRentalState, row: DemoReservation) =>
  JSON.stringify(localPaymentTotals(state, row).ledger
    .map(({ id, type, amount, occurred_on }) => ({ id, type, amount, occurred_on }))
    .sort((a, b) => a.id.localeCompare(b.id)));

export function calculateLocalCancellation(
  state: DemoRentalState, property: DemoProperty, row: DemoReservation, input: RentalPreviewInput, now: string, ledgerHash: string,
): RentalCancellationPreview {
  if (row.status !== "draft" && row.status !== "confirmed") denyRental("invalid_transition");
  const cancelled_at = rentalInput(rentalInstant, input.cancelled_at);
  if (cancelled_at > now || cancelled_at >= row.check_in_at) denyRental("invalid_cancellation_time");
  const cancellation_local_on = todayInZone(property.timezone, new Date(cancelled_at));
  const days_before = Math.max(0, (Date.parse(row.check_in_on) - Date.parse(cancellation_local_on)) / 86400000);
  const { ledger, received } = localPaymentTotals(state, row);
  const base = {
    schema_version: 1, cancelled_at, computed_at: now, timezone: property.timezone,
    check_in_on: row.check_in_on, cancellation_local_on, days_before, received_amount: received.toString(),
  } as const;
  const platform = row.channel === "airbnb";
  if (!platform && (input.refund_amount !== undefined || input.resolution_note !== undefined)) denyRental("invalid_input");
  const platformRefund = platform && isRentalMoney(input.refund_amount) ? BigInt(input.refund_amount) : undefined;
  const resolution = platform ? localText(5000).safeParse(input.resolution_note) : undefined;
  if (platform && (platformRefund === undefined || platformRefund > received || !resolution?.success)) denyRental("invalid_refund");

  let snapshot: RentalCancellationPreview["cancellation_snapshot"];
  if (row.status === "draft" && received === 0n) {
    snapshot = { ...base, kind: "unpaid_draft", reason: "no_received_payment", refund_amount: "0", retained_amount: "0" };
  } else if (platformRefund !== undefined && resolution?.success) {
    if (row.policy_snapshot?.kind !== "platform" || row.policy_snapshot.timezone !== property.timezone) denyRental("policy_required");
    snapshot = {
      ...base, kind: "platform", resolution: "manual_external", resolution_note: resolution.data,
      refund_amount: platformRefund.toString(), retained_amount: (received - platformRefund).toString(),
      payment_count: ledger.length, payment_ledger_sha256: ledgerHash,
    };
  } else {
    if (row.policy_snapshot?.kind !== "direct" || row.policy_snapshot.timezone !== property.timezone) denyRental("policy_required");
    const rule = row.policy_snapshot.rules.filter(rule => rule.min_days_before <= days_before)
      .sort((a, b) => b.min_days_before - a.min_days_before)[0];
    if (!rule) denyRental("policy_required");
    const refund = (received * percentBasisPoints(rule.refund_percent)) / 10000n;
    snapshot = {
      ...base, kind: "direct", days_basis: "local_calendar_days", refund_basis: "confirmed_received_amount",
      rounding: "floor_clp", selected_rule: rule, refund_amount: refund.toString(), retained_amount: (received - refund).toString(),
      payment_count: ledger.length, payment_ledger_sha256: ledgerHash,
    };
  }
  return {
    reservation_id: row.id, as_of: now, check_in_at: row.check_in_at, refund_amount: snapshot.refund_amount,
    cancellation_snapshot: snapshot, balance_due_after_cancellation: "0", refund_due_after_cancellation: snapshot.refund_amount ?? "0",
  };
}
