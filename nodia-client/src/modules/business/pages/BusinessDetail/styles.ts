import { styled, alpha } from "@mui/material/styles";
import { Box, Card, Typography, Tabs as MuiTabs, Tab as MuiTab } from "@mui/material";

export const DetailContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  width: "100%",
  minWidth: 0,
  margin: "0 auto",
}));

export const StyledTabs = styled(MuiTabs)(({ theme }) => ({
  minHeight: 48,
  "& .MuiTabs-indicator": {
    height: 3,
    borderRadius: "3px 3px 0 0",
    backgroundColor: "transparent",
    borderBlockEnd: `3px solid ${theme.palette.primary.main}`,
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  },
}));

export const StyledTab = styled(MuiTab)(({ theme }) => ({
  minHeight: 48,
  textTransform: "none",
  fontWeight: 600,
  fontSize: "0.875rem",
  padding: theme.spacing(1, 2),
  color: theme.palette.text.secondary,
  gap: theme.spacing(1),
  "&.Mui-focusVisible": { outlineOffset: -3 },
  transition: theme.transitions.create(["color", "background-color"], {
    duration: theme.transitions.duration.shorter,
  }),
  "&[aria-selected=true]": {
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
    "&:not(.Mui-disabled)": { color: theme.palette.text.primary },
  },
  "&:hover": {
    backgroundColor: alpha(theme.palette.primary.main, 0.06),
  },
}));

export const MarketTabs = styled(StyledTabs)(({ theme }) => ({
  paddingInline: theme.spacing(2),
  borderTop: `1px solid ${theme.palette.divider}`,
}));

export const StatusDot = styled("span", {
  shouldForwardProp: (prop) => prop !== "active",
})<{ active: boolean }>(({ theme, active }) => ({
  display: "inline-block",
  width: 7,
  height: 7,
  borderRadius: "50%",
  backgroundColor: active
    ? theme.palette.success.main
    : theme.palette.error.main,
  boxShadow: active
    ? `0 0 6px ${theme.palette.success.main}`
    : `0 0 6px ${theme.palette.error.main}`,
}));

export const StockDot = styled("span", {
  shouldForwardProp: (prop) => prop !== "status",
})<{ status: "normal" | "low" | "out" }>(({ theme, status }) => {
  const color =
    status === "normal"
      ? theme.palette.success.main
      : status === "low"
      ? theme.palette.warning.main
      : theme.palette.error.main;

  return {
    display: "inline-block",
    width: 7,
    height: 7,
    borderRadius: "50%",
    backgroundColor: color,
    boxShadow: `0 0 6px ${color}`,
  };
});

// KPI Cards for Overview
export const KpiCard = styled(Card)(({ theme }) => ({
  padding: theme.spacing(2.5),
  minWidth: 0,
  [theme.breakpoints.down("sm")]: { padding: theme.spacing(1.5) },
  borderRadius: 14,
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: "none",
  backgroundColor: theme.palette.background.paper,
  backgroundImage: `linear-gradient(${alpha(theme.palette.primary.main, 0.05)}, transparent 80px)`,
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  height: "100%",
}));

export const KpiTop = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: theme.spacing(1),
}));

export const KpiLabel = styled(Typography)(({ theme }) => ({
  fontSize: "0.75rem",
  fontWeight: 700,
  letterSpacing: "0.06em",
  color: theme.palette.text.secondary,
  textTransform: "uppercase",
}));

export const KpiTitle = styled(Typography)(({ theme }) => ({
  fontSize: "1.25rem",
  [theme.breakpoints.down("sm")]: { fontSize: "1.125rem" },
  fontWeight: 600,
  lineHeight: 1.4,
  color: theme.palette.text.primary,
  marginBottom: theme.spacing(0.5),
}));

export const KpiValue = styled(Box)(({ theme }) => ({
  ...theme.typography.h4,
  fontWeight: 700,
  color: theme.palette.text.primary,
  fontVariantNumeric: "tabular-nums",
  display: "flex",
  alignItems: "baseline",
  gap: theme.spacing(1),
  margin: theme.spacing(0.5, 0),
}));

export const KpiFooter = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  paddingTop: theme.spacing(1.5),
  borderTop: `1px solid ${theme.palette.divider}`,
  marginTop: theme.spacing(2),
  ...theme.typography.caption,
  color: theme.palette.text.secondary,
}));

// Section and Widget Cards
export const SectionCard = styled(Card)(({ theme }) => ({
  padding: theme.spacing(3),
  minWidth: 0,
  overflowWrap: "anywhere",
  [theme.breakpoints.down("sm")]: { padding: theme.spacing(1.5) },
  borderRadius: 14,
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: "none",
  backgroundColor: theme.palette.background.paper,
  backgroundImage: "none",
}));

export const SectionHeader = styled(Box)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: { "& > button": { width: "100%", minHeight: 44 } },
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: theme.spacing(2.5),
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
}));

export const SectionTitle = styled(Box)(({ theme }) => ({
  ...theme.typography.h6,
  fontSize: "1.25rem",
  [theme.breakpoints.down("sm")]: { fontSize: "1.125rem" },
  fontWeight: 600,
  color: theme.palette.text.primary,
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
}));

export const ScrollablePanelContent = styled(Box)(({ theme }) => {
  const isDark = theme.palette.mode === "dark";
  const thumbColor = isDark
    ? alpha("#ffffff", 0.2)
    : alpha("#000000", 0.2);
  const thumbHoverColor = isDark
    ? alpha("#ffffff", 0.35)
    : alpha("#000000", 0.35);

  return {
    maxHeight: 490,
    overflowY: "auto",
    overflowX: "hidden",
    scrollbarWidth: "thin",
    scrollbarColor: `${thumbColor} transparent`,
    "&::-webkit-scrollbar": {
      width: 6,
      height: 6,
    },
    "&::-webkit-scrollbar-track": {
      background: "transparent !important",
    },
    "&::-webkit-scrollbar-thumb": {
      borderRadius: 9999,
      backgroundColor: thumbColor,
      "&:hover": {
        backgroundColor: thumbHoverColor,
      },
    },
    "&::-webkit-scrollbar-button": {
      display: "none !important",
      width: 0,
      height: 0,
    },
  };
});

// Dropzone for Bulk Import
export const DropzoneBox = styled(Box)(({ theme }) => {
  const isDark = theme.palette.mode === "dark";

  return {
    padding: theme.spacing(4, 2),
    minWidth: 0,
    overflowWrap: "anywhere",
    [theme.breakpoints.down("sm")]: { padding: theme.spacing(3, 1.5) },
    borderRadius: 12,
    border: `2px dashed ${theme.palette.divider}`,
    backgroundColor: isDark ? "rgba(255, 255, 255, 0.02)" : "#fafafa",
    textAlign: "center",
    cursor: "pointer",
    transition: "border-color 0.2s, background-color 0.2s",
    "&:hover": {
      borderColor: theme.palette.primary.main,
      backgroundColor: isDark
        ? alpha(theme.palette.primary.main, 0.04)
        : alpha(theme.palette.primary.main, 0.02),
    },
  };
});

export const ErrorBadge = styled(Box)(({ theme }) => ({
  width: 12,
  height: 12,
  borderRadius: "50%",
  backgroundColor: theme.palette.error.main,
  boxShadow: `0 0 8px ${theme.palette.error.main}`,
  flexShrink: 0,
}));

export const ValidBadge = styled(Box)(({ theme }) => ({
  width: 12,
  height: 12,
  borderRadius: "50%",
  backgroundColor: theme.palette.success.main,
  boxShadow: `0 0 8px ${theme.palette.success.main}`,
  flexShrink: 0,
}));
