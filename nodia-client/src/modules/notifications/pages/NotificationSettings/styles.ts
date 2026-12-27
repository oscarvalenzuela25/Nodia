import { Box, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { CatalogSurface } from "../../../generalSettings/catalogStyles";
import { contentPanel } from "../../../../theme/contentPanel";

export const SettingsLayout = styled(CatalogSurface)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3),
  alignContent: "start",
  maxWidth: "50rem",
}));

export const SettingsSection = styled("section")(({ theme }) => ({
  ...contentPanel(theme),
  display: "grid",
  gap: theme.spacing(1),
  padding: theme.spacing(2),
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5) },
}));

export const SectionHeading = styled("h2")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  margin: 0,
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.5rem, 1.34rem + 0.65vw, 1.875rem)",
  lineHeight: 1.15,
  fontWeight: 600,
  overflowWrap: "anywhere",
  "& > svg": { color: theme.palette.primary.main, fontSize: 20, flexShrink: 0 },
}));

export const SectionContent = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  gap: theme.spacing(1.5),
  "& .MuiTypography-root": { maxWidth: "60ch", overflowWrap: "anywhere" },
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)",
    gap: theme.spacing(2),
  },
}));

export const StatusLabel = styled(Typography)(({ theme }) => ({
  display: "flex",
  alignItems: "baseline",
  gap: theme.spacing(1),
  color: theme.palette.text.primary,
  fontWeight: 650,
  marginBlockEnd: theme.spacing(0.5),
  "&::before": {
    content: '""',
    flex: "0 0 0.5em",
    height: "0.5em",
    borderRadius: "50%",
    backgroundColor: theme.palette.text.secondary,
  },
  '&[data-tone="success"]::before': { backgroundColor: theme.palette.success.main },
  '&[data-tone="warning"]::before': { backgroundColor: theme.palette.warning.main },
}));

export const SectionActions = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  "&:empty": { display: "none" },
  "& .MuiButton-root": { minHeight: 44, whiteSpace: "normal" },
  [theme.breakpoints.down("sm")]: { "& .MuiButton-root": { width: "100%" } },
  [theme.breakpoints.up("md")]: { justifyContent: "flex-end" },
}));
