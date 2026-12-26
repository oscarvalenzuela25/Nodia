import { styled, alpha } from "@mui/material/styles";
import { Box, Typography } from "@mui/material";

export const AlertsWrapper = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5),
}));

export const BannerCard = styled(Box, {
  shouldForwardProp: (prop) => prop !== "tone",
})<{ tone: "error" | "warning" | "info" | "success" }>(({ theme, tone }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
  minWidth: 0,
  padding: theme.spacing(1.5, 2),
  border: `1px solid ${theme.palette.divider}`,
  borderInlineStart: `3px solid ${theme.palette[tone].main}`,
  backgroundColor: alpha(theme.palette[tone].main, 0.06),
}));

export const BannerHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

export const TitleContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  minWidth: 0,
  overflowWrap: "anywhere",
  gap: theme.spacing(1),
  "& svg": { flexShrink: 0 },
}));

export const BannerTitle = styled(Typography)({
  fontWeight: 700,
  fontSize: "0.9375rem",
});

export const TimeBadge = styled("span")(({ theme }) => ({
  fontSize: "0.75rem",
  color: theme.palette.text.secondary,
}));

export const BannerContent = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
}));

export const MessageContainer = styled(Box)(({ theme }) => ({
  flex: 1,
  minWidth: "min(100%, 16rem)",
  [theme.breakpoints.down("sm")]: { flexBasis: "100%" },
}));

export const BannerMessage = styled(Typography)(({ theme }) => ({
  fontSize: "0.875rem",
  color: theme.palette.text.secondary,
  overflowWrap: "anywhere",
}));
