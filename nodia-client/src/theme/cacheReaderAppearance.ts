import type { Palette } from "@mui/material/styles";
import { mixColor, readableColor, readableForeground } from "@nodia/ui-preferences/contrast";
import { readerPaletteKey } from "./readerPaletteKey";

export function cacheReaderAppearance(palette: Palette) {
  try {
    const { mode } = palette;
    const background = palette.background.default;
    const surface = palette.background.paper;
    const primary = palette.primary.main;
    const softAccent = mixColor(surface, primary, mode === "dark" ? 0.18 : 0.08);
    const surfaces = [background, surface, softAccent];
    const accent = readableColor(primary, surfaces);
    const colors = {
      background, surface,
      text: readableColor(palette.text.primary, surfaces),
      muted: readableColor(palette.text.secondary, surfaces),
      border: palette.border.default,
      accent,
      "accent-ink": readableForeground(accent, palette.primary.contrastText),
      "accent-soft": softAccent,
    };
    const value = JSON.stringify({ mode, colors });
    if (localStorage.getItem(readerPaletteKey) !== value) localStorage.setItem(readerPaletteKey, value);
  } catch {
    // The standalone reader follows the browser theme when palette storage is unavailable.
  }
}
