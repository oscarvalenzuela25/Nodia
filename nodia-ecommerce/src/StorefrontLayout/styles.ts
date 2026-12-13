import { alpha, styled } from "@mui/material/styles";
import { StorefrontImage } from "../StorefrontImage";

export const Header = styled("header")(({ theme }) => ({
  borderBlockEnd: "1px solid " + alpha(theme.palette.text.primary, 0.16),
}));

export const Shell = styled("div")(({ theme }) => ({
  boxSizing: "border-box",
  maxWidth: "78rem",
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
  gap: theme.spacing(1.25),
  minHeight: 44,
  minWidth: 0,
  maxWidth: "100%",
  fontFamily: 'Georgia, "Times New Roman", serif',
  fontSize: "1.625rem",
  fontWeight: 700,
  lineHeight: 1.15,
  textDecoration: "none",
  overflowWrap: "anywhere",
  "&:hover": { textDecoration: "underline" },
}));

export const BrandLogo = styled(StorefrontImage)({
  flex: "0 0 auto",
  width: "2.625rem",
  height: "2.625rem",
  borderRadius: "0.4rem",
  backgroundColor: "transparent",
});

export const FooterBrand = styled(Brand)({
  fontSize: "1.375rem",
});

export const Footer = styled("footer")(({ theme }) => ({
  borderBlockStart: "1px solid " + alpha(theme.palette.text.primary, 0.16),
  backgroundColor: alpha(theme.palette.text.primary, 0.035),
  paddingBlock: theme.spacing(2),
}));

export const Nav = styled("nav")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0, 2),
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

export const SearchJump = styled(NavLink)(({ theme }) => ({
  border: "1px solid " + alpha(theme.palette.text.primary, 0.3),
  borderRadius: "999px",
  minHeight: 44,
  paddingInline: theme.spacing(1.5),
}));

export const CartLink = styled(NavLink)(({ theme }) => ({
  marginLeft: "auto",
  borderRadius: 8, paddingInline: theme.spacing(1.5),
  background: theme.palette.primary.main, color: theme.palette.primary.contrastText,
}));

export const PageBody = styled("main")(({ theme }) => ({
  boxSizing: "border-box",
  maxWidth: "78rem",
  marginInline: "auto",
  padding: "clamp(1.75rem, 5vw, 4rem) " + theme.spacing(2),
  minWidth: 0,
  minHeight: "55vh",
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
