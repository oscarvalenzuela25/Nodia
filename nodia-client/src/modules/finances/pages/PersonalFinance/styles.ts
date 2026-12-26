import { Box, Tabs, Typography } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";

export const PageStack = styled(Box)(({ theme }) => ({
  ...clientEditorialTypography,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  minWidth: 0,
}));
export const PageHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  paddingBlockEnd: theme.spacing(2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.up("md")]: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
}));
export const PageTitle = styled(Typography)({
  "&&": { fontFamily: "var(--nodia-editorial-display)", fontSize: "clamp(2rem, 1.5rem + 2vw, 3.5rem)", fontWeight: 600, lineHeight: 1.08 },
  overflowWrap: "anywhere",
});
export const OwnerControl = styled(Box)(({ theme }) => ({
  minWidth: 0,
  width: "100%",
  maxWidth: "28rem",
  [theme.breakpoints.up("md")]: {
    flex: "0 1 28rem",
  },
}));

export const FinanceTabs = styled(Tabs)(({ theme }) => ({
  minWidth: 0,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& .MuiTab-root": {
    minHeight: 44,
    "&.Mui-focusVisible": { outlineOffset: -3 },
  },
  "& .MuiTabs-scrollButtons": { width: 44 },
  "& .MuiTab-root[aria-selected=true]": {
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
  },
  "& .MuiTab-root[aria-selected=true]:not(.Mui-disabled)": {
    color: theme.palette.text.primary,
  },
  "& .MuiTabs-indicator": {
    backgroundColor: "transparent",
    borderBlockEnd: `3px solid ${theme.palette.primary.main}`,
    borderRadius: 0,
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  },
}));
