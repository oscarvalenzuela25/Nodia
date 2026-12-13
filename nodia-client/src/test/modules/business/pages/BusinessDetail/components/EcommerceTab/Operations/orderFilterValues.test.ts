import { describe, expect, it } from "vitest";
import { emptyOrderFilters, orderFilters } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/orderFilterValues";
import { money } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/format";
import { orderDetail } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/orderSchemas";

const tz = "America/Santiago";

describe("order filters and projections", () => {
  it("selects a whole civil day across Chile's skipped midnight and preserves exact references", () => {
    expect(orderFilters({ ...emptyOrderFilters, from: "2026-09-06", through: "2026-09-06",
      orderNumber: "9007199254740993", paymentState: "uncertain" }, tz)).toEqual({
      from: "2026-09-06T04:00:00.000Z", to: "2026-09-07T03:00:00.000Z",
      orderNumber: "9007199254740993", paymentState: "uncertain",
    });
    expect(orderFilters(emptyOrderFilters, tz)).toEqual({});
  });

  it("rejects impossible days, reversed periods and unrepresentable order numbers", () => {
    for (const changed of [{ from: "2026-02-30" }, { from: "2026-12-02", through: "2026-12-01" },
      { orderNumber: "9223372036854775808" }, { orderNumber: "1e6" }, { orderNumber: "-1" }]) {
      expect(() => orderFilters({ ...emptyOrderFilters, ...changed }, tz)).toThrow();
    }
  });

  it("keeps CLP integer precision and refuses a success body with unknown states", () => {
    expect(money("9007199254740993", "CLP", "en")).toBe("CLP\u00a09,007,199,254,740,993");
    expect(orderDetail.safeParse({ orderState: "unknown" }).success).toBe(false);
  });
});
