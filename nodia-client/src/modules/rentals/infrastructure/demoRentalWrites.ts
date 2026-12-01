import { z } from "zod";
import { writeDemoAggregate } from "../../../demo/demoStorage";
import type { RentalAck, RentalCommand, RentalPreviewInput } from "../types";
import { todayInZone } from "../utils/dates";
import { ackSchema, civilDateSchema, idSchema, timezoneSchema } from "./schemas";
import { denyRental } from "./demoRentalError";
import {
  makeDemoRentalId, parseDemoRentalState, readDemoRentals, requireDemoProperty, requireRentalRecord,
  type DemoProperty, type DemoRentalState, type DemoReservation,
} from "./demoRentalState";
import {
  blockConflicts, calculateLocalCancellation, cancellationLedgerKey, captureLocalPolicy, checkAgreement, clp,
  demoAvailability, localPaymentTotals, localPercent, localText, localTime, nullableLocalText, positiveClp,
  refreshRentalMoney, rentalInput, rentalInstant, reservationConflicts, syncTurnovers, turnoverFacts,
} from "./demoRentalRules";

const activeInput = { is_active: z.boolean() };
const notesInput = { notes: nullableLocalText(5000) };
const propertyInput = z.strictObject({
  name: localText(255), max_guests: z.number().int().min(1).max(1000),
  timezone: timezoneSchema, location: nullableLocalText(500), check_in_time: localTime.nullable(),
  check_out_time: localTime.nullable(), default_nightly_rate: positiveClp.nullable(),
  default_deposit_percent: localPercent.nullable(), minimum_turnover_minutes: z.number().int().min(0).max(10080),
  ...notesInput, ...activeInput,
}).partial().required({ name: true, max_guests: true });
const propertyUpdate = propertyInput.extend({ default_cancellation_policy_id: idSchema.nullable() }).partial();

const policies = z.strictObject({
  name: localText(255), is_active: z.boolean().optional(),
  rules: z.array(z.strictObject({
    min_days_before: z.number().int().min(0).max(3650), refund_percent: localPercent,
  })).min(1).max(100).refine(rules => rules.some(row => row.min_days_before === 0) &&
    new Set(rules.map(row => row.min_days_before)).size === rules.length),
});

const contactInput = {
  guest_name: localText(255), guest_contact: localText(255), ...notesInput, ...activeInput,
};
const reservationInput = z.strictObject({
  ...contactInput, guests_count: z.number().int().min(1).max(1000),
  channel: z.enum(["whatsapp", "airbnb", "facebook", "other"]),
  external_reference: nullableLocalText(255).optional(),
  check_in_on: civilDateSchema, check_out_on: civilDateSchema, check_in_time: localTime, check_out_time: localTime,
  nightly_rate: positiveClp, cleaning_fee: clp.optional(), discount_amount: clp.optional(), commission_amount: clp.optional(),
  deposit_amount: clp, deposit_due_at: rentalInstant.nullable().optional(), balance_due_at: rentalInstant.nullable().optional(),
  cancellation_policy_id: idSchema.nullable().optional(), notes: notesInput.notes.optional(), is_active: z.boolean().optional(),
});
const contactOnly = z.strictObject(contactInput).partial();
const reservationUpdate = reservationInput.partial();

const blockInput = z.strictObject({
  starts_at: rentalInstant, ends_at: rentalInstant, reason: localText(255),
  notes: notesInput.notes.optional(), is_active: z.boolean().optional(),
});
const expenseInput = z.strictObject({
  name: localText(255), amount: positiveClp, category: nullableLocalText(100).optional(),
  incurred_on: civilDateSchema, paid_on: civilDateSchema.nullable().optional(),
  reservation_id: idSchema.nullable().optional(), notes: notesInput.notes.optional(),
  status: z.enum(["pending", "paid"]),
});
const expenseUpdate = expenseInput.omit({ status: true, paid_on: true }).partial();
const paymentInput = z.strictObject({
  reservation_id: idSchema, amount: positiveClp, occurred_on: civilDateSchema,
  type: z.enum(["payment", "refund"]), method: nullableLocalText(100).optional(),
  reference: nullableLocalText(255).optional(), notes: notesInput.notes.optional(),
  platform_policy: z.strictObject({ reference: localText(255), description: localText(5000) }).optional(),
});
const turnoverUpdate = z.strictObject({
  linen_ready: z.boolean().nullable(), cleaning_status: z.enum(["pending", "in_progress", "completed"]),
  planned_ready_at: rentalInstant.nullable(), ready_at: rentalInstant.nullable(), ...notesInput,
}).partial();
const cancellationInput = z.strictObject({
  cancelled_at: rentalInstant, refund_amount: clp.optional(), resolution_note: localText(5000).optional(), expected_refund_amount: clp,
});
const confirmInput = z.strictObject({
  same_day_approvals: z.array(idSchema).max(2).optional(), platform_policy: paymentInput.shape.platform_policy,
});

const activeStatus = (row: { is_active: boolean }) => row.is_active ? "active" as const : "inactive" as const;
const timestamp = (now: string) => ({ created_at: now, updated_at: now });

function readLocalDraftPolicy(state: DemoRentalState, property: DemoProperty, id: string | null) {
  if (id && !requireRentalRecord(state.policies, property.id, id).is_active) denyRental("policy_required");
}

function validateLocalExpense(
  row: Pick<DemoRentalState["expenses"][number], "paid_on" | "incurred_on" | "status" | "reservation_id">,
  property: DemoProperty, state: DemoRentalState, now: string,
) {
  if (row.reservation_id) requireRentalRecord(state.reservations, property.id, row.reservation_id);
  const today = todayInZone(property.timezone, new Date(now));
  if (row.incurred_on > today || (row.status === "paid") !== (row.paid_on !== null) ||
    (row.paid_on !== null && (row.paid_on < row.incurred_on || row.paid_on > today))) denyRental("invalid_date");
}

type CancellationLedger = { key: string; hash: string };

export function applyDemoRentalCommand(
  state: DemoRentalState, propertyId: string | undefined, command: RentalCommand, now: string, cancellationLedger?: CancellationLedger,
): RentalAck {
  const operation = command.operation;
  const resource_type = ackSchema.shape.resource_type.parse(operation.split(".")[0]);
  const ack = (id: string, status: RentalAck["status"], updated_at = now): RentalAck => ({
    operation, resource_type, resource_id: id, property_id: propertyId ?? id, status, updated_at,
  });
  const allocate = () => makeDemoRentalId(state);
  if (operation === "property.create") {
    const input = rentalInput(propertyInput, command.data);
    const row: DemoProperty = {
      ...timestamp(now), id: allocate(), name: input.name, max_guests: input.max_guests,
      timezone: input.timezone ?? "America/Santiago", location: input.location ?? null,
      check_in_time: input.check_in_time ?? null, check_out_time: input.check_out_time ?? null,
      default_nightly_rate: input.default_nightly_rate ?? null, default_deposit_percent: input.default_deposit_percent ?? null,
      minimum_turnover_minutes: input.minimum_turnover_minutes ?? 0, notes: input.notes ?? null,
      default_cancellation_policy_id: null, is_active: input.is_active ?? true,
    };
    state.properties.push(row);
    return ack(row.id, activeStatus(row));
  }
  const property = requireDemoProperty(state, propertyId);
  const getReservation = (id?: string) => requireRentalRecord(state.reservations, property.id, id);
  const assertActive = () => {
    if (!property.is_active) denyRental("property_inactive");
  };

  switch (operation) {
    case "property.update": {
      const patch = rentalInput(propertyUpdate, command.data);
      if (patch.default_cancellation_policy_id) readLocalDraftPolicy(state, property, patch.default_cancellation_policy_id);
      if (patch.timezone !== undefined && patch.timezone !== property.timezone &&
        (state.reservations.some(row => row.property_id === property.id) || state.blocks.some(row => row.property_id === property.id))) {
        denyRental("agreement_immutable");
      }
      if (patch.max_guests !== undefined) {
        const limit = patch.max_guests;
        if (state.reservations.some(row => row.property_id === property.id && row.guests_count > limit &&
          row.check_out_at > now && (row.status === "confirmed" || row.status === "in_progress"))) denyRental("capacity_exceeded");
      }
      Object.assign(property, patch, { updated_at: now });
      syncTurnovers(state, property, now);
      return ack(property.id, activeStatus(property));
    }
    case "policy.create":
    case "policy.update": {
      const input = rentalInput(operation === "policy.create" ? policies : policies.partial(), command.data);
      const existing = operation === "policy.update" ? requireRentalRecord(state.policies, property.id, command.id) : undefined;
      if (!existing || input.is_active) assertActive();
      if (existing && input.is_active === false && existing.id === property.default_cancellation_policy_id) denyRental("default_policy_active");
      const row = existing ?? {
        ...timestamp(now), id: allocate(), property_id: property.id, name: input.name!, is_active: true, rules: [],
      };
      if (!existing) state.policies.push(row);
      const { rules, ...fields } = input;
      Object.assign(row, fields, { updated_at: now });
      if (rules) row.rules = rules.toSorted((a, b) => a.min_days_before - b.min_days_before)
        .map(rule => ({ ...timestamp(now), ...rule, id: allocate(), policy_id: row.id }));
      return ack(row.id, activeStatus(row));
    }
    case "reservation.create": {
      assertActive();
      const input = rentalInput(reservationInput, command.data);
      const contract = {
        ...input, cleaning_fee: input.cleaning_fee ?? "0", discount_amount: input.discount_amount ?? "0",
        commission_amount: input.commission_amount ?? "0", deposit_due_at: input.deposit_due_at ?? null,
        balance_due_at: input.balance_due_at ?? null, cancellation_policy_id: input.cancellation_policy_id ?? null,
        external_reference: input.external_reference ?? null, notes: input.notes ?? null, is_active: input.is_active ?? true,
      };
      readLocalDraftPolicy(state, property, contract.cancellation_policy_id);
      const agreement = checkAgreement(contract, property);
      const row: DemoReservation = {
        ...contract, ...agreement, ...timestamp(now), id: allocate(), property_id: property.id,
        status: "draft", policy_snapshot: null, cancellation_snapshot: null, cancelled_at: null,
        refund_amount: null, received_amount: "0", refunded_amount: "0", net_received_amount: "0",
        balance_due_amount: agreement.expected_amount, refund_due_amount: "0", retained_amount: null, turnover_id: null,
      };
      state.reservations.push(row);
      const turnoverId = allocate();
      row.turnover_id = turnoverId;
      state.turnovers.push({
        ...timestamp(now), id: turnoverId, property_id: property.id, incoming_reservation_id: row.id, previous_reservation_id: null,
        linen_ready: null, cleaning_status: "pending", planned_ready_at: null, ready_at: null, same_day_approved_at: null, notes: null,
      });
      syncTurnovers(state, property, now);
      return ack(row.id, row.status);
    }
    case "reservation.update": {
      const row = getReservation(command.id);
      const editable = row.status === "draft" && property.is_active && !state.payments.some(payment => payment.reservation_id === row.id);
      const restricted = contactOnly.safeParse(command.data);
      if (!editable && !restricted.success) denyRental("agreement_immutable");
      const patch = editable ? rentalInput(reservationUpdate, command.data) : restricted.data!;
      if (!property.is_active && patch.is_active === true && !row.is_active) denyRental("property_inactive");
      const next = { ...row, ...patch };
      if (editable) {
        readLocalDraftPolicy(state, property, next.cancellation_policy_id);
        const agreement = checkAgreement(next, property);
        if (agreement.check_in_at !== row.check_in_at || agreement.check_out_at !== row.check_out_at) {
          const turnover = requireRentalRecord(state.turnovers, property.id, row.turnover_id ?? undefined);
          Object.assign(turnover, { ready_at: null, planned_ready_at: null, cleaning_status: "pending", same_day_approved_at: null, updated_at: now });
        }
        Object.assign(next, agreement);
      }
      Object.assign(row, next, { updated_at: now });
      syncTurnovers(state, property, now);
      refreshRentalMoney(state, row);
      return ack(row.id, row.status);
    }
    case "reservation.confirm": {
      const row = getReservation(command.id);
      if (row.status !== "draft") denyRental("invalid_transition");
      assertActive();
      if (!row.is_active) denyRental("property_inactive");
      const input = rentalInput(confirmInput, command.data);
      checkAgreement(row, property);
      const availability = demoAvailability(state, property, { ...row, exclude_reservation_id: row.id }, now);
      if (availability.conflicts.length) denyRental("availability_conflict");
      if (row.channel !== "airbnb" && (row.deposit_amount === "0" || BigInt(row.received_amount) < BigInt(row.deposit_amount))) denyRental("deposit_required");
      row.policy_snapshot = captureLocalPolicy(state, property, row, now, input.platform_policy);
      row.status = "confirmed";
      row.updated_at = now;
      syncTurnovers(state, property, now, input.same_day_approvals);
      return ack(row.id, row.status);
    }
    case "reservation.cancel": {
      const row = getReservation(command.id);
      const input = rentalInput(cancellationInput, command.data);
      if (!cancellationLedger || cancellationLedger.key !== cancellationLedgerKey(state, row)) denyRental("cancellation_changed");
      const preview = calculateLocalCancellation(state, property, row, input, now, cancellationLedger.hash);
      if (preview.refund_amount !== input.expected_refund_amount) denyRental("cancellation_changed");
      row.status = "cancelled";
      row.cancelled_at = input.cancelled_at;
      row.refund_amount = preview.refund_amount;
      row.cancellation_snapshot = preview.cancellation_snapshot;
      row.updated_at = now;
      syncTurnovers(state, property, now);
      refreshRentalMoney(state, row);
      return ack(row.id, row.status);
    }
    case "reservation.start":
    case "reservation.complete": {
      const row = getReservation(command.id);
      if (operation === "reservation.start") {
        if (row.status !== "confirmed" || now < row.check_in_at || now >= row.check_out_at) denyRental("invalid_transition");
        const prep = requireRentalRecord(state.turnovers, property.id, row.turnover_id ?? undefined);
        if (!prep.linen_ready || prep.cleaning_status !== "completed" || !prep.ready_at || prep.ready_at > now ||
          prep.previous_reservation_id !== turnoverFacts(state, property, prep).current_previous_reservation_id) denyRental("turnover_required");
        row.status = "in_progress";
      } else {
        if (row.status !== "in_progress" || now < row.check_out_at) denyRental("invalid_transition");
        row.status = "completed";
      }
      row.updated_at = now;
      return ack(row.id, row.status);
    }
    case "block.create":
    case "block.update": {
      const existing = operation === "block.update" ? requireRentalRecord(state.blocks, property.id, command.id) : undefined;
      const row = {
        ...timestamp(now), id: existing?.id ?? allocate(), property_id: property.id, notes: null, is_active: true,
        ...(existing ?? {}), ...rentalInput(blockInput, { ...(existing && {
          starts_at: existing.starts_at, ends_at: existing.ends_at, reason: existing.reason, is_active: existing.is_active, notes: existing.notes,
        }), ...command.data }), updated_at: now,
      };
      if (row.ends_at <= row.starts_at) denyRental("invalid_interval");
      if (row.is_active) {
        const changed = !existing?.is_active || existing.starts_at !== row.starts_at || existing.ends_at !== row.ends_at;
        if (changed) assertActive();
        if (blockConflicts(state, property.id, row.starts_at, row.ends_at, row.id).length ||
          reservationConflicts(state, property.id, row.starts_at, row.ends_at).length) denyRental("availability_conflict");
      }
      if (existing) Object.assign(existing, row);
      else state.blocks.push(row);
      return ack(row.id, activeStatus(row));
    }
    case "turnover.update":
    case "turnover.approve_same_day": {
      const row = requireRentalRecord(state.turnovers, property.id, command.id);
      if (operation === "turnover.approve_same_day") {
        const facts = turnoverFacts(state, property, row);
        if (!facts.same_day_required || !facts.plan_valid) denyRental("invalid_approval");
        row.same_day_approved_at = now;
        row.previous_reservation_id = facts.current_previous_reservation_id;
      } else {
        const patch = rentalInput(turnoverUpdate, command.data);
        const next = { ...row, ...patch };
        const facts = turnoverFacts(state, property, next);
        const earliest = facts.previous ? Date.parse(facts.previous.check_out_at) + property.minimum_turnover_minutes * 60_000 : undefined;
        if (next.planned_ready_at && (next.planned_ready_at > facts.incoming.check_in_at ||
          (earliest !== undefined && Date.parse(next.planned_ready_at) < earliest))) denyRental("invalid_turnover_plan");
        if (next.ready_at && (!next.linen_ready || next.cleaning_status !== "completed" || next.ready_at > now ||
          (facts.previous && next.ready_at < facts.previous.check_out_at))) denyRental("invalid_turnover_ready");
        if (row.linen_ready !== next.linen_ready || row.planned_ready_at !== next.planned_ready_at) next.same_day_approved_at = null;
        Object.assign(row, next);
      }
      row.updated_at = now;
      return ack(row.id, row.cleaning_status);
    }
    case "payment.create": {
      const input = rentalInput(paymentInput, command.data);
      const row = getReservation(input.reservation_id);
      if (input.occurred_on > todayInZone(property.timezone, new Date(now))) denyRental("invalid_date");
      const totals = localPaymentTotals(state, row);
      const amount = BigInt(input.amount);
      if (input.type === "payment") {
        if (row.status === "cancelled") denyRental("invalid_transition");
        if (totals.received + amount > BigInt(row.expected_amount)) denyRental("overpayment");
        if (input.platform_policy && (row.channel !== "airbnb" || row.status !== "draft" || row.policy_snapshot)) denyRental("invalid_input");
        row.policy_snapshot ??= captureLocalPolicy(state, property, row, now, input.platform_policy);
      } else {
        if (row.status !== "cancelled" || row.refund_amount === null || !row.cancelled_at || input.platform_policy) denyRental("invalid_transition");
        if (totals.refunded + amount > BigInt(row.refund_amount)) denyRental("refund_exceeds_approved");
        if (input.occurred_on < todayInZone(property.timezone, new Date(row.cancelled_at))) denyRental("invalid_date");
      }
      const payment = {
        ...timestamp(now), id: allocate(), property_id: property.id, reservation_id: row.id, type: input.type, amount: input.amount,
        occurred_on: input.occurred_on, method: input.method ?? null, reference: input.reference ?? null, notes: input.notes ?? null,
        status: "confirmed" as const,
      };
      state.payments.push(payment);
      row.updated_at = now;
      refreshRentalMoney(state, row);
      return ack(payment.id, payment.status);
    }
    case "payment.void": {
      rentalInput(localText(5000), command.data.reason);
      const payment = requireRentalRecord(state.payments, property.id, command.id);
      const row = getReservation(payment.reservation_id);
      if (payment.status !== "confirmed" || (payment.type === "payment") === (row.status === "cancelled")) denyRental("invalid_transition");
      if (payment.type === "payment" && row.status !== "draft" && row.channel !== "airbnb" &&
        BigInt(row.received_amount) - BigInt(payment.amount) < BigInt(row.deposit_amount)) denyRental("deposit_required");
      payment.status = "voided";
      payment.updated_at = now;
      row.updated_at = now;
      refreshRentalMoney(state, row);
      return ack(payment.id, payment.status);
    }
    case "expense.create": {
      const input = rentalInput(expenseInput, command.data);
      const row = {
        ...timestamp(now), id: allocate(), property_id: property.id, ...input,
        category: input.category ?? null, notes: input.notes ?? null, paid_on: input.paid_on ?? null,
        reservation_id: input.reservation_id ?? null,
      };
      validateLocalExpense(row, property, state, now);
      state.expenses.push(row);
      return ack(row.id, row.status);
    }
    case "expense.update":
    case "expense.pay":
    case "expense.void": {
      const row = requireRentalRecord(state.expenses, property.id, command.id);
      if (row.status === "voided") denyRental("invalid_transition");
      if (operation === "expense.update") {
        const patch = rentalInput(expenseUpdate, command.data);
        if (row.status === "paid" && (patch.amount !== undefined || patch.incurred_on !== undefined)) denyRental("agreement_immutable");
        Object.assign(row, patch);
      } else if (operation === "expense.pay") {
        if (row.status !== "pending") denyRental("invalid_transition");
        row.status = "paid";
        row.paid_on = rentalInput(civilDateSchema, command.data.paid_on);
      } else {
        rentalInput(localText(5000), command.data.reason);
        row.status = "voided";
        row.paid_on = null;
      }
      validateLocalExpense(row, property, state, now);
      row.updated_at = now;
      return ack(row.id, row.status);
    }
    case "collaborator.create":
    case "collaborator.update":
      return denyRental("demo.collaborator_locked");
  }
}

const digest = async (value: string) => {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
};

export async function previewDemoCancellation(propertyId: string, id: string, input: RentalPreviewInput) {
  const state = await readDemoRentals();
  const property = requireDemoProperty(state, propertyId);
  const row = requireRentalRecord(state.reservations, property.id, id);
  const hash = await digest(cancellationLedgerKey(state, row));
  return calculateLocalCancellation(state, property, row, input, new Date().toISOString(), hash);
}

export async function writeDemoRental(propertyId: string | undefined, command: RentalCommand, requestKey: string) {
  rentalInput(z.uuidv4(), requestKey);
  const fingerprint = await digest(JSON.stringify([propertyId, command]));
  let ledger: CancellationLedger | undefined;
  if (command.operation === "reservation.cancel") {
    const state = await readDemoRentals();
    const row = requireRentalRecord(state.reservations, requireDemoProperty(state, propertyId).id, command.id);
    const key = cancellationLedgerKey(state, row);
    ledger = { key, hash: await digest(key) };
  }
  return writeDemoAggregate("rentals", current => {
    const data = parseDemoRentalState(current);
    const existing = data.receipts[requestKey];
    if (existing) {
      if (existing.fingerprint !== fingerprint) denyRental("idempotency_conflict");
      return { data, result: existing.ack };
    }
    const receipt = applyDemoRentalCommand(data, propertyId, command, new Date().toISOString(), ledger);
    data.receipts[requestKey] = { fingerprint, ack: receipt };
    return { data, result: receipt };
  });
}
