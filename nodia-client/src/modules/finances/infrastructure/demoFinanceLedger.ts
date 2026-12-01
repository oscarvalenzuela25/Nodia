import { z } from "zod";
import { DemoStorageError } from "../../../demo/demoStorage";
import { financeAmount, financeId, financeName } from "../components/FinanceCatalogModal/schema";
import type {
  FinanceCategory, FinanceCategoryGroup, FinanceCreateMap, FinanceMovement,
  FinanceMovementStatus, FinanceMovementType, FinanceMutationInput, FinanceObligation,
  FinanceRecord, FinanceRecordMap, FinanceResource,
} from "../types";
import { FINANCE_MAX_AMOUNT } from "../utils/money";

const status = z.enum(["pending", "received", "paid", "cancelled"]);
const movementType = z.enum(["income", "expense"]);
const obligationType = z.enum(["loan", "debt"]);
const categoryIds = z.array(financeId).max(100)
  .refine(ids => new Set(ids).size === ids.length);
const base = z.strictObject({
  name: financeName, is_active: z.boolean(), id: financeId,
  created_at: z.iso.datetime(), updated_at: z.iso.datetime(),
});
const catalog = base.extend({ key: financeName });
const group = catalog.extend({ category_ids: categoryIds });
const movement = base.extend({
  amount: financeAmount, type: movementType, status, category_id: financeId,
  obligation_id: financeId.nullable(),
});
const obligation = catalog.extend({
  amount: financeAmount, type: obligationType, description: z.string().max(5000).nullable(),
  initial_movement_id: financeId,
});
const schema = z.strictObject({
  version: z.literal(1),
  categories: z.array(catalog),
  "category-groups": z.array(group),
  movements: z.array(movement),
  obligations: z.array(obligation),
});

export type FinanceLedger = z.infer<typeof schema>;
export type LedgerMovement = z.infer<typeof movement>;
type LedgerObligation = z.infer<typeof obligation>;
type LedgerGroup = z.infer<typeof group>;
type LedgerCategory = z.infer<typeof catalog>;

export class DemoFinanceError extends DemoStorageError {
  readonly key: `finance:${string}`;

  constructor(key: `finance:${string}`) {
    super("conflict");
    this.key = key;
  }
}

const confirmedStatus = (type: FinanceMovementType) => type === "income" ? "received" : "paid";
export const confirmedFinanceMovement = ({ type, status }: Pick<LedgerMovement, "type" | "status">) =>
  status === confirmedStatus(type);
const validMovementState = ({ type, status }: Pick<LedgerMovement, "type" | "status">) =>
  status === "pending" || status === "cancelled" || status === confirmedStatus(type);
const repaymentType = ({ type }: LedgerObligation): FinanceMovementType => type === "loan" ? "income" : "expense";

function index<T extends FinanceRecord>(rows: readonly T[]) {
  return new Map(rows.map(row => [row.id, row]));
}

export function readLedger(value: unknown): FinanceLedger {
  if (value === undefined) return { version: 1, categories: [], "category-groups": [], movements: [], obligations: [] };
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new DemoStorageError("invalid");
  const ledger = parsed.data;
  const categories = index(ledger.categories);
  const movements = index(ledger.movements);
  const obligations = index(ledger.obligations);
  for (const rows of [ledger.categories, ledger["category-groups"], ledger.obligations]) {
    if (new Set(rows.map(row => row.key)).size !== rows.length) throw new DemoStorageError("invalid");
  }
  if (categories.size !== ledger.categories.length || index(ledger["category-groups"]).size !== ledger["category-groups"].length ||
      movements.size !== ledger.movements.length || obligations.size !== ledger.obligations.length ||
      ledger["category-groups"].some(row => row.category_ids.some(id => !categories.has(id)))) throw new DemoStorageError("invalid");
  for (const entry of ledger.movements) {
    const owner = entry.obligation_id === null ? undefined : obligations.get(entry.obligation_id);
    if (!validMovementState(entry) || !categories.has(entry.category_id) ||
        (entry.obligation_id !== null && (!owner || (owner.initial_movement_id !== entry.id && entry.type !== repaymentType(owner))))) {
      throw new DemoStorageError("invalid");
    }
  }
  const paid = paidByObligation(ledger.movements, obligations);
  for (const entry of ledger.obligations) {
    const initial = movements.get(entry.initial_movement_id);
    const total = paid.get(entry.id) ?? 0n;
    if (!initial || initial.obligation_id !== entry.id || initial.type === repaymentType(entry) || initial.amount !== entry.amount ||
        initial.status === "pending" || (initial.status === "cancelled" && total > 0n) || total > BigInt(entry.amount)) {
      throw new DemoStorageError("invalid");
    }
  }
  return ledger;
}

function paidByObligation(entries: LedgerMovement[], obligations: Map<string, LedgerObligation>) {
  const paid = new Map<string, bigint>();
  for (const entry of entries) {
    if (entry.obligation_id === null || !confirmedFinanceMovement(entry)) continue;
    const obligation = obligations.get(entry.obligation_id);
    if (obligation && entry.id !== obligation.initial_movement_id) {
      paid.set(obligation.id, (paid.get(obligation.id) ?? 0n) + BigInt(entry.amount));
    }
  }
  return paid;
}

function mustFind<T>(value: T | undefined): T {
  if (value === undefined) throw new DemoFinanceError("finance:not_found");
  return value;
}

function checked<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DemoStorageError("invalid");
  return result.data;
}

function activeCategory(ledger: FinanceLedger, id: string, previous?: string): LedgerCategory {
  const category = mustFind(ledger.categories.find(row => row.id === id));
  if (id !== previous && !category.is_active) throw new DemoFinanceError("finance:inactive_category");
  return category;
}

function paidFor(ledger: FinanceLedger, entry: LedgerObligation, except?: string): bigint {
  return ledger.movements.reduce((sum, movement) =>
    movement.obligation_id === entry.id && movement.id !== entry.initial_movement_id && movement.id !== except &&
    confirmedFinanceMovement(movement) ? sum + BigInt(movement.amount) : sum, 0n);
}

function verifyRepayment(ledger: FinanceLedger, obligation: LedgerObligation, entry: LedgerMovement) {
  if (confirmedFinanceMovement(entry) && paidFor(ledger, obligation, entry.id) + BigInt(entry.amount) > BigInt(obligation.amount)) {
    throw new DemoFinanceError("finance:overpayment");
  }
}

function projection(ledger: FinanceLedger) {
  const categories = index(ledger.categories);
  const movements = index(ledger.movements);
  const obligations = index(ledger.obligations);
  return { categories, movements, obligations, paid: paidByObligation(ledger.movements, obligations) };
}

export function projectLedger(ledger: FinanceLedger): { [R in FinanceResource]: FinanceRecordMap[R][] } {
  const { categories, movements, obligations, paid } = projection(ledger);
  return {
    categories: ledger.categories,
    "category-groups": ledger["category-groups"].map(({ category_ids, ...entry }): FinanceCategoryGroup => ({
      ...entry, category_count: category_ids.length,
      categories: category_ids.map(id => {
        const { name, key, is_active } = mustFind(categories.get(id));
        return { id, name, key, is_active };
      }),
    })),
    movements: ledger.movements.map((entry): FinanceMovement => {
      const { id, name, key } = mustFind(categories.get(entry.category_id));
      const obligation = entry.obligation_id === null ? null : mustFind(obligations.get(entry.obligation_id));
      return {
        ...entry, category: { id, name, key },
        obligation: obligation ? { id: obligation.id, name: obligation.name, type: obligation.type } : null,
      };
    }),
    obligations: ledger.obligations.map(({ initial_movement_id, ...entry }): FinanceObligation => {
      const { id, type, status, amount, category_id } = mustFind(movements.get(initial_movement_id));
      const total = paid.get(entry.id) ?? 0n;
      return {
        ...entry, paid_amount: total.toString(),
        remaining_amount: status === "cancelled" ? null : (BigInt(entry.amount) - total).toString(),
        initial_movement: { id, type, status, amount, category_id },
      };
    }),
  };
}

function newIdentity(ledger: FinanceLedger): string {
  const existing = new Set([
    ...ledger.categories, ...ledger["category-groups"], ...ledger.movements, ...ledger.obligations,
  ].map(row => row.id));
  let id: string;
  do {
    id = ((crypto.getRandomValues(new BigUint64Array(1))[0] ?? 0n) & FINANCE_MAX_AMOUNT).toString();
  } while (id === "0" || existing.has(id));
  return id;
}

function created(ledger: FinanceLedger) {
  const now = new Date().toISOString();
  return { id: newIdentity(ledger), created_at: now, updated_at: now };
}

function touch(previous: FinanceRecord): string {
  return new Date(Math.max(Date.now(), Date.parse(previous.updated_at) + 1)).toISOString();
}

function verifyKey(rows: readonly FinanceCategory[], entry: FinanceCategory) {
  if (rows.some(row => row.id !== entry.id && row.key === entry.key)) {
    throw new DemoFinanceError("finance:duplicate_key");
  }
}

function requireRevision(entry: FinanceRecord, expectedRevision?: string) {
  if (expectedRevision !== entry.updated_at) throw new DemoFinanceError("finance:concurrent_conflict");
}

function remove<T extends FinanceRecord>(rows: T[], id: string): void {
  const index = rows.findIndex(row => row.id === id);
  if (index < 0) throw new DemoFinanceError("finance:not_found");
  rows.splice(index, 1);
}

function replace<T extends FinanceRecord>(rows: T[], entry: T, previous?: T): void {
  if (previous) rows.splice(rows.indexOf(previous), 1, entry);
  else rows.push(entry);
}

function savedRow<T extends FinanceRecord>(
  ledger: FinanceLedger, rows: T[], command: { id?: string; expectedRevision?: string; data: object },
  schema: z.ZodType<T>,
): { entry: T; previous?: T } {
  const previous = command.id === undefined ? undefined : mustFind(rows.find(row => row.id === command.id));
  if (previous) requireRevision(previous, command.expectedRevision);
  const identity = previous
    ? { id: previous.id, created_at: previous.created_at, updated_at: touch(previous) }
    : created(ledger);
  const entry = checked(schema, { is_active: true, ...previous, ...command.data, ...identity });
  return { entry, previous };
}

function saveMovement(ledger: FinanceLedger, command: FinanceMutationInput<"movements">) {
  const data = command.id === undefined ? { obligation_id: null, ...command.data } : command.data;
  const { entry, previous } = savedRow(ledger, ledger.movements, { ...command, data }, movement);
  if (!validMovementState(entry)) throw new DemoFinanceError("finance:invalid_movement_state");
  activeCategory(ledger, entry.category_id, previous?.category_id);
  if (previous && previous.obligation_id !== entry.obligation_id) throw new DemoStorageError("invalid");
  if (previous) {
    const directionCorrection = entry.obligation_id === null && entry.type !== previous.type &&
      confirmedFinanceMovement(entry) && confirmedFinanceMovement(previous);
    verifyTransition(previous.status, entry.status, directionCorrection);
  }
  if (entry.obligation_id !== null) {
    const owner = mustFind(ledger.obligations.find(item => item.id === entry.obligation_id));
    const initial = mustFind(ledger.movements.find(item => item.id === owner.initial_movement_id));
    if (previous && previous.type !== entry.type) throw new DemoFinanceError("finance:immutable_linked_direction");
    if (!previous && !owner.is_active) throw new DemoFinanceError("finance:inactive_obligation");
    if (!previous && entry.type !== repaymentType(owner)) throw new DemoFinanceError("finance:invalid_repayment_direction");
    if (entry.id === initial.id) {
      if (entry.amount !== initial.amount) throw new DemoFinanceError("finance:edit_principal_on_obligation");
      if (entry.status === "cancelled" && initial.status !== "cancelled" && paidFor(ledger, owner) > 0n) {
        throw new DemoFinanceError("finance:initial_has_payments");
      }
    } else {
      if (initial.status === "cancelled" && (!previous || (entry.status !== "cancelled" &&
          (entry.amount !== previous.amount || entry.status !== previous.status)))) {
        throw new DemoFinanceError("finance:cancelled_obligation");
      }
      verifyRepayment(ledger, owner, entry);
    }
  }
  replace(ledger.movements, entry, previous);
  return entry.id;
}

function verifyTransition(previous: FinanceMovementStatus, next: FinanceMovementStatus, directionCorrection: boolean) {
  if (!directionCorrection && previous !== next &&
      (previous === "cancelled" || (previous !== "pending" && next !== "cancelled"))) {
    throw new DemoFinanceError("finance:invalid_status_transition");
  }
}

function createObligation(ledger: FinanceLedger, data: FinanceCreateMap["obligations"]) {
  const { category_id, ...fields } = data;
  activeCategory(ledger, category_id);
  const obligationIdentity = created(ledger);
  const initialIdentity = created(ledger);
  while (obligationIdentity.id === initialIdentity.id) initialIdentity.id = newIdentity(ledger);
  const entry = checked(obligation, { is_active: true, description: null, ...fields, ...obligationIdentity, initial_movement_id: initialIdentity.id });
  verifyKey(ledger.obligations, entry);
  const type = entry.type === "loan" ? "expense" : "income";
  const initial = checked(movement, {
    ...initialIdentity, name: entry.name, amount: entry.amount, is_active: entry.is_active,
    category_id, type, status: confirmedStatus(type), obligation_id: entry.id,
  });
  ledger.obligations.push(entry);
  ledger.movements.push(initial);
  return entry.id;
}

function saveObligation(ledger: FinanceLedger, command: FinanceMutationInput<"obligations">) {
  if (command.id === undefined) return createObligation(ledger, command.data);
  const { entry, previous } = savedRow(ledger, ledger.obligations, command, obligation);
  const original = mustFind(previous);
  if (original.type !== entry.type || original.initial_movement_id !== entry.initial_movement_id) throw new DemoStorageError("invalid");
  verifyKey(ledger.obligations, entry);
  if (BigInt(entry.amount) < paidFor(ledger, entry)) throw new DemoFinanceError("finance:principal_below_payments");
  if (entry.amount !== original.amount) {
    const initial = mustFind(ledger.movements.find(row => row.id === entry.initial_movement_id));
    initial.amount = entry.amount;
    initial.updated_at = touch(initial);
  }
  replace(ledger.obligations, entry, original);
  return entry.id;
}

function saveGroup(ledger: FinanceLedger, command: FinanceMutationInput<"category-groups">) {
  const { entry, previous } = savedRow(ledger, ledger["category-groups"], command, group);
  verifyKey(ledger["category-groups"], entry);
  const catalog = index(ledger.categories);
  for (const id of entry.category_ids) {
    const category = catalog.get(id);
    if (!category) throw new DemoFinanceError("finance:category_not_found");
    if (!category.is_active && !previous?.category_ids.includes(id)) throw new DemoFinanceError("finance:category_inactive");
  }
  replace<LedgerGroup>(ledger["category-groups"], entry, previous);
  return entry.id;
}

type FinanceSave = { [R in FinanceResource]: (ledger: FinanceLedger, command: FinanceMutationInput<R>) => string };
export const saveLedgerRecord: FinanceSave = {
  categories: (ledger, command) => {
    const { entry, previous } = savedRow(ledger, ledger.categories, command, catalog);
    verifyKey(ledger.categories, entry);
    replace(ledger.categories, entry, previous);
    return entry.id;
  },
  "category-groups": saveGroup,
  movements: saveMovement,
  obligations: saveObligation,
};

export function deleteLedgerRecord(ledger: FinanceLedger, resource: FinanceResource, id: string, expectedRevision?: string) {
  const entry = mustFind(ledger[resource].find(row => row.id === id));
  requireRevision(entry, expectedRevision);
  if (resource === "movements" && ledger.obligations.some(row => row.initial_movement_id === id)) {
    throw new DemoFinanceError("finance:delete_initial_on_obligation");
  }
  if (resource === "obligations") {
    const obligation = mustFind(ledger.obligations.find(row => row.id === id));
    if (ledger.movements.some(row => row.obligation_id === id && row.id !== obligation.initial_movement_id)) {
      throw new DemoFinanceError("finance:obligation_has_payments");
    }
    remove(ledger.movements, obligation.initial_movement_id);
  }
  if (resource === "categories") {
    if (ledger.movements.some(row => row.category_id === id)) throw new DemoFinanceError("finance:category_has_movements");
    for (const group of ledger["category-groups"]) {
      if (!group.category_ids.includes(id)) continue;
      group.category_ids = group.category_ids.filter(category => category !== id);
      group.updated_at = touch(group);
    }
  }
  remove<FinanceRecord>(ledger[resource], id);
}
