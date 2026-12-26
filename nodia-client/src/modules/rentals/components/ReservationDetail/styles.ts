import { alpha, styled, type Theme } from "@mui/material/styles";

export const DetailList = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3),
  overflowWrap: "anywhere",
}));

export const DetailPanel = styled("section")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  minWidth: 0,
  gap: theme.spacing(1),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(1.5),
}));

export const DetailSummary = styled(DetailPanel)({
  borderBlockStart: 0,
  paddingBlockStart: 0,
});

export const DetailPanels = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
}));

export const SummaryTags = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

export const DetailGrid = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(12rem, 100%), 1fr))",
  gap: theme.spacing(1, 2),
  margin: 0,
  "& dt": {
    ...theme.typography.body2,
    color: theme.palette.text.secondary,
  },
  "& dd": {
    ...theme.typography.body2,
    margin: 0,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "pre-wrap",
  },
}));

export const SummaryFacts = styled(DetailGrid)(({ theme }) => ({
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  alignItems: "start",
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))",
  },
  "& [data-reservation-balance] dd": {
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "1.5rem",
    lineHeight: 1.1,
  },
}));

export const DetailHeading = styled("h3")(({ theme }) => ({
  ...theme.typography.subtitle1,
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "1.25rem",
  fontWeight: 600,
  lineHeight: 1.2,
  margin: 0,
}));

export const DetailActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  paddingBlockStart: theme.spacing(1.5),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.down("sm")]: {
    "& > button": { width: "100%", minHeight: 44 },
  },
}));

export const DetailSkeleton = styled("div")(({ theme }) => ({
  minHeight: 150,
  backgroundColor: alpha(theme.palette.text.primary, 0.08),
}));

export const detailFeedbackStyles = (theme: Theme) => ({
  [theme.breakpoints.down("sm")]: {
    '[data-sileo-toast][data-state="success"]:not(:has([data-sileo-button]))': {
      pointerEvents: "none",
      "& [data-sileo-content]": { pointerEvents: "none" },
    },
  },
});
