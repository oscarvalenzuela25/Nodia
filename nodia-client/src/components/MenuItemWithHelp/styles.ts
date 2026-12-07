import { alpha, styled } from "@mui/material/styles";
import type { PopperProps } from "@mui/material/Popper";
import type { Theme } from "@mui/material/styles";

export const HelpMark = styled("span", {
  shouldForwardProp: (prop) => prop !== "active",
})<{ active: boolean }>(({ theme, active }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
  width: 44,
  height: 44,
  borderRadius: "50%",
  marginInlineStart: "auto",
  color: theme.palette.info.main,
  backgroundColor: active ? alpha(theme.palette.info.main, 0.12) : undefined,
  cursor: "help",
  pointerEvents: "auto",
}));

export const menuItemSx = {
  whiteSpace: "normal",
  overflowWrap: "anywhere",
} as const;

export const helpTooltipSx = (theme: Theme) => ({
  px: 1.5,
  py: 1,
  backgroundColor: theme.palette.grey[800],
  color: theme.palette.getContrastText(theme.palette.grey[800]),
  maxWidth: `min(280px, calc(100vw - ${theme.spacing(4)}))`,
  fontSize: theme.typography.pxToRem(15),
  lineHeight: 1.45,
  "& .MuiTooltip-arrow": { color: theme.palette.grey[800] },
});

export const sidePopperModifiers: PopperProps["modifiers"] = [{
  name: "flip",
  options: { fallbackPlacements: ["right-start", "bottom-start", "top-start"] },
}];

export const topPopperModifiers: PopperProps["modifiers"] = [{
  name: "flip",
  options: { fallbackPlacements: ["bottom"] },
}];
