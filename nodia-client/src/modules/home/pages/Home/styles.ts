import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
import { Link } from "react-router";

const displayFont = "var(--nodia-editorial-display)";

export const ContainerPage = styled("section")(({ theme }) => ({
  ...clientEditorialTypography,
  color: theme.palette.text.primary,
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
  width: "100%",
  fontFamily: "var(--nodia-editorial-body)",
}));

export const HomeIntro = styled("header")(({ theme }) => ({
  display: "grid",
  alignItems: "start",
  gap: theme.spacing(2, 4),
  [theme.breakpoints.up("sm")]: { gap: theme.spacing(3, 4), paddingBlockStart: theme.spacing(1) },
  [theme.breakpoints.up("md")]: {
    paddingBlockStart: theme.spacing(3),
    "&[data-demo]": { gridTemplateColumns: "minmax(0, 1fr) minmax(300px, .82fr)" },
  },
}));

export const WelcomeMessage = styled("h1")({
  fontFamily: displayFont,
  fontSize: "clamp(2.75rem, 1.85rem + 3.2vw, 4.5rem)",
  fontWeight: 600,
  letterSpacing: "-0.02em",
  lineHeight: 1.04,
  margin: 0,
  maxInlineSize: "26ch",
  overflowWrap: "break-word",
  textWrap: "balance",
});

export const CatalogGroups = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
}));

export const Catalog = styled(CatalogGroups)({
  position: "relative",
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 4 },
});

export const CatalogSection = styled("section")(({ theme }) => ({
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(1.5),
}));

export const SectionTitle = styled("h2")(({ theme }) => ({
  fontFamily: displayFont,
  fontSize: "clamp(1.5rem, 1.35rem + .65vw, 1.875rem)",
  fontWeight: 600,
  lineHeight: 1.15,
  color: theme.palette.text.primary,
  overflowWrap: "anywhere",
  margin: theme.spacing(0, 0, 1.5),
}));

export const SettingsCard = styled(Link)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "24px minmax(0, 1fr)",
  gap: theme.spacing(1.5),
  alignContent: "start",
  alignItems: "start",
  padding: theme.spacing(1.5, 0.5, 2, 0),
  minHeight: 64,
  minWidth: 0,
  height: "100%",
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.primary,
  textDecoration: "none",
  overflowWrap: "anywhere",
  "&:hover h3, &:focus-visible h3": {
    color: theme.palette.primary.main,
    textDecoration: "underline",
    textUnderlineOffset: "0.16em",
  },
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 4 },
  "&:active": { backgroundColor: theme.palette.action.selected },
  [theme.breakpoints.up("sm")]: { minHeight: 84 },
}));

export const CardIconWrapper = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "start center",
  minHeight: 24,
  color: theme.palette.primary.main,
  "& svg": { fontSize: 23 },
}));

export const CardTitle = styled("h3")(({ theme }) => ({
  ...theme.typography.body1,
  fontWeight: 600,
  lineHeight: 1.4,
  letterSpacing: 0,
  margin: 0,
}));

export const CardDescription = styled("p")(({ theme }) => ({
  ...theme.typography.body2,
  color: theme.palette.text.secondary,
  margin: theme.spacing(0.5, 0, 0),
  lineHeight: 1.45,
  letterSpacing: 0,
}));
