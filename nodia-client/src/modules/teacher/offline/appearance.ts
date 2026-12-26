import { readerColors, readerPaletteKey } from "../../../theme/readerPaletteKey";

const cssColor = /^(?:#[0-9a-f]{6}|rgba?\([\d.,%/\s]+\))$/i;

export function applyReaderAppearance() {
  const root = document.documentElement;
  delete root.dataset.readerTheme;
  for (const name of readerColors) root.style.removeProperty(`--${name}`);

  try {
    const palette = JSON.parse(localStorage.getItem(readerPaletteKey) ?? "null");
    if (palette?.mode !== "light" && palette?.mode !== "dark") return;
    const colors = readerColors.map((name): unknown => palette.colors?.[name]);
    if (!colors.every((value): value is string => typeof value === "string" && cssColor.test(value))) return;
    root.dataset.readerTheme = palette.mode;
    readerColors.forEach((name, index) => root.style.setProperty(`--${name}`, colors[index]));
  } catch {
    // A missing or unreadable preference leaves the browser's color scheme active.
  }
}
