import { alpha, styled } from "@mui/material/styles";
import { Box, Typography } from "@mui/material";
import { circularProgressClasses } from "@mui/material/CircularProgress";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";
import { clientEditorialTypography } from "../../theme/editorialTypography";
import type { RouteLoaderVariant } from "./types";

export const LoaderContainer = styled(Box, {
  shouldForwardProp: (prop) => prop !== "variant",
})<{ variant: RouteLoaderVariant }>(({ theme, variant }) => {
  if (theme.editorial) {
    const fullscreen = variant === "fullscreen";
    const alignment = variant === "page" ? "flex-start" : "center";
    return {
      ...clientEditorialTypography,
      display: "flex",
      flex: fullscreen ? 1 : undefined,
      minWidth: 0,
      width: "100%",
      minHeight: fullscreen ? "min(55dvh, 28rem)" : "clamp(10rem, 35dvh, 21rem)",
      alignItems: alignment,
      justifyContent: alignment,
      padding: fullscreen ? theme.spacing(2) : theme.spacing(2, 0),
      borderBlockStart: fullscreen ? undefined : `1px solid ${theme.palette.divider}`,
      [`& .${circularProgressClasses.root}, & .${circularProgressClasses.circle}`]: {
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      },
    };
  }

  if (variant === "fullscreen") {
    return {
      minHeight: "100vh",
      width: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: theme.spacing(2),
      [theme.breakpoints.up("sm")]: { padding: theme.spacing(3) },
      [theme.breakpoints.up("md")]: { padding: theme.spacing(4) },
      backgroundColor: theme.palette.background.default,
      position: "relative",
    };
  }

  return {
    width: "100%",
    minHeight: 420,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  };
});

export const FullscreenBox = styled(Box, {
  shouldForwardProp: (prop) => prop !== "variant",
})<{ variant: RouteLoaderVariant }>(({ theme, variant }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(2.5),
  textAlign: "center",
  ...(theme.editorial && variant !== "section" && {
    flexDirection: "row", gap: theme.spacing(1.5), textAlign: "start", minWidth: 0,
  }),
}));

export const LoaderMessage = styled(Typography)(({ theme }) => ({
  fontSize: "0.875rem",
  fontWeight: 600,
  color: theme.palette.text.secondary,
  letterSpacing: "0.02em",
}));

export const AccessPanel = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.75),
  width: "100%",
  maxWidth: 424,
  boxSizing: "border-box",
  marginInline: "auto",
  padding: theme.spacing(1.5, 2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: typeof theme.shape.borderRadius === "number"
    ? theme.shape.borderRadius * 2
    : theme.shape.borderRadius,
  backgroundColor: theme.palette.background.paper,
  backgroundImage: `linear-gradient(110deg, ${alpha(theme.palette.primary.main, 0.1)}, transparent 80%)`,
  overflowWrap: "anywhere",
  ...(theme.editorial && {
    ...clientEditorialTypography,
    borderRadius: editorialBorderRadius,
    backgroundImage: "none",
  }),
}));

export const AccessIndicator = styled(Box)(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
  width: 48,
  height: 48,
  borderRadius: 12,
  color: theme.palette.primary.main,
  backgroundColor: alpha(theme.palette.primary.main, 0.09),
  "& > *": { gridArea: "1 / 1" },
  [`& .${circularProgressClasses.root}`]: {
    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
  },
}));
