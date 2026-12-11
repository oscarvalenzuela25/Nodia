import { alpha, styled } from "@mui/material/styles";

export const ProductDetails = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
  "&:has(> ul)": {
    [theme.breakpoints.up("md")]: {
      gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 0.95fr)",
      gap: theme.spacing(5),
    },
  },
}));

export const ProductCopy = styled("div")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(2),
  minWidth: 0,
}));

export const ProductGallery = styled("ul")(({ theme }) => ({
  listStyle: "none",
  display: "grid",
  alignContent: "start",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(1.5),
  margin: 0,
  padding: 0,
  "& > li:first-of-type": { gridColumn: "1 / -1" },
}));

export const ProductImage = styled("img")(({ theme }) => ({
  display: "block",
  width: "100%",
  height: "auto",
  maxHeight: "34rem",
  objectFit: "contain",
  background: alpha(theme.palette.primary.main, 0.06),
  borderRadius: theme.shape.borderRadius,
}));

export const OfferSummary = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: theme.spacing(0.75, 2),
  "& strong": { fontSize: "1.375rem" },
}));

export const VariantLinks = styled("ul")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  listStyle: "none",
  margin: 0,
  padding: 0,
  "& a": {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 44,
    color: theme.palette.text.primary,
    border: "1px solid " + alpha(theme.palette.text.primary, 0.45),
    borderRadius: theme.shape.borderRadius,
    padding: theme.spacing(0.5, 1.5),
    textDecoration: "none",
    "&:hover": { textDecoration: "underline" },
    '&[aria-current="true"]': {
      background: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
    },
  },
}));
