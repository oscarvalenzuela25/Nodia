import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteFinanceRecord, getFinanceList, getFinanceOverview, getFinanceRecord,
  getFinanceSummary, saveFinanceRecord,
} from "../../../../modules/finances/infrastructure/demoFinance";
import { financePeriod } from "../../../../modules/finances/utils/dates";
import type { FinanceCreateMap, FinanceRecord } from "../../../../modules/finances/types";

const database = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock("../../../../demo/demoStorage", async importOriginal => ({
  ...(await importOriginal<typeof import("../../../../demo/demoStorage")>()),
  readDemoRecord: async (store: string, key: string) => {
    expect([store, key]).toEqual(["personalFinance", "current"]);
    return structuredClone(database.current);
  },
  writeDemoAggregate: async <T>(store: string, update: (value: unknown) => { data: unknown; result: T }) => {
    expect(store).toBe("personalFinance");
    const { data, result } = update(structuredClone(database.current));
    database.current = structuredClone(data);
    return result;
  },
}));

beforeEach(() => {
  database.current = undefined;
});

const category = (key = "testing") => saveFinanceRecord("categories", { data: { name: key, key } });
const edit = ({ id, updated_at }: FinanceRecord) => ({ id, expectedRevision: updated_at });
const movement = (category_id: string, data: Partial<FinanceCreateMap["movements"]> = {}) =>
  saveFinanceRecord("movements", { data: { category_id, name: "QA movement", amount: "20", type: "income", status: "received", ...data } });
const obligation = (category_id: string, type: "loan" | "debt" = "debt") =>
  saveFinanceRecord("obligations", { data: { category_id, name: type, key: type, type, amount: "100" } });

describe("the demo finance ledger", () => {
  it("records the principal and its correctly directed movement in one write per obligation", async () => {
    const catalog = await category();
    const debt = await obligation(catalog.id);
    const loan = await obligation(catalog.id, "loan");
    const entries = await getFinanceList("movements", {});

    expect(debt).toMatchObject({ paid_amount: "0", remaining_amount: "100", initial_movement: { type: "income", status: "received" } });
    expect(loan).toMatchObject({ paid_amount: "0", remaining_amount: "100", initial_movement: { type: "expense", status: "paid" } });
    expect(entries.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: debt.initial_movement.id, obligation_id: debt.id, amount: "100" }),
      expect.objectContaining({ id: loan.initial_movement.id, obligation_id: loan.id, amount: "100" }),
    ]));
    expect(entries.data).toHaveLength(2);
    expect(debt.user_id).toBeUndefined();
    const initial = await getFinanceRecord("movements", debt.initial_movement.id);
    await expect(deleteFinanceRecord("movements", initial.id, initial.updated_at)).rejects.toHaveProperty("key", "finance:delete_initial_on_obligation");
    await deleteFinanceRecord("obligations", debt.id, debt.updated_at);
    expect((await getFinanceList("movements", {})).data.map(row => row.id)).toEqual([loan.initial_movement.id]);
  });

  it("reevaluates confirmed payments against the latest capacity and preserves old data when a write fails", async () => {
    const catalog = await category();
    const debt = await obligation(catalog.id);
    const repayment = { type: "expense", status: "paid", obligation_id: debt.id } as const;
    const pending = await movement(catalog.id, { ...repayment, amount: "80", status: "pending" });
    const confirmed = await movement(catalog.id, { ...repayment, amount: "60", is_active: false });
    await expect(movement(catalog.id, { ...repayment, amount: "41" })).rejects.toHaveProperty("key", "finance:overpayment");
    await expect(saveFinanceRecord("movements", { ...edit(pending), data: { status: "paid" } }))
      .rejects.toHaveProperty("key", "finance:overpayment");
    await expect(saveFinanceRecord("obligations", { ...edit(debt), data: { amount: "59" } }))
      .rejects.toHaveProperty("key", "finance:principal_below_payments");
    await expect(deleteFinanceRecord("obligations", debt.id, debt.updated_at))
      .rejects.toHaveProperty("key", "finance:obligation_has_payments");
    expect(await getFinanceRecord("obligations", debt.id)).toMatchObject({ paid_amount: "60", remaining_amount: "40", amount: "100" });
    expect((await getFinanceOverview({ q: { created_at_lt: "1990-01-01T00:00:00.000Z" } })).obligations.debt_remaining_amount).toBe("40");
    await deleteFinanceRecord("movements", confirmed.id, confirmed.updated_at);
    const revised = await saveFinanceRecord("obligations", { ...edit(debt), data: { amount: "80" } });
    expect(revised).toMatchObject({ initial_movement: { amount: "80" }, remaining_amount: "80" });
    const finished = await saveFinanceRecord("movements", { ...edit(pending), data: { status: "paid" } });
    expect(await getFinanceRecord("obligations", debt.id)).toMatchObject({ remaining_amount: "0", paid_amount: "80" });
    await expect(saveFinanceRecord("movements", { ...edit(finished), data: { status: "pending" } }))
      .rejects.toHaveProperty("key", "finance:invalid_status_transition");
  });

  it("retains inactive links on editing while denying new references and conflicting revisions", async () => {
    const catalog = await category();
    const group = await saveFinanceRecord("category-groups", { data: { name: "Group", key: "group", category_ids: [catalog.id] } });
    const income = await movement(catalog.id);
    const inactive = await saveFinanceRecord("categories", { ...edit(catalog), data: { is_active: false } });
    await expect(movement(catalog.id)).rejects.toHaveProperty("key", "finance:inactive_category");
    await expect(deleteFinanceRecord("categories", inactive.id, inactive.updated_at)).rejects.toHaveProperty("key", "finance:category_has_movements");
    await expect(saveFinanceRecord("category-groups", { ...edit(group), data: { category_ids: [catalog.id], name: "Keeps older category" } }))
      .resolves.toMatchObject({ categories: [{ id: catalog.id, is_active: false }] });
    await expect(saveFinanceRecord("movements", { ...edit(income), data: { name: "Keeps older category" } }))
      .resolves.toMatchObject({ category_id: catalog.id });
    await expect(saveFinanceRecord("movements", { ...edit(income), data: { amount: "1" } }))
      .rejects.toHaveProperty("key", "finance:concurrent_conflict");
    expect(await getFinanceRecord("movements", income.id)).toMatchObject({ amount: "20" });
  });

  it("keeps an annulled origin visible, omits its balance and rejects a subsequent payment", async () => {
    const catalog = await category();
    const debt = await obligation(catalog.id);
    const initial = await getFinanceRecord("movements", debt.initial_movement.id);
    await saveFinanceRecord("movements", { ...edit(initial), data: { status: "cancelled" } });
    expect(await getFinanceRecord("obligations", debt.id)).toMatchObject({ remaining_amount: null });
    await expect(movement(catalog.id, { obligation_id: debt.id, type: "expense", status: "paid" }))
      .rejects.toHaveProperty("key", "finance:cancelled_obligation");
    expect(await getFinanceOverview({})).toMatchObject({
      totals: { net_amount: "0", cancelled_count: 1 }, obligations: { debt_remaining_amount: "0" },
    });
  });

  it("projects exact CLP sums and intersects dates, categories and overlapping groups without counting a row twice", async () => {
    const alpha = await category("alpha");
    const beta = await category("beta");
    const first = await saveFinanceRecord("category-groups", { data: { name: "A", key: "a", category_ids: [alpha.id, beta.id] } });
    const second = await saveFinanceRecord("category-groups", { data: { name: "B", key: "b", category_ids: [alpha.id] } });
    const amount = "9223372036854775807";
    vi.useFakeTimers({ now: Date.parse("2028-02-29T14:00:00.000Z") });
    try {
      await movement(alpha.id, { amount });
      await movement(alpha.id, { amount });
      await movement(alpha.id, { status: "pending" });
      await movement(beta.id, { name: "secondary" });
      vi.setSystemTime(Date.parse("2028-03-01T03:00:00.000Z"));
      await movement(alpha.id, { name: "next local day" });
    } finally {
      vi.useRealTimers();
    }
    const query = {
      q: financePeriod("2028-02-29", "2028-02-29"),
      category_ids: [alpha.id], category_group_ids: [first.id, second.id],
    };
    expect((await getFinanceList("movements", { ...query, limit: 2 })).meta)
      .toEqual({ page: 1, limit: 2, total_items: 3, total_pages: 2 });
    expect((await getFinanceOverview(query)).totals).toEqual({
      income_amount: "18446744073709551614", expense_amount: "0", net_amount: "18446744073709551614",
      movement_count: 3, pending_count: 1, cancelled_count: 0,
    });
    const summary = await getFinanceSummary("category-groups", query);
    expect(summary.overlapping_groups).toBe(true);
    expect(summary.data.map(row => row.movement_count)).toEqual([3, 3]);
  });

  it("rejects a damaged aggregate and does not overwrite its records", async () => {
    database.current = { version: 1, categories: [], "category-groups": [], obligations: [], movements: [{ id: "2" }] };
    const original = structuredClone(database.current);
    await expect(getFinanceOverview({})).rejects.toHaveProperty("code", "invalid");
    await expect(category()).rejects.toHaveProperty("code", "invalid");
    expect(database.current).toEqual(original);
  });
});
