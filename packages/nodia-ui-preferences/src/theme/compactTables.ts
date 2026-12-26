import { alpha, darken, lighten, type Theme } from "@mui/material/styles";

export function compactTableColors({ palette }: Theme) {
  const surface = palette.background.paper;
  const isDark = palette.mode === "dark";
  return {
    surface,
    header: isDark ? lighten(surface, 0.045) : darken(surface, 0.045),
    divider: palette.divider,
    group: alpha(palette.primary.main, isDark ? 0.15 : 0.09),
  };
}

export function compactTableFrame(theme: Theme) {
  const { surface, divider } = compactTableColors(theme);
  return {
    "--nodia-table-frame-border": "0",
    minWidth: 0,
    boxSizing: "border-box" as const,
    backgroundColor: surface,
    backgroundImage: "none",
    border: `1px solid ${divider}`,
    borderRadius: 0,
  };
}
