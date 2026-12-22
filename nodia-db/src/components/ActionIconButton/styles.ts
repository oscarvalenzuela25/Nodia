import type { Theme } from "@mui/material/styles";

export const iconActionStyle = (theme: Theme) => ({
  borderRadius: "0.15rem",
  "& > .MuiSvgIcon-root": { fontSize: theme.typography.pxToRem(20) },
  "&.Mui-focusVisible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
  "&.Mui-focusVisible .MuiTouchRipple-root": { visibility: "hidden" },
  "@media (forced-colors: active)": {
    "&.Mui-focusVisible": { outlineColor: "Highlight" },
  },
});
