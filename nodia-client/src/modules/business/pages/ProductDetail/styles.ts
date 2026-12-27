import { styled } from "@mui/material/styles";
import { contentPanel } from "../../../../theme/contentPanel";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";

export const DetailLayout = styled("div")(({ theme }) => ({
  ...clientEditorialTypography,
  display: "grid",
  rowGap: theme.spacing(3),
  gridTemplateColumns: "minmax(0, 1fr)",
  fontFamily: "var(--nodia-editorial-body)",
  minWidth: 0,
  paddingBottom: theme.spacing(2),
}));

export const Header = styled("header")(({ theme }) => ({
  display: "grid",
  alignItems: "end",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
}));

export const DetailTitle = styled("h1")(({ theme }) => ({
  margin: 0,
  fontFamily: "var(--nodia-editorial-display)",
  fontWeight: 600,
  fontSize: "clamp(2.05rem, 1.55rem + 1.8vw, 3.25rem)",
  lineHeight: 1.05,
  letterSpacing: "-0.02em",
  overflowWrap: "anywhere",
  width: "fit-content",
  maxWidth: "100%",
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 4 },
}));

export const HeaderActions = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  "& > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    "& > .MuiButton-root": { flex: 1 },
  },
}));

export const SummaryGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3, 2),
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 7fr) minmax(0, 5fr)",
  },
}));

export const Panel = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  ...contentPanel(theme),
  padding: theme.spacing(1.5, 2),
}));

export const DetailSectionTitle = styled("h2")({
  margin: 0,
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.375rem, 1.2rem + .6vw, 1.75rem)",
  lineHeight: 1.15,
  fontWeight: 600,
  overflowWrap: "anywhere",
});

export const HeaderFacts = styled("dl")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  gap: theme.spacing(0.75, 3),
  margin: theme.spacing(1, 0, 0),
  "& dt": { marginBlockEnd: theme.spacing(0.25) },
  "& dd": { margin: 0 },
}));

export const FactList = styled("dl")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.75, 2),
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  margin: 0,
  "& > div": {
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    paddingBlockStart: theme.spacing(1),
  },
}));

export const Fact = styled("div")({
  minWidth: 0,
  overflowWrap: "anywhere",
  "& dd": { margin: 0 },
});

export const DraftActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  "& button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& button": { flexGrow: 1 } },
}));

export const detailErrorAlertSx = {
  minWidth: 0,
  flexWrap: { xs: "wrap", sm: "nowrap" },
  "& .MuiAlert-message": { minWidth: 0, overflowWrap: "anywhere" },
  "& .MuiAlert-action": {
    p: 0,
    ml: { xs: 0, sm: "auto" },
    width: { xs: "100%", sm: "auto" },
    "& > button": { width: { xs: "100%", sm: "auto" }, minHeight: 44 },
  },
} as const;
