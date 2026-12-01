import { z } from "zod";
import { DemoStorageError, readDemoRecord } from "../../../demo/demoStorage";
import {
  ackSchema, blockSchema, expenseSchema, idSchema, paymentSchema,
  policySchema, propertySchema, reservationSchema, turnoverSchema,
} from "./schemas";
import { denyRental } from "./demoRentalError";

const authorFields = { created_by: true, updated_by: true } as const;
const localProperty = propertySchema.omit({ ...authorFields, owner_id: true, membership: true });
const localPolicy = policySchema.omit(authorFields).extend({
  rules: z.array(policySchema.shape.rules.element.omit(authorFields)),
});

const stateSchema = z.strictObject({
  version: z.literal(1),
  properties: z.array(localProperty),
  policies: z.array(localPolicy),
  reservations: z.array(reservationSchema.omit(authorFields)),
  payments: z.array(paymentSchema.omit(authorFields)),
  expenses: z.array(expenseSchema.omit(authorFields)),
  blocks: z.array(blockSchema.omit(authorFields)),
  turnovers: z.array(turnoverSchema.omit(authorFields)),
  receipts: z.record(z.uuidv4(), z.strictObject({
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/), ack: ackSchema,
  })),
});

export type DemoRentalState = z.infer<typeof stateSchema>;
export type DemoProperty = DemoRentalState["properties"][number];
export type DemoReservation = DemoRentalState["reservations"][number];
export type DemoTurnover = DemoRentalState["turnovers"][number];

export function parseDemoRentalState(value: unknown): DemoRentalState {
  if (value === undefined) return {
    version: 1, properties: [], policies: [], reservations: [], payments: [],
    expenses: [], blocks: [], turnovers: [], receipts: {},
  };
  const result = stateSchema.safeParse(value);
  if (!result.success) throw new DemoStorageError("invalid", result.error);
  const state = result.data;
  const records = [...state.properties, ...state.policies, ...state.reservations, ...state.payments, ...state.expenses, ...state.blocks, ...state.turnovers];
  const ids = new Set(records.map(row => row.id));
  const properties = new Set(state.properties.map(row => row.id));
  const reservationMap = new Map(state.reservations.map(row => [row.id, row.property_id] as const));
  const propertyForReservation = (row: { property_id: string }, id: string) => reservationMap.get(id) === row.property_id;
  if (records.length !== ids.size || records.some(row => "property_id" in row && !properties.has(row.property_id)) ||
    state.payments.some(row => !propertyForReservation(row, row.reservation_id)) ||
    state.expenses.some(row => row.reservation_id !== null && !propertyForReservation(row, row.reservation_id)) ||
    state.turnovers.some(row => !propertyForReservation(row, row.incoming_reservation_id) ||
      (row.previous_reservation_id !== null && !propertyForReservation(row, row.previous_reservation_id)))) {
    throw new DemoStorageError("invalid");
  }
  return state;
}

export async function readDemoRentals(signal?: AbortSignal) {
  return parseDemoRentalState(await readDemoRecord("rentals", "current", signal));
}

export function requireDemoProperty(state: DemoRentalState, id?: string): DemoProperty {
  if (!id || !idSchema.safeParse(id).success) denyRental("invalid_input");
  const property = state.properties.find(row => row.id === id);
  return property ?? denyRental("not_found");
}

export function requireRentalRecord<T extends { id: string; property_id: string }>(rows: readonly T[], propertyId: string, id?: string): T {
  const record = rows.find(row => row.id === id && row.property_id === propertyId);
  return record ?? denyRental("not_found");
}

export function makeDemoRentalId(state: DemoRentalState): string {
  const tables = [state.properties, state.policies, state.reservations, state.payments, state.expenses, state.blocks, state.turnovers];
  let id: string;
  do {
    const [random] = crypto.getRandomValues(new BigUint64Array(1));
    id = (random & 0x7fff_ffff_ffff_ffffn).toString();
  } while (id === "0" || tables.some(rows => rows.some(row => row.id === id)));
  return id;
}

export const viewDemoProperty = (data: DemoProperty) => ({
  ...data,
  membership: { can_manage_configuration: true, can_manage_collaborators: false },
});
