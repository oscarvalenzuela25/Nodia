// @vitest-environment-options {"url":"https://db.nodia-tools.cv/"}
import { afterEach, describe, expect, it } from "vitest";
import { observeSharedAppearance, readSharedAppearance, writeSharedAppearance } from "@nodia/ui-preferences/appearance";
import { appearanceStorageKey, readAppearance, useAppearance } from "../../preferences/appearance";

const sharedName = "__Secure-nodia-appearance";
const local = { themeId: "nodia", themeType: "dark" } as const;
const portal = { themeId: "catppuccin", themeType: "light" } as const;

function setCookie(value: string, domain = true) {
  document.cookie = `${sharedName}=${value}; Secure; Path=/${domain ? "; Domain=nodia-tools.cv" : ""}`;
}

afterEach(() => {
  document.cookie = `${sharedName}=; Secure; Path=/; Domain=nodia-tools.cv; Max-Age=0`;
  document.cookie = `${sharedName}=; Secure; Path=/; Max-Age=0`;
  useAppearance.setState(local);
});

describe("Nodia domain appearance", () => {
  it("restores the domain choice over an older local preference", () => {
    localStorage.setItem(appearanceStorageKey, JSON.stringify({ state: local }));
    writeSharedAppearance(portal);
    expect(readAppearance()).toEqual(portal);
  });

  it("keeps the latest domain preset when changing only the mode from a stale tab", () => {
    writeSharedAppearance(portal);
    useAppearance.setState(local);
    useAppearance.getState().changeMode("dark");
    expect(readSharedAppearance()).toEqual({ ...portal, themeType: "dark" });
    expect(useAppearance.getState().themeId).toBe(portal.themeId);
  });

  it.each(["retired:light", "catppuccin:system", "nodia:dark:extra"])(
    "keeps local preferences if the domain value %s is invalid",
    (value) => {
      setCookie(value);
      expect(readAppearance()).toEqual(local);
    },
  );

  it("ignores ambiguous host and domain values", () => {
    writeSharedAppearance(portal);
    setCookie("nodia:dark", false);
    expect(readSharedAppearance()).toBeUndefined();
  });

  it("synchronizes on return to the page and stops after unsubscribe", () => {
    let result = local.themeId as string;
    const unsubscribe = observeSharedAppearance(({ themeId }) => { result = themeId; });
    writeSharedAppearance(portal);
    window.dispatchEvent(new Event("pageshow"));
    expect(result).toBe(portal.themeId);

    unsubscribe?.();
    writeSharedAppearance(local);
    window.dispatchEvent(new Event("focus"));
    expect(result).toBe(portal.themeId);
  });
});
