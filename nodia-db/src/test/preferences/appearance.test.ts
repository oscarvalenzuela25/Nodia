import { afterEach, describe, expect, it, vi } from "vitest";
import { appearanceStorageKey, readAppearance, readModeOverride, useAppearance } from "../../preferences/appearance";

afterEach(() => {
  useAppearance.setState({ themeId: "nodia", themeType: "dark" });
  vi.restoreAllMocks();
});

describe("appearance preferences", () => {
  it("reads the Portal format and preserves mode when a preset ID is obsolete", () => {
    localStorage.setItem(appearanceStorageKey, JSON.stringify({ state: { themeType: "light", themeId: "retired" } }));
    expect(readAppearance()).toEqual({ themeType: "light", themeId: "nodia" });
  });

  it("recovers the older local setting when the new key is absent", () => {
    localStorage.setItem("settings", JSON.stringify({ mode: "light" }));
    expect(readAppearance()).toEqual({ themeType: "light", themeId: "nodia" });
  });

  it("recovers a default appearance from invalid storage", () => {
    localStorage.setItem(appearanceStorageKey, "{");
    expect(readAppearance()).toEqual({ themeType: "dark", themeId: "nodia" });
  });

  it("persists mode and preset independently", () => {
    useAppearance.getState().changeTheme("catppuccin");
    useAppearance.getState().changeMode("light");
    expect(readAppearance()).toEqual({ themeType: "light", themeId: "catppuccin" });
    expect(useAppearance.getState().changeTheme("unknown")).toBe(false);
    expect(readAppearance().themeId).toBe("catppuccin");
  });

  it("keeps the previous preference if storage rejects a change", () => {
    useAppearance.getState().changeTheme("catppuccin");
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Quota reached", "QuotaExceededError");
    });
    expect(() => useAppearance.getState().changeMode("light")).toThrow();
    expect(useAppearance.getState().themeType).toBe("dark");
    expect(readAppearance()).toEqual({ themeType: "dark", themeId: "catppuccin" });
  });

  it("treats a URL mode as a presentation override", () => {
    expect(readModeOverride("?theme=light&hideSidebar=true")).toBe("light");
    expect(readModeOverride("?theme=system")).toBeUndefined();
    expect(localStorage.getItem(appearanceStorageKey)).toBeNull();
  });
});
