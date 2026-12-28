import { Box, Paper } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { contentPanel } from "../../../../theme/contentPanel";
export const OverviewStack = styled(Box)(({ theme }) => ({
  containerName: "rental-cash",
  containerType: "inline-size",
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  gap: theme.spacing(3),
  [theme.breakpoints.down("sm")]: {
    "& .MuiButton-root": { minHeight: 44 },
  },
}));

export const DashboardGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0,1fr)",
  gap: theme.spacing(3, 2),
  alignItems: "start",
  "@container rental-cash (min-width: 48rem)": {
    gridTemplateColumns: "repeat(2,minmax(0,1fr))",
  },
}));

export const DashboardPanel = styled("section")(({ theme }) => ({
  ...contentPanel(theme),
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  padding: theme.spacing(2),
  "& h2": {
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "clamp(1.5rem, 1.25rem + .75vw, 2rem)",
    lineHeight: 1.15,
  },
}));

export const MetricGrid = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2,minmax(0,1fr))",
  gap: theme.spacing(1.5, 2),
  margin: 0,
}));

export const MetricItem = styled("div")(({ theme }) => ({
  minWidth: 0,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(1.5),
  overflowWrap: "anywhere",
  "& > dd": {
    margin: 0,
    fontWeight: theme.typography.fontWeightBold,
    fontVariantNumeric: "tabular-nums",
  },
  "&[data-emphasized]": {
    gridColumn: "1 / -1",
    border: 0,
    paddingBlock: theme.spacing(0.5, 1),
    "& > dd": {
      ...theme.typography.h4,
      fontWeight: theme.typography.fontWeightBold,
    },
  },
}));

export const MetricsPlaceholder = styled("div")(({ theme }) => ({
  "& :is(dt, dd)": {
    position: "relative",
    visibility: "hidden",
    "&::before": {
      content: '""',
      position: "absolute",
      insetInlineStart: 0,
      insetBlockStart: "15%",
      width: "min(95%, 8rem)",
      height: "70%",
      visibility: "visible",
      backgroundColor: alpha(theme.palette.text.secondary, 0.16),
    },
  },
}));

export const MetricActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  [theme.breakpoints.down("sm")]: {
    "& > button": { width: "100%" },
  },
}));

export const MetricCard = styled(Paper)(({ theme }) => ({
  ...contentPanel(theme),
  padding: theme.spacing(2),
  overflowWrap: "anywhere",
  "& .MuiTypography-h5": {
    marginBlockStart: theme.spacing(0.5),
    fontWeight: theme.typography.fontWeightBold,
    fontVariantNumeric: "tabular-nums",
  },
}));
export const PeriodFilters = styled("form")(({ theme }) => ({
  minWidth: 0,
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(2, 1.5),
  paddingBlock: theme.spacing(1),
  "& > :is(.MuiAlert-root, button)": { gridColumn: "1 / -1" },
  "& > button": { justifySelf: "start" },
  [theme.breakpoints.down("sm")]: {
    "& > button": { width: "100%" },
  },
}));
