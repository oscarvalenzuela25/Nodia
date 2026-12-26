import Button from "@mui/material/Button";
import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../theme/editorialTypography";

export const Page = styled("main")(({ theme }) => ({
  ...clientEditorialTypography,
  display: "grid",
  placeItems: "center",
  flexGrow: 1,
  minHeight: "100dvh",
  minWidth: 0,
  boxSizing: "border-box",
  padding: theme.spacing(2),
  paddingBlockStart: "max(16px, var(--nodia-public-header-clearance, 0px))",
  backgroundColor: theme.palette.background.default,
  color: theme.palette.text.primary,
  fontFamily: "var(--nodia-editorial-body)",
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
  [theme.breakpoints.up("md")]: { paddingInline: theme.spacing(4) },
}));

export const ContentWrapper = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  justifyItems: "start",
  width: "100%",
  minWidth: 0,
  maxWidth: 480,
  paddingBlockStart: theme.spacing(3),
  borderBlockStart: "1px solid",
  borderColor: theme.palette.divider,
  overflowWrap: "anywhere",
}));

export const Title = styled("h1")({
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(2rem, 1.65rem + 1.7vw, 3.25rem)",
  fontWeight: 600,
  lineHeight: 1.08,
  letterSpacing: "-0.02em",
  margin: 0,
});

export const Description = styled("p")(({ theme }) => ({
  ...theme.typography.body1,
  margin: 0,
  color: theme.palette.text.secondary,
  lineHeight: 1.55,
}));

export const ActionButton = styled(Button)(({ theme }) => ({
  minHeight: 44,
  paddingInline: theme.spacing(2),
  [theme.breakpoints.down("sm")]: { width: "100%" },
})) as typeof Button;

export const Actions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
  width: "100%",
}));
