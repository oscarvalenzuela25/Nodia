import { describe, expect, it } from "vitest";
import { getSurfaceVisibility, setPresentation, toggleSurfaceVisibility } from "../../routes/workspacePresentation";

describe("workspace presentation links", () => {
  it("keeps forced surfaces hidden when a view toggle targets them", () => {
    const query = new URLSearchParams("hideHeader=force&hideSidebar=true");
    const next = toggleSurfaceVisibility(query, "header");

    expect(getSurfaceVisibility(next, "header")).toBe("forced");
    expect(getSurfaceVisibility(next, "sidebar")).toBe("hidden");
  });

  it("restores a normally hidden surface and preserves other query parameters", () => {
    const query = new URLSearchParams("hideSidebar=true&theme=dark&hideToolbar=force");
    const next = toggleSurfaceVisibility(query, "sidebar");

    expect(getSurfaceVisibility(query, "sidebar")).toBe("hidden");
    expect(getSurfaceVisibility(next, "sidebar")).toBe("visible");
    expect(getSurfaceVisibility(next, "toolbar")).toBe("forced");
    expect(next.get("theme")).toBe("dark");
  });

  it("hides surfaces during presentation and restores the previous URL preferences", () => {
    const query = new URLSearchParams("hideSidebar=true&theme=dark&hideToolbar=force");
    const presenting = setPresentation(query, true);

    expect(getSurfaceVisibility(presenting, "header")).toBe("hidden");
    expect(getSurfaceVisibility(presenting, "toolbar")).toBe("forced");
    expect(toggleSurfaceVisibility(presenting, "header").toString()).toBe(presenting.toString());
    expect(setPresentation(presenting, false).toString()).toBe(query.toString());
  });

  it("can hide a visible surface again through the same link contract", () => {
    const query = new URLSearchParams("hideToolbar=unexpected");

    expect(getSurfaceVisibility(query, "toolbar")).toBe("visible");
    expect(toggleSurfaceVisibility(query, "toolbar").get("hideToolbar")).toBe("true");
  });
});
