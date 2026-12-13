import { alpha, styled } from "@mui/material/styles";
import { StorefrontImage } from "../../StorefrontImage";

export const ProductDetails = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateAreas: '"identity" "gallery" "details"',
  gap: theme.spacing(2.5),
  minWidth: 0,
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 1.14fr) minmax(0, 0.86fr)",
    gridTemplateAreas: '"gallery identity" "gallery details"',
    gridTemplateRows: "auto 1fr",
    alignItems: "start",
    columnGap: theme.spacing(5),
  },
}));

export const ProductIdentity = styled("header")({ gridArea: "identity", minWidth: 0 });

export const ProductCopy = styled("div")(({ theme }) => ({
  gridArea: "details",
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(2),
  minWidth: 0,
}));

export const ProductGallery = styled("section")(({ theme }) => ({
  gridArea: "gallery",
  display: "grid",
  minWidth: 0,
  gap: theme.spacing(1),
}));

export const ProductImage = styled(StorefrontImage)(({ theme }) => ({
  aspectRatio: "5 / 4",
  borderRadius: theme.spacing(1.5),
  border: "1px solid " + alpha(theme.palette.text.primary, 0.12),
}));

export const Thumbnails = styled("ul")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  listStyle: "none",
  gap: theme.spacing(1),
  margin: 0,
  padding: 0,
}));

export const ThumbnailLink = styled("a")(({ theme }) => ({
  display: "block",
  width: "3.75rem",
  height: "3.75rem",
  border: "2px solid transparent",
  borderRadius: theme.spacing(1),
  "&:hover, &[aria-current=true]": { borderColor: theme.palette.text.primary },
}));

export const Thumbnail = styled(StorefrontImage)(({ theme }) => ({
  aspectRatio: "1",
  width: "100%",
  borderRadius: theme.spacing(0.65),
}));

export const OfferSummary = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: theme.spacing(0.75, 2),
  "& strong": { fontSize: "clamp(1.5rem, 3.2vw, 2rem)" },
  "& span": {
    padding: theme.spacing(0.3, 1.1),
    borderRadius: "999px",
    backgroundColor: alpha(theme.palette.text.primary, 0.065),
  },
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

export const AddItem = styled("button")(({ theme }) => ({
  background: theme.palette.primary.main, color: theme.palette.primary.contrastText,
  font: "inherit", fontWeight: 700, border: 0, borderRadius: 8, padding: theme.spacing(1.5, 3),
  minHeight: 48, cursor: "pointer",
  "&:disabled": { opacity: 0.65, cursor: "progress" },
  [theme.breakpoints.down("sm")]: { width: "100%" },
}));
