import { describe, expect, it } from "vitest";
import { demoLoginState, loginReturnPath } from "../../routes/loginReturnPath";

const business = "/business/9601aa95-dd70-4af3-a5cf-50dd553a4ae9";

describe("login return from a demo preview", () => {
  it.each([
    ["/notifications", "/notifications/", "/notifications"],
    ["/nodia-teacher", "/Nodia-Teacher/New/", "/nodia-teacher/new"],
    ["/nodia-teacher", "/nodia-teacher/private-plan", "/nodia-teacher"],
    ["/business", business, business],
    ["/business", "/business/demo-record", "/business"],
  ])("returns %s from %s to %s", (destination, pathname, expected) => {
    expect(loginReturnPath(demoLoginState(destination, pathname))).toBe(expected);
  });

  it.each([
    "https://example.com/news", "//example.com/news", "/\\example.com/news", "/login", "/tools/nodia-ai",
    "/news", "/notifications\n", "/notifications?next=//example.com", "/nodia-teacher/some-id", "/notifications/../users", "/notifications%2F",
  ])("ignores an unrecognized value in navigation state (%s)", (demoReturnPath) => {
    expect(loginReturnPath({ demoReturnPath })).toBeUndefined();
  });

  it("preserves the previous business link state", () => {
    expect(loginReturnPath({ businessReturnPath: business })).toBe(business);
  });
});
