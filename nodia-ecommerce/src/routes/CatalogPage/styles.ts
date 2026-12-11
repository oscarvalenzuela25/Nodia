import { alpha, styled } from "@mui/material/styles";

export const CatalogSection = styled("section")(({ theme }) => ({
  borderBlockStart: "5px solid " + theme.palette.primary.main,
  display: "grid",
  gap: theme.spacing(3.5),
  minWidth: 0,
  overflowWrap: "anywhere",
  paddingBlockStart: theme.spacing(4),
  [theme.breakpoints.up("sm")]: { paddingBlockStart: theme.spacing(5) },
}));

export const CatalogHeading = styled("h1")({
  margin: 0,
  fontFamily: 'Georgia, "Times New Roman", serif',
  fontSize: "clamp(2.25rem, 5vw, 4rem)",
  fontWeight: 400,
  lineHeight: 1.1,
  textWrap: "balance",
});

export const CatalogDescription = styled("p")(({ theme }) => ({
  maxWidth: "60ch",
  marginBlock: theme.spacing(1.5, 0),
  lineHeight: 1.6,
  whiteSpace: "pre-line",
}));

export const SearchForm = styled("form")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1),
  maxWidth: "40rem",
  "& label": { fontWeight: 600 },
}));

export const SearchActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "stretch",
  gap: theme.spacing(1),
  "& input": {
    flex: "1 1 15rem",
    boxSizing: "border-box",
    width: "min(100%, 15rem)",
    minWidth: 0,
    minHeight: 44,
    padding: theme.spacing(1, 1.5),
    border: "1px solid " + alpha(theme.palette.text.primary, 0.55),
    borderRadius: theme.shape.borderRadius,
    background: theme.palette.background.paper,
    color: theme.palette.text.primary,
    font: "inherit",
  },
  "& button": {
    minHeight: 44,
    [theme.breakpoints.down("sm")]: { flexGrow: 1 },
  },
}));

export const CatalogLinks = styled("nav")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.5, 1.5),
}));

export const CatalogLink = styled("a")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  color: theme.palette.text.primary,
  textUnderlineOffset: "0.25em",
  fontWeight: 600,
}));

export const ListingGrid = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 16rem), 1fr))",
  gap: theme.spacing(2.5),
  listStyle: "none",
  margin: 0,
  padding: 0,
}));

export const ListingLink = styled("a")(({ theme }) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  color: theme.palette.text.primary,
  border: "1px solid " + alpha(theme.palette.text.primary, 0.22),
  borderRadius: theme.shape.borderRadius,
  overflow: "hidden",
  textDecoration: "none",
  "&:hover h2": { textDecoration: "underline", textUnderlineOffset: "0.2em" },
}));

export const ListingCover = styled("img")(({ theme }) => ({
  background: alpha(theme.palette.primary.main, 0.06),
  width: "100%",
  height: "auto",
  aspectRatio: "4 / 3",
  objectFit: "contain",
  display: "block",
}));

export const ListingCopy = styled("div")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(0.75),
  padding: theme.spacing(2),
  "& h2": { margin: 0, fontSize: "1.1875rem", lineHeight: 1.3 },
  "& p": { margin: 0 },
}));
