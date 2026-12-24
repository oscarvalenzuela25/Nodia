import { alpha, type Theme } from "@mui/material/styles";

export function overlayScrollbar(theme: Theme) {
  const base = theme.palette.mode === "dark" ? "#fff" : "#000";
  const thumb = alpha(base, 0.2);
  return {
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { borderRadius: 9999, backgroundColor: thumb },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(base, 0.35) },
  } as const;
}

export function overlayPaper(theme: Theme) {
  return {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: "0.15rem",
    backgroundColor: theme.palette.background.paper,
    backgroundImage: "none",
    boxShadow: theme.shadows[6],
    maxInlineSize: "calc(100vw - 32px)",
  } as const;
}

export function overlayOption(theme: Theme) {
  return {
    minBlockSize: 36,
    padding: theme.spacing(0.75, 1),
    borderRadius: "0.15rem",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    fontSize: theme.typography.pxToRem(14),
    lineHeight: 1.35,
    "&.Mui-focusVisible, &[data-focus-visible]": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
    "@media (pointer: coarse)": { minBlockSize: 44 },
  } as const;
}
