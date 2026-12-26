import { afterEach, expect, it } from "vitest";
import { contrastRatio } from "@nodia/ui-preferences/contrast";
import { themePresets } from "@nodia/ui-preferences/presets";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import { applyReaderAppearance } from "../../../../modules/teacher/offline/appearance";
import { cacheReaderAppearance } from "../../../../theme/cacheReaderAppearance";
import { readerPaletteKey } from "../../../../theme/readerPaletteKey";

afterEach(() => {
  localStorage.removeItem(readerPaletteKey);
  applyReaderAppearance();
});

it("applies the saved palette and mode to the standalone reader with readable controls", () => {
  const root = document.documentElement;
  for (const preset of themePresets) {
    for (const themeType of ["dark", "light"] as const) {
      cacheReaderAppearance(createNodiaTheme(preset.id, themeType).palette);
      applyReaderAppearance();

      expect(root.dataset.readerTheme).toBe(themeType);
      expect(root.style.getPropertyValue("--background")).toBe(preset[themeType].background?.default);
      const surface = root.style.getPropertyValue("--surface");
      const accent = root.style.getPropertyValue("--accent");
      expect(contrastRatio(root.style.getPropertyValue("--text"), surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(accent, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(root.style.getPropertyValue("--accent-ink"), accent)).toBeGreaterThanOrEqual(4.5);
    }
  }
});

it("falls back to the browser color scheme if stored preferences cannot be read", () => {
  cacheReaderAppearance(createNodiaTheme("nodia", "dark").palette);
  applyReaderAppearance();
  expect(document.documentElement.dataset.readerTheme).toBe("dark");

  localStorage.setItem(readerPaletteKey, "invalid JSON");
  applyReaderAppearance();
  expect(document.documentElement.dataset.readerTheme).toBeUndefined();
  expect(document.documentElement.style.getPropertyValue("--background")).toBe("");
});
