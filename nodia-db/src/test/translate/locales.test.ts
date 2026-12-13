import { describe, expect, it, vi } from "vitest";
import { languageCodes, languageStorageKey, normalizeLanguage, readLanguage } from "../../translate/locales";

describe("language preferences", () => {
  it("matches the Portal's two languages and normalizes regional codes", () => {
    expect(languageCodes).toEqual(["es", "en"]);
    expect(normalizeLanguage("es-CL")).toBe("es");
    expect(normalizeLanguage("EN_us")).toBe("en");
    expect(normalizeLanguage("ar-SA")).toBeUndefined();
    expect(normalizeLanguage("constructor")).toBeUndefined();
  });

  it("keeps a supported preference and falls back after a retired language", () => {
    const language = vi.spyOn(navigator, "language", "get").mockReturnValue("pt-BR");
    try {
      localStorage.setItem("i18nextLng", "en-US");
      expect(readLanguage()).toBe("en");
      localStorage.setItem(languageStorageKey, "es-CL");
      expect(readLanguage()).toBe("es");
      localStorage.setItem(languageStorageKey, "ar");
      expect(readLanguage()).toBe("es");
    } finally {
      language.mockRestore();
    }
  });
});
