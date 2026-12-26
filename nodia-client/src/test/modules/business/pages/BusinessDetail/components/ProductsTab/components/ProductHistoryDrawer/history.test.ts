import { describe, expect, it } from "vitest";
import type { ProductLogEntity } from "../../../../../../../../../modules/business/infrastructure/types";
import { groupProductHistory } from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductHistoryDrawer/history";

function snapshot(id: string, version: number | null, date: string, fields: Partial<ProductLogEntity> = {}): ProductLogEntity {
  return {
    id, product_id: "9007199254740993", product_version: version,
    created_at: date, updated_at: date, name: "Café", code: null,
    cost_price: 2000, cost_price_tax: 2380, sale_price: 3500, stock: 1,
    ...fields,
  };
}

describe("product history timeline", () => {
  it("keeps the local day anchor when newer entries arrive or an older page joins it", () => {
    const first = snapshot("2", 2, "2026-12-02T02:59:00Z");
    const newer = snapshot("3", 3, "2026-12-02T02:59:59Z");
    const older = snapshot("1", 1, "2026-12-01T22:00:00Z");

    expect(groupProductHistory([first], true)[0].key).toBe("2026-12-01");
    expect(groupProductHistory([newer, first, older, first], false)).toMatchObject([
      { key: "2026-12-01", events: [{ id: "3" }, { id: "2" }, { id: "1" }] },
    ]);
  });

  it("uses calendar days in Santiago and compares consecutive versions across a day boundary", () => {
    const latest = snapshot("3", 3, "2026-12-02T04:03:00Z", {
      event_type: "update", changed_fields: ["barcode", "sale_price", "stock"], sale_price: 4200, stock: 0,
      barcode: "00123",
    });
    const previous = snapshot("2", 2, "2026-12-02T02:59:00Z", { barcode: "00123" });
    const original = snapshot("1", 1, "2026-12-01T22:00:00Z");
    const days = groupProductHistory([latest, previous, original], false);

    expect(days.map(({ events }) => events.map(({ id }) => id))).toEqual([["3"], ["2", "1"]]);
    expect(days[0].events[0].changes).toEqual([
      { field: "sale_price", before: 3500, after: 4200 },
      { field: "stock", before: 1, after: 0 },
    ]);
  });

  it("waits for the next page before comparing its first older snapshot, ignoring duplicate IDs", () => {
    const latest = snapshot("sale", 4, "2026-12-01T22:00:00Z", {
      event_type: "price_rule", changed_fields: ["sale_price"], sale_price: 7800,
    });
    const older = snapshot("prior", 3, "2026-12-01T20:00:00Z");
    expect(groupProductHistory([latest], true)[0].events[0]).toMatchObject({
      kind: "price_rule", previousPageNeeded: true, changes: [{ field: "sale_price", before: undefined, after: 7800 }],
    });
    const events = groupProductHistory([latest, latest, older], false)[0].events;
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      previousPageNeeded: false, changes: [{ field: "sale_price", before: 3500, after: 7800 }],
    });
  });

  it("shows publication transitions without shadowing the commercial version used by price history", () => {
    const newest = snapshot("price", 3, "2026-12-01T23:00:00Z", {
      event_type: "update", changed_fields: ["sale_price"], sale_price: 4200, is_publish: true,
    });
    const publish = snapshot("publish", 2, "2026-12-01T22:00:00Z", {
      event_type: "publication", changed_fields: ["is_publish"], is_publish: true,
    });
    const legacy = snapshot("legacy", 2, "2026-12-01T21:00:00Z", { is_publish: null });
    const events = groupProductHistory([newest, publish, legacy], false)[0].events;
    expect(events[0].changes).toEqual([{ field: "sale_price", before: 3500, after: 4200 }]);
    expect(events[1]).toMatchObject({ kind: "publication", changes: [{ field: "is_publish", before: false, after: true }] });
    expect(events[2].changes.some(({ field }) => field === "is_publish")).toBe(false);
  });

  it("does not attribute unrecorded values, gaps, or manually entered snapshots to a product update", () => {
    const newer = snapshot("4", 4, "2026-12-01T22:00:00Z", {
      event_type: "update", changed_fields: ["alias", "provider_id", "has_stock"], alias: null, has_stock: false,
    });
    const manual = snapshot("manual", null, "2026-12-01T21:00:00Z", { event_type: "manual", alias: "Manual" });
    const old = snapshot("2", 2, "2026-12-01T20:00:00Z", { alias: "Anterior", has_stock: true });
    const events = groupProductHistory([newer, manual, old], false)[0].events;
    expect(events[0].changes).toEqual([
      { field: "alias", before: undefined, after: null },
      { field: "has_stock", before: undefined, after: false },
      { field: "provider_id", before: undefined, after: undefined },
    ]);
    expect(events[1]).toMatchObject({ kind: "record", changes: expect.arrayContaining([{ field: "alias", before: undefined, after: "Manual" }]) });
  });
});
