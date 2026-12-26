import {
  Dialog,
  DialogContent,
  DialogActions,
  Box,
} from "@mui/material";
import { styled, alpha } from "@mui/material/styles";
import { clientEditorialTypography } from "../../theme/editorialTypography";
import type { BaseModalSize } from "./types";

const sizeWidthMap: Record<BaseModalSize, number> = {
  xs: 400,
  sm: 500,
  md: 640,
  lg: 800,
  xl: 1024,
};

export const StyledDialog = styled(Dialog, {
  shouldForwardProp: (prop) => prop !== "modalSize",
})<{ modalSize?: BaseModalSize }>(({ theme, modalSize = "sm" }) => {
  const targetWidth = sizeWidthMap[modalSize] ?? 500;
  const borderColor = theme.palette.border?.default ?? theme.palette.divider;
  const shadowOutline = theme.editorial ? "" : `, 0 0 0 1px ${borderColor}`;

  return {
    [theme.breakpoints.down("sm")]: {
      "& .MuiDialog-container": {
        height: "calc(100% - var(--nodia-keyboard-inset, 0px))",
      },
    },
    "& .MuiDialog-paper": {
      ...(theme.editorial && clientEditorialTypography),
      width: "100%",
      maxWidth: `min(${targetWidth}px, calc(100vw - 32px))`,
      borderRadius: theme.editorial ? undefined :
        typeof theme.shape.borderRadius === "number"
          ? theme.shape.borderRadius * 2
          : 16,
      backgroundColor: theme.palette.background.paper,
      backgroundImage: "none",
      boxShadow:
        theme.palette.mode === "dark"
          ? `0 24px 48px -12px ${alpha(
              theme.palette.common.black,
              0.7
            )}${shadowOutline}`
          : `0 20px 40px -12px ${alpha(
              theme.palette.primary.main,
              0.15
            )}${shadowOutline}`,
      overflow: "hidden",
      [theme.breakpoints.down("sm")]: {
        margin: theme.spacing(2),
        maxHeight: "calc(100dvh - var(--nodia-keyboard-inset, 0px) - 32px)",
      },
      transition: theme.transitions.create(["box-shadow", "transform"], {
        duration: theme.transitions.duration.shorter,
      }),
    },
    "& .MuiBackdrop-root": {
      backgroundColor: alpha(
        theme.palette.common.black,
        theme.palette.mode === "dark" ? 0.7 : 0.4
      ),
      backdropFilter: "blur(4px)",
    },
  };
});

export const ModalHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  padding: theme.spacing(2, 2, 1.5, 2),
  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(2.5, 3, 1.5, 3),
  },
  gap: theme.spacing(2),
  ...(theme.editorial
    ? { flexShrink: 0 }
    : { backgroundImage: `linear-gradient(115deg, ${alpha(theme.palette.primary.main, 0.07)}, transparent 75%)` }),
  boxShadow: `inset 0 -1px ${theme.palette.divider}`,
}));

export const HeaderContent = styled(Box)({
  display: "flex",
  flexDirection: "column",
  gap: "4px",
  flex: 1,
  minWidth: 0,
});

export const ModalTitle = styled("h2")(({ theme }) => ({
  ...theme.typography.h6,
  margin: 0,
  overflowWrap: "anywhere",
  fontWeight: 700,
  color: theme.palette.text.primary,
  lineHeight: 1.3,
  letterSpacing: "-0.01em",
  ...(theme.editorial && {
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "1.5rem",
    fontWeight: 600,
  }),
}));

export const ModalSubtitle = styled("p")(({ theme }) => ({
  ...theme.typography.body2,
  margin: 0,
  overflowWrap: "anywhere",
  color: theme.palette.text.secondary,
  lineHeight: 1.5,
}));

export const ModalContent = styled(DialogContent)(({ theme }) => {
  const isDark = theme.palette.mode === "dark";
  const thumbColor = isDark
    ? alpha("#ffffff", 0.2)
    : alpha("#000000", 0.2);
  const thumbHoverColor = isDark
    ? alpha("#ffffff", 0.35)
    : alpha("#000000", 0.35);

  return {
    padding: theme.spacing(2, 2),
    [theme.breakpoints.up("sm")]: {
      padding: theme.spacing(2, 3),
    },
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(2.5),
    overflowY: "auto",
    ...(theme.editorial && { minHeight: 0, scrollPaddingBlock: theme.spacing(2) }),
    scrollbarWidth: "thin",
    scrollbarColor: `${thumbColor} transparent`,
    "&::-webkit-scrollbar": {
      width: "6px",
      height: "6px",
    },
    "&::-webkit-scrollbar-track": {
      background: "transparent !important",
    },
    "&::-webkit-scrollbar-thumb": {
      backgroundColor: thumbColor,
      borderRadius: "9999px",
      border: "none",
      "&:hover": {
        backgroundColor: thumbHoverColor,
      },
    },
    "&::-webkit-scrollbar-button": {
      display: "none !important",
      width: 0,
      height: 0,
    },
    "&::-webkit-scrollbar-corner": {
      background: "transparent !important",
    },
  };
});

export const ModalActions = styled(DialogActions)(({ theme }) => ({
  padding: theme.spacing(2, 2, 2, 2),
  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(2, 3, 2.5, 3),
  },
  display: "flex",
  justifyContent: "flex-end",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
  ...(theme.editorial
    ? { flexShrink: 0 }
    : { backgroundColor: alpha(theme.palette.text.primary, 0.025) }),
  boxShadow: `inset 0 1px ${theme.palette.divider}`,
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column-reverse",
    alignItems: "stretch",
    "& .MuiButton-root": { minHeight: 44 },
    "& > .MuiButton-root": { width: "100%", marginLeft: 0 },
  },
}));
