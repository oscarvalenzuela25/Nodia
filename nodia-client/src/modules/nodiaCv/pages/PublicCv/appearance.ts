import { resolveThemePreset, themePresets, type AppThemePreset } from "@nodia/ui-preferences/presets";
import type { CSSProperties } from "react";

const readerBackgroundIds = {
  "clean-slate": "mist",
  "sage-garden": "sage",
  "vintage-paper": "sand",
} as const;
type ReaderBackgroundId = (typeof readerBackgroundIds)[keyof typeof readerBackgroundIds];

// These reader palettes occupy their closest slots in the Nodia theme catalog.
// Their existing IDs remain valid in browsers that already saved a preference.
const readerStyles = {
  sage: {
    light: {
      "--cv-bg": "#ecf0eb", "--cv-paper": "#fffefa", "--cv-ink": "#1e2d28",
      "--cv-muted": "#4c6156", "--cv-line": "#d6dfd5", "--cv-accent": "#275b48",
      "--cv-sheet-accent": "#744e39", "--cv-button": "#214d3d", "--cv-on-button": "#fffefa",
      "--cv-toolbar": "#fafcf8", "--cv-shadow": "0 24px 76px #253b2c12",
    },
    dark: {
      "--cv-bg": "#111713", "--cv-paper": "#19221c", "--cv-ink": "#f2f5ed",
      "--cv-muted": "#b5c3b8", "--cv-line": "#39483d", "--cv-accent": "#a4d6bb",
      "--cv-sheet-accent": "#e0c3aa", "--cv-button": "#c0e5cf", "--cv-on-button": "#16382c",
      "--cv-toolbar": "#191e1b",
    },
  },
  sand: {
    light: {
      "--cv-bg": "#f2ebe1", "--cv-paper": "#fffcf6", "--cv-ink": "#342820",
      "--cv-muted": "#655349", "--cv-line": "#e5d8c6", "--cv-accent": "#785031",
      "--cv-button": "#67472d", "--cv-on-button": "#fffefa", "--cv-toolbar": "#fdf9f1",
      "--cv-shadow": "0 24px 76px #58402b17",
    },
    dark: {
      "--cv-bg": "#211b17", "--cv-paper": "#292119", "--cv-ink": "#f7efe7",
      "--cv-muted": "#d4c1af", "--cv-line": "#584b3f", "--cv-accent": "#e5c39f",
      "--cv-button": "#edd1ab", "--cv-on-button": "#38271a", "--cv-toolbar": "#251e18",
    },
  },
  mist: {
    light: {
      "--cv-bg": "#e8eef3", "--cv-paper": "#fcfdff", "--cv-ink": "#172a3a",
      "--cv-muted": "#475e73", "--cv-line": "#d3dfea", "--cv-accent": "#315c7b",
      "--cv-button": "#294f6a", "--cv-on-button": "#fffefa", "--cv-toolbar": "#f3f7fb",
      "--cv-shadow": "0 24px 76px #233f561a",
    },
    dark: {
      "--cv-bg": "#10151c", "--cv-paper": "#182632", "--cv-ink": "#e9f1f7",
      "--cv-muted": "#b7cad9", "--cv-line": "#3d5264", "--cv-accent": "#b5d6f0",
      "--cv-button": "#bdddf5", "--cv-on-button": "#152e42", "--cv-toolbar": "#16222e",
    },
  },
} satisfies Record<ReaderBackgroundId, Record<"light" | "dark", Record<`--cv-${string}`, string>>>;

type FrameStyle = CSSProperties & Partial<Record<`--cv-${string}`, string | number>>;

const legacySlots = new Map<string, ReaderBackgroundId>(Object.entries(readerBackgroundIds));
const catalogBackgrounds = themePresets.map(({ id, name }) => {
  const readerId = legacySlots.get(id);
  return { id: readerId ?? id, name, readerId };
});
export const publicCvBackgrounds = [
  ...catalogBackgrounds.filter(({ readerId }) => readerId),
  ...catalogBackgrounds.filter(({ readerId }) => !readerId),
];
const publicCvBackgroundIds = new Set(publicCvBackgrounds.map(({ id }) => id));

export const publicCvTextSize = { min: 90, max: 150, step: 10, initial: 100 } as const;

export function readPublicCvBackground(value: string | null): string {
  return value && publicCvBackgroundIds.has(value) ? value : "mist";
}

export function publicCvBackgroundStyle(background: string, dark: boolean): FrameStyle {
  const mode = dark ? "dark" : "light";
  if (Object.hasOwn(readerStyles, background)) return readerStyles[background as ReaderBackgroundId][mode];

  const palette: AppThemePreset[typeof mode] = resolveThemePreset(background)[mode];
  const primary = palette.primary;
  const accent = primary && "main" in primary ? primary.main : undefined;
  return {
    "--cv-bg": palette.background?.default,
    "--cv-paper": palette.background?.paper,
    "--cv-toolbar": palette.background?.surface,
    "--cv-ink": palette.text?.primary,
    "--cv-muted": palette.text?.secondary,
    "--cv-line": palette.divider,
    "--cv-accent": accent,
    "--cv-button": accent,
    "--cv-on-button": primary && "contrastText" in primary ? primary.contrastText : undefined,
  };
}

export function readPublicCvTextSize(value: string | null): number {
  const size = Number(value);
  const { min, max, step, initial } = publicCvTextSize;
  return size >= min && size <= max && (size - min) % step === 0 ? size : initial;
}
