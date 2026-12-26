import { Box, Stack, Tabs, styled } from "@mui/material";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";

export const CvWorkspace = styled("section")(({ theme }) => ({
  ...clientEditorialTypography,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  width: "100%",
  minWidth: 0,
  maxWidth: "80rem",
  marginInline: "auto",
  "& :is(h2, h3).MuiTypography-root": {
    fontFamily: "var(--nodia-editorial-display)",
    fontWeight: 600,
  },
}));

export const CvWorkspaceHeader = styled("header")(({ theme }) => ({
  display: "grid",
  alignItems: "start",
  gap: theme.spacing(0.75, 3),
  paddingBlockEnd: theme.spacing(1.5),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& p": { maxWidth: "60ch" },
  [theme.breakpoints.up("md")]: { gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)" },
}));

export const CvWorkspaceTabs = styled(Tabs)(({ theme }) => ({
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& .MuiTab-root": { minHeight: 48, textTransform: "none", fontWeight: 600 },
  "& .MuiTabs-indicator": { height: 2, backgroundColor: theme.palette.primary.main },
}));

export const CvProfilesHeadingRow = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  gap: theme.spacing(1.5, 2),
  [theme.breakpoints.up("sm")]: { flexDirection: "row", alignItems: "center" },
}));

export const CvWorkspacePanel = styled(Box)(({ theme }) => ({
  minWidth: 0,
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 4 },
}));
