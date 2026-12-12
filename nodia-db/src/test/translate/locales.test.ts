import { describe, expect, it } from "vitest";
import { languageCodes, languageStorageKey, normalizeLanguage, readLanguage, resolveInterfaceLanguage } from "../../translate/locales";

describe("language preferences", () => {
  it.each([
    ["cz", "cs"], ["jp", "ja"], ["tm", "ta"], ["sv-SE", "sv"], ["pt_BR", "pt-BR"],
    ["zh", "zh"], ["zh-Hant", "zh-TW"], ["pa-Arab-PK", "pa-PK"], ["ar-SA", "ar"],
  ])("normalizes %s to %s", (old, expected) => {
    expect(normalizeLanguage(old)).toBe(expected);
  });

  it("rejects an unrecognized inherited name in saved preferences", () => {
    expect(normalizeLanguage("constructor")).toBeUndefined();
  });

  it("preserves the selected historical locale with an explicit interface fallback", () => {
    expect(new Set(languageCodes).size).toBe(51);
    expect(resolveInterfaceLanguage("ar")).toBe("ar");
    expect(resolveInterfaceLanguage("pa-PK")).toBe("en");
  });

  it("prefers the canonical persisted value and reads the legacy detector key on a first visit", () => {
    localStorage.setItem("i18nextLng", "zh-TW");
    expect(readLanguage()).toBe("zh-TW");
    localStorage.setItem(languageStorageKey, "ar");
    expect(readLanguage()).toBe("ar");
  });
});
