import { Box, Button, Tabs, Typography } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
export const WorkspaceAction = styled(Button)(({ theme }) => ({
  minHeight: 44,
  alignSelf: "flex-end",
  [theme.breakpoints.down("sm")]: { width: "100%" },
}));
export const WorkspaceStack = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  minWidth: 0,
}));
export const WorkspaceHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(2),
  flexWrap: "wrap",
  paddingBlock: theme.spacing(0, 2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
}));

export const WorkspaceTitle = styled(Typography)({
  "&&": {
    fontFamily: "var(--nodia-editorial-display)",
    fontWeight: 600,
    fontSize: "clamp(1.5rem, 1.2rem + 1vw, 2.25rem)",
    lineHeight: 1.1,
  },
  overflowWrap: "anywhere",
});

export const WorkspacePanelHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1, 2),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(2),
  "& > h2:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 4,
  },
  [theme.breakpoints.down("sm")]: {
    "& > button": { width: "100%", minHeight: 44 },
  },
}));

export const WorkspaceTabs = styled(Tabs)(({ theme }) => ({
  minWidth: 0,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& .MuiTab-root": { minHeight: 44 },
  "& .MuiTab-root.Mui-focusVisible": { outlineOffset: -3 },
  "& .MuiTab-root[aria-selected=true]": {
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
  },
  "& .MuiTab-root[aria-selected=true]:not(.Mui-disabled)": {
    color: theme.palette.text.primary,
  },
  "& .MuiTabs-indicator": {
    backgroundColor: "transparent",
    borderBlockEnd: `3px solid ${theme.palette.primary.main}`,
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
  },
}));
