import { describe, expect, it } from "vitest";
import type { RentalPayloadMap } from "../../../../modules/rentals/types";
import { listDemoRentals, readDemoCalendar, readDemoOverview } from "../../../../modules/rentals/infrastructure/demoRentalReads";
import { calculateLocalCancellation, demoAvailability, rentalStay } from "../../../../modules/rentals/infrastructure/demoRentalRules";
import { parseDemoRentalState, requireDemoProperty } from "../../../../modules/rentals/infrastructure/demoRentalState";
import { applyDemoRentalCommand } from "../../../../modules/rentals/infrastructure/demoRentalWrites";

const now = "2026-11-30T12:00:00.000Z";
const external = { platform_policy: { reference: "Terms", description: "Manual agreement" } };
const stay: RentalPayloadMap["reservation.create"] = {
  guest_name: "Demo guest", guest_contact: "guest@example.test", guests_count: 2,
  channel: "airbnb", external_reference: "DEMO-01", check_in_on: "2026-12-20", check_out_on: "2026-12-22",
  check_in_time: "15:00", check_out_time: "11:00", nightly_rate: "89000", cleaning_fee: "5000",
  discount_amount: "0", commission_amount: "3000", deposit_amount: "0",
};

function demo() {
  const state = parseDemoRentalState(undefined);
  const booking = applyDemoRentalCommand(state, undefined, { operation: "property.create", data: {
    name: "Demo cottage", max_guests: 4, timezone: "America/Santiago", minimum_turnover_minutes: 120,
  } }, now);
  const property = requireDemoProperty(state, booking.resource_id);
  const write = (data: Parameters<typeof applyDemoRentalCommand>[2]) => applyDemoRentalCommand(state, property.id, data, now);
  const draft = (patch: Partial<typeof stay> = {}) => write({
    operation: "reservation.create", data: { ...stay, ...patch },
  }).resource_id;
  const confirm = (id: string, approvals?: string[]) => write({
    operation: "reservation.confirm", id, data: { ...external, same_day_approvals: approvals },
  });
  return { state, property, write, draft, confirm };
}

describe("demo rental operations", () => {
  it("allows quotes to overlap and enforces exclusive occupancy at confirmation even when an accepted booking is archived", () => {
    const { state, property, write, draft, confirm } = demo();
    const first = draft();
    const competing = draft({ guest_name: "Overlapping guest" });
    expect(demoAvailability(state, property, { ...stay, exclude_reservation_id: competing }, now).available).toBe(true);
    confirm(first);
    write({ operation: "reservation.update", id: first, data: { is_active: false } });
    expect(() => confirm(competing)).toThrow("rental:availability_conflict");
    expect(state.reservations.find(row => row.id === competing)?.status).toBe("draft");
    const query = { from_on: "2026-12-01", to_on: "2027-01-01" };
    expect(readDemoCalendar(state, property, query).reservations.map(row => row.id)).toEqual([first]);
    expect(listDemoRentals(state, "reservations", property.id, { ...query, active: "inactive" }).data.map(row => row.id)).toEqual([first]);
    expect(listDemoRentals(state, "reservations", property.id, { ...query, active: "all" }).meta.total_items).toBe(2);
    expect(parseDemoRentalState(state).properties[0]).not.toHaveProperty("owner_id");
  });

  it("requires a same-day preparation independently of half-open occupancy", () => {
    const { state, property, write, draft, confirm } = demo();
    const first = draft();
    confirm(first);
    const nextStay = { ...stay, check_in_on: "2026-12-22", check_out_on: "2026-12-24" };
    const next = draft(nextStay);
    const row = state.turnovers.find(item => item.incoming_reservation_id === next)!;
    const options = { ...nextStay, exclude_reservation_id: next };
    expect(demoAvailability(state, property, options, now)).toMatchObject({
      available: false, conflicts: [], turnover_requirements: [{ turnover_id: row.id, plan_valid: false, needs_approval: true }],
    });
    expect(() => write({
      operation: "turnover.update", id: row.id,
      data: { linen_ready: true, planned_ready_at: "2026-12-22T15:00:00.000Z" },
    })).toThrow("rental:invalid_turnover_plan");
    write({
      operation: "turnover.update", id: row.id,
      data: { linen_ready: true, planned_ready_at: "2026-12-22T16:30:00.000Z" },
    });
    confirm(next, [row.id]);
    expect(state.turnovers.find(item => item.id === row.id)?.same_day_approved_at).toBe(now);
    expect(state.turnovers.find(item => item.id === row.id)?.ready_at).toBeNull();
  });

  it("can maintain a block at the precise departure while rejecting intersecting blocks or bookings", () => {
    const { state, property, write, draft, confirm } = demo();
    confirm(draft());
    const block = write({
      operation: "block.create", data: {
        starts_at: "2026-12-22T11:00:00-03:00", ends_at: "2026-12-23T11:00:00-03:00", reason: "Maintenance",
      },
    });
    expect(state.blocks[0].starts_at).toBe("2026-12-22T14:00:00.000Z");
    expect(() => write({
      operation: "block.create", data: {
        starts_at: "2026-12-22T10:00:00-03:00", ends_at: "2026-12-22T14:00:00-03:00", reason: "Overlapping block",
      },
    })).toThrow("rental:availability_conflict");
    write({ operation: "block.update", id: block.resource_id, data: { is_active: false } });
    expect(readDemoCalendar(state, property, { from_on: "2026-12-01", to_on: "2027-01-01" }).blocks).toEqual([]);
  });

  it("keeps amounts exact, captures the original direct policy and reports cash by dates for the selected property", () => {
    const { state, property, write, draft } = demo();
    const policy = write({
      operation: "policy.create", data: { name: "Direct", rules: [{ min_days_before: 0, refund_percent: "50" }] },
    });
    const id = draft({
      channel: "whatsapp", cancellation_policy_id: policy.resource_id, deposit_amount: "50001", external_reference: null,
    });
    expect(() => write({ operation: "reservation.confirm", id, data: {} })).toThrow("rental:deposit_required");
    write({ operation: "payment.create", data: { type: "payment", amount: "50001", occurred_on: "2026-11-29", reservation_id: id } });
    write({ operation: "reservation.confirm", id, data: {} });
    write({ operation: "policy.update", id: policy.resource_id, data: { rules: [{ min_days_before: 0, refund_percent: "0" }] } });
    write({
      operation: "expense.create", data: {
        status: "paid", name: "Cleaning", amount: "12000", incurred_on: "2026-11-27", paid_on: "2026-11-30",
      },
    });
    const row = state.reservations[0];
    expect(row.balance_due_amount).toBe("129999");
    expect(calculateLocalCancellation(state, property, row, { cancelled_at: now }, now, "1".repeat(64)))
      .toMatchObject({ refund_amount: "25000", cancellation_snapshot: { kind: "direct", selected_rule: { refund_percent: "50.00" } } });
    const report = readDemoOverview(state, property, { from_on: "2026-11-29", to_on: "2026-11-30" }, now);
    expect(report.cash).toMatchObject({ received_amount: "50001", refunded_amount: "0", paid_expenses_amount: "0", net_amount: "50001" });
    expect(report.pending.reservation_balance_amount).toBe("129999");
    expect(readDemoOverview(state, property, { from_on: "2026-11-29", to_on: "2026-12-01" }, now).cash.net_amount).toBe("38001");
  });

  it("rejects ambiguous wall-clock stays and stale or malformed saved records", () => {
    expect(() => rentalStay({
      check_in_on: "2026-11-01", check_out_on: "2026-11-02", check_in_time: "01:30", check_out_time: "11:00",
    }, "America/New_York")).toThrow("rental:invalid_local_time");
    expect(() => parseDemoRentalState({ version: 2, properties: [] })).toThrow("invalid");
    const { property, write } = demo();
    expect(() => write({ operation: "collaborator.create", data: { user_id: "1" } })).toThrow("rental:demo.collaborator_locked");
    expect(() => requireDemoProperty(parseDemoRentalState(undefined), property.id)).toThrow("rental:not_found");
  });
});
