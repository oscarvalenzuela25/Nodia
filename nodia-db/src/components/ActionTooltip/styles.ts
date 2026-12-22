import { alpha, type Theme } from "@mui/material/styles";

export const tooltipSurface = (theme: Theme) => ({
  maxInlineSize: "min(18rem, calc(100vw - 24px))",
  padding: theme.spacing(0.5, 1),
  border: `1px solid ${alpha(theme.palette.text.primary, 0.32)}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.primary,
  boxShadow: theme.shadows[2],
  fontSize: theme.typography.pxToRem(12),
  lineHeight: 1.35,
  overflowWrap: "anywhere",
});
