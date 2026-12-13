import { describe, expect, it } from "vitest";
import { civilWindow } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/dates";

describe("finance civil windows", () => {
  it("includes the entire last day in the store zone through a daylight-saving transition", () => {
    expect(civilWindow("2026-04-04", "2026-04-04", "America/Santiago")).toEqual({
      from: "2026-04-04T03:00:00Z", to: "2026-04-05T04:00:00Z",
    });
    expect(civilWindow("2026-04-04", "2026-04-04", "UTC")).toEqual({
      from: "2026-04-04T00:00:00Z", to: "2026-04-05T00:00:00Z",
    });
  });

  it("rejects invalid or reversed dates without widening a partial filter", () => {
    expect(() => civilWindow("2026-02-30", "2026-03-01", "UTC")).toThrow();
    expect(() => civilWindow("2026-04-05", "2026-04-04", "UTC")).toThrow();
    expect(civilWindow("", "2026-01-31", "UTC")).toEqual({ from: undefined, to: "2026-02-01T00:00:00Z" });
  });
});
