import { styled, alpha } from "@mui/material/styles";
import { Box, Typography, FormControlLabel, Switch } from "@mui/material";
import { contentPanel } from "../../../../../../theme/contentPanel";

export const CardContainer = styled("article")(({ theme }) => ({
  ...contentPanel(theme),
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2),
  minWidth: 0,
  overflowWrap: "anywhere",
  "& .MuiButton-root": { minHeight: 44 },
}));

export const CardHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "start",
  gap: theme.spacing(1.5),
  flexWrap: "wrap",
  minWidth: 0,
}));

export const ProviderInfo = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "start",
  flex: "1 1 18rem",
  minWidth: 0,
  gap: theme.spacing(1),
}));

export const IconBox = styled("span")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  color: theme.palette.primary.main,
  paddingBlockStart: theme.spacing(0.5),
}));

export const TitleBox = styled(Box)({ minWidth: 0 });

export const ProviderName = styled("h2")({
  margin: 0,
  color: "inherit",
  fontFamily: "var(--nodia-editorial-display)",
  fontWeight: 600,
  fontSize: "clamp(1.5rem, 1.3rem + 0.6vw, 1.875rem)",
  lineHeight: 1.1,
  overflowWrap: "anywhere",
});

export const TagRow = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(0.5, 1.5),
}));

export const SubtitleTag = styled(Typography)(({ theme }) => ({
  fontSize: "0.8125rem",
  color: theme.palette.text.secondary,
}));

export const StatusPill = styled("span", {
  shouldForwardProp: (prop) => prop !== "statusType",
})<{ statusType: "healthy" | "expired" | "degraded" | "unconfigured" | "unverified" }>(({ theme, statusType }) => {
  const tone = statusType === "healthy" ? theme.palette.success.main
    : statusType === "expired" || statusType === "degraded" ? theme.palette.warning.main : theme.palette.text.secondary;
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.25, 0.75),
    border: `1px solid ${theme.palette.divider}`,
    fontSize: "0.8125rem",
    fontWeight: 600,
    "&::before": {
      content: '""',
      width: 7,
      height: 7,
      flexShrink: 0,
      borderRadius: "50%",
      backgroundColor: tone,
    },
  };
});

export const MetricsGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))",
  gap: theme.spacing(1.5, 2),
  paddingBlock: theme.spacing(1),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
}));

export const MetricBlock = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.5),
  minWidth: 0,
}));

export const MetricLabel = styled(Typography)(({ theme }) => ({
  fontSize: "0.75rem",
  color: theme.palette.text.secondary,
}));

export const MetricValue = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
  fontSize: "0.875rem",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  "& svg": { flexShrink: 0 },
}));

export const FeatureSection = styled(Box)({ minWidth: 0 });

export const CodeBadge = styled("span")(({ theme }) => ({
  fontFamily: "monospace",
  fontSize: "0.75rem",
  color: theme.palette.text.primary,
  maxWidth: "100%",
  overflowWrap: "anywhere",
}));

export const ModeStatus = styled("span", {
  shouldForwardProp: (prop) => prop !== "tone",
})<{ tone: "success" | "error" | "warning" | "neutral" }>(({ theme, tone }) => {
  const accent = tone === "neutral" ? theme.palette.text.secondary : theme.palette[tone].main;
  return {
    ...theme.typography.caption,
    fontWeight: 600,
    padding: theme.spacing(0.25, 0.75),
    border: `1px solid ${alpha(accent, 0.45)}`,
    color: theme.palette.text.primary,
  };
});

export const CardActionsRow = styled(Box)({ minWidth: 0 });

export const SecondaryActionsGroup = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > button": { width: "100%" },
  },
}));

export const ModesPanelsRow = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
  gap: theme.spacing(2),
}));

export const ModePanelCard = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignContent: "start",
  gap: theme.spacing(1),
  minWidth: 0,
}));

export const ModePanelHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

export const ModePanelBody = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(0.75),
}));

export const SwitchWrapper = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  padding: theme.spacing(0.25, 1.5),
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: alpha(theme.palette.background.paper, 0.45),
}));

export const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  width: "100%",
  minWidth: 0,
  justifyContent: "space-between",
  gap: theme.spacing(1),
  "& .MuiFormControlLabel-label": { fontWeight: 600, fontSize: "0.875rem" },
  "& .MuiSwitch-root": { flexShrink: 0, minHeight: 44 },
}));

export const StyledSwitch = styled(Switch)(({ theme }) => ({
  "& .MuiSwitch-switchBase.Mui-checked": { color: theme.palette.success.main },
  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { backgroundColor: theme.palette.success.main },
}));
