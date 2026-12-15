import { alpha, type Theme } from "@mui/material/styles";

export const versionActionPanel = (theme: Theme) => ({
  p: 1.5,
  gap: 1,
  flexWrap: "wrap",
  border: 1,
  borderColor: "divider",
  borderRadius: 2,
  bgcolor: alpha(theme.palette.primary.main, theme.palette.action.hoverOpacity),
});

export const versionPanelButton = {
  minHeight: 44,
  width: { xs: "100%", sm: "auto" },
  px: 2,
  borderRadius: 2,
  fontWeight: 650,
};
