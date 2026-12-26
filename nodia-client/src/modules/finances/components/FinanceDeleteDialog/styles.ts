import type { SxProps, Theme } from "@mui/material/styles";

export const mobileToastSpacing: SxProps<Theme> = (theme) => ({
  "& .MuiDialog-container": {
    boxSizing: "border-box",
    paddingBlockStart: `calc(${theme.spacing(14)} + env(safe-area-inset-top, 0px))`,
  },
  "& .MuiDialog-paper": {
    maxHeight: `calc(100% - ${theme.spacing(4)})`,
  },
});
