import { alpha, styled } from "@mui/material/styles";

export const Header = styled("header")(({ theme }) => ({
  borderBlockEnd: "1px solid " + alpha(theme.palette.text.primary, 0.22),
}));

export const Shell = styled("div")(({ theme }) => ({
  maxWidth: "72rem",
  marginInline: "auto",
  padding: theme.spacing(1.5, 2),
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  columnGap: theme.spacing(4),
  rowGap: theme.spacing(0.75),
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(4) },
}));

export const Brand = styled("a")(({ theme }) => ({
  color: theme.palette.text.primary,
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  fontFamily: 'Georgia, "Times New Roman", serif',
  fontSize: "1.625rem",
  fontWeight: 700,
  lineHeight: 1.15,
  textDecoration: "none",
  overflowWrap: "anywhere",
  "&:hover": { textDecoration: "underline" },
}));

export const Nav = styled("nav")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(0, 2.5),
}));

export const NavLink = styled("a")(({ theme }) => ({
  color: theme.palette.text.primary,
  display: "inline-flex",
  alignItems: "center",
  minWidth: 44,
  minHeight: 44,
  fontWeight: 600,
  textUnderlineOffset: "0.35em",
  textDecoration: "none",
  "&:hover, &[aria-current=page]": { textDecoration: "underline" },
}));

export const PageBody = styled("main")(({ theme }) => ({
  maxWidth: "72rem",
  marginInline: "auto",
  padding: "clamp(2rem, 8vw, 6rem) " + theme.spacing(2),
  minWidth: 0,
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(4) },
}));

export const SkipLink = styled("a")(({ theme }) => ({
  position: "absolute",
  insetInlineStart: theme.spacing(2),
  insetBlockStart: theme.spacing(2),
  zIndex: 1,
  transform: "translateY(-200%)",
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(1.5, 2),
  color: theme.palette.primary.contrastText,
  backgroundColor: theme.palette.primary.main,
  "&:focus": { transform: "none" },
  "&:focus-visible": { outlineColor: theme.palette.text.primary },
}));

export const StatusActions = styled("div")(({ theme }) => ({
  marginBlockStart: theme.spacing(2),
}));
