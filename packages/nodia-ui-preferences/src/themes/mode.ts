export type ThemeType = "light" | "dark";

export function normalizeThemeType(value: unknown): ThemeType {
  return value === "light" ? "light" : "dark";
}
