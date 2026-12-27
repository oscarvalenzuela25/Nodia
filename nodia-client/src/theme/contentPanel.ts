import type { Theme } from "@mui/material/styles";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";

export function contentPanel(theme: Theme) {
  return {
    minWidth: 0,
    boxSizing: "border-box" as const,
    backgroundColor: theme.palette.background.paper,
    backgroundImage: "none",
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: editorialBorderRadius,
    boxShadow: "none",
  };
}
