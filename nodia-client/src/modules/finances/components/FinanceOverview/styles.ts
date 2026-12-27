import { Box, Typography } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { contentPanel } from "../../../../theme/contentPanel";

export const OverviewStack = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  minWidth: 0,
}));

export const OverviewContent = styled(OverviewStack)({
  containerName: "finance-overview",
  containerType: "inline-size",
});

export const MetricGrid = styled("div")(({ theme }) => ({
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  rowGap: theme.spacing(3),
  columnGap: theme.spacing(2),
  "@container finance-overview (min-width: 46rem)": {
    gridTemplateColumns: "minmax(0, 5fr) minmax(0, 4fr)",
  },
}));

export const MetricPanel = styled("section")(({ theme }) => ({
  ...contentPanel(theme),
  containerName: "finance-metrics",
  containerType: "inline-size",
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1.25),
  minWidth: 0,
  padding: theme.spacing(2),
}));

export const MetricLoading = styled("div")(({ theme }) => ({
  "& :is(h2, p, dt, dd, li)": {
    position: "relative",
    visibility: "hidden",
    "&::before": {
      position: "absolute",
      content: '""',
      insetInlineStart: 0,
      insetBlockStart: "15%",
      width: "min(95%, 12rem)",
      height: "70%",
      backgroundColor: alpha(theme.palette.text.secondary, 0.16),
      visibility: "visible",
    },
  },
}));

export const PanelHeading = styled(Typography)({
  "&&": { fontFamily: "var(--nodia-editorial-display)", fontWeight: 600, fontSize: "clamp(1.5rem, 1.2rem + .9vw, 2.125rem)", lineHeight: 1.1 },
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 3 },
});

export const MetricList = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5, 2),
  margin: theme.spacing(0.5, 0),
  "@container finance-metrics (min-width: 24rem)": {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
}));

export const MetricPair = styled("div")(({ theme }) => ({
  minWidth: 0,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(1.5),
}));

export const MetricLabel = styled("dt")(({ theme }) => ({
  ...theme.typography.body2,
  color: theme.palette.text.secondary,
}));

export const MetricValue = styled("dd")(({ theme }) => ({
  ...theme.typography.h6,
  margin: 0,
  fontWeight: theme.typography.fontWeightBold,
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
}));

export const MetricHighlight = styled("div")(({ theme }) => ({
  gridColumn: "1 / -1",
  "& > dd": {
    ...theme.typography.h4,
    fontWeight: theme.typography.fontWeightBold,
  },
  "@container finance-overview (max-width: 28rem)": {
    "& > dd": { fontSize: "1.5rem" },
  },
}));

export const CountsRow = styled("ul")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  listStyle: "none",
  margin: 0,
  padding: 0,
  fontSize: theme.typography.body2.fontSize,
  fontVariantNumeric: "tabular-nums",
  color: theme.palette.text.secondary,
  "& > li": { paddingInlineEnd: theme.spacing(1), overflowWrap: "anywhere" },
  "& > li:not(:last-child)": { borderInlineEnd: `1px solid ${theme.palette.divider}` },
}));
