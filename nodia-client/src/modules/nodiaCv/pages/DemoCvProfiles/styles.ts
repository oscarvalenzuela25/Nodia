import { Paper, Stack, Tabs, styled } from "@mui/material";

export const DemoPage = styled("section")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  width: "100%",
  minWidth: 0,
  maxWidth: "80rem",
  marginInline: "auto",
}));

export const DemoTabs = styled(Tabs)(({ theme }) => ({
  borderBottom: `1px solid ${theme.palette.divider}`,
  "& .MuiTab-root": { minHeight: 48, textTransform: "none", fontWeight: 650 },
  "& .MuiTabs-indicator": { borderBlockEnd: `2px solid ${theme.palette.primary.main}`, backgroundColor: "transparent" },
}));

export const ProfilesHeader = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
  [theme.breakpoints.up("sm")]: { flexDirection: "row", alignItems: "flex-start" },
}));

export const ProfileNotice = styled(Paper)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2),
  textAlign: "center",
  [theme.breakpoints.up("sm")]: { alignItems: "center", padding: theme.spacing(4) },
}));

export const profileAction = { minHeight: 44, width: { xs: "100%", sm: "auto" }, flexShrink: 0 };
