import type { Theme } from "@mui/material/styles";
import { compactTableFrame } from "@nodia/ui-preferences/theme";

export const pageNavigation = {
  alignItems: "center",
  justifyContent: "flex-end",
  gap: 1,
  flexWrap: "wrap",
};

export const navigationTouchTarget = { minWidth: 44, minHeight: 44 };

export const cvTableFrame = (theme: Theme) => ({
  ...compactTableFrame(theme),
  "& > nav": { paddingInline: theme.spacing(1.5) },
});
