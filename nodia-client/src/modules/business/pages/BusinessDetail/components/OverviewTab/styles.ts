import { Box, TableContainer, Typography } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export const Indicator = styled("section")(({ theme }) => ({
  minWidth: 0,
  height: "100%",
  paddingBlock: theme.spacing(1.5),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(0.75),
  borderTop: `1px solid ${theme.palette.divider}`,
}));

export const OverviewHeading = styled("h2")(({ theme }) => ({
  margin: 0,
  color: theme.palette.text.primary,
  fontFamily: "var(--nodia-editorial-display, inherit)",
  fontWeight: 600,
  fontSize: "clamp(1.375rem, 1.2rem + .6vw, 1.75rem)",
  lineHeight: 1.15,
  overflowWrap: "anywhere",
}));

export const OverviewHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "center",
  minWidth: 0,
  gap: theme.spacing(1),
  "& > .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& > .MuiButton-root": { width: "100%" } },
}));

export const IndicatorValue = styled(Box)(({ theme }) => ({
  ...theme.typography.h4,
  color: theme.palette.text.primary,
  fontVariantNumeric: "tabular-nums",
  lineHeight: 1.1,
  fontWeight: 600,
  marginBlock: theme.spacing(0.5),
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const OverviewPanel = styled("section")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  minWidth: 0,
  paddingTop: theme.spacing(1.5),
  borderTop: `1px solid ${theme.palette.divider}`,
}));

export const OverviewCaption = styled(Typography)(({ theme }) => ({
  ...theme.typography.body2,
  color: theme.palette.text.secondary,
  overflowWrap: "anywhere",
}));

export const OverviewInvoiceScroll = styled(TableContainer)(({ theme }) => {
  const thumb = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  return {
    maxWidth: "100%",
    overflowX: "auto",
    scrollbarWidth: "thin",
    scrollbarColor: `${alpha(thumb, 0.2)} transparent`,
    "&::-webkit-scrollbar": { height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-thumb": {
      backgroundColor: alpha(thumb, 0.2),
      borderRadius: 9999,
      "&:hover": { backgroundColor: alpha(thumb, 0.35) },
    },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "& .MuiTableCell-root": { borderColor: theme.palette.divider },
    "& .MuiTableCell-head": {
      color: theme.palette.text.primary,
      backgroundColor: theme.palette.background.default,
      fontWeight: 600,
      whiteSpace: "nowrap",
    },
  };
});
