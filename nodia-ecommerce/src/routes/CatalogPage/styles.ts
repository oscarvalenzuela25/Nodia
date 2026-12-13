import { alpha, styled } from "@mui/material/styles";
import { StorefrontImage } from "../../StorefrontImage";

export const CatalogSection = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
  overflowWrap: "anywhere",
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

export const SortControl = styled("label")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: theme.spacing(1.25),
  rowGap: theme.spacing(0.5),
  "& select": {
    minHeight: 44,
    maxWidth: "100%",
    paddingInline: theme.spacing(1.25),
    border: "1px solid " + alpha(theme.palette.text.primary, 0.52),
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    font: "inherit",
  },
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

export const CategoryLink = styled(CatalogLink)(({ theme }) => ({
  paddingInline: theme.spacing(1.75),
  border: "1px solid " + alpha(theme.palette.text.primary, 0.22),
  borderRadius: "999px",
  textDecoration: "none",
  "&:hover": { textDecoration: "underline" },
  '&[aria-current="page"]': {
    color: theme.palette.primary.contrastText,
    backgroundColor: theme.palette.primary.main,
  },
}));

export const EmptyState = styled("div")(({ theme }) => ({
  padding: theme.spacing(2.25),
  borderBlockStart: "1px solid " + alpha(theme.palette.text.primary, 0.24),
  "& p": { margin: 0 },
}));

export const ListingGrid = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 10rem), 1fr))",
  gap: theme.spacing(1.5),
  listStyle: "none",
  margin: 0,
  padding: 0,
  minWidth: 0,
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 13rem), 1fr))",
    gap: theme.spacing(2.25),
  },
}));

export const ListingLink = styled("a")(({ theme }) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  color: theme.palette.text.primary,
  minWidth: 0,
  overflow: "hidden",
  textDecoration: "none",
  "&:hover h2": { textDecoration: "underline", textUnderlineOffset: "0.2em" },
}));

export const ListingCover = styled(StorefrontImage)(({ theme }) => ({
  aspectRatio: "1",
  borderRadius: theme.spacing(1.25),
  border: "1px solid " + alpha(theme.palette.text.primary, 0.14),
}));

export const ListingCopy = styled("div")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(0.75),
  padding: theme.spacing(1.25, 0.25, 1.5),
  "& h2": { margin: 0, fontSize: "clamp(1rem, 2.1vw, 1.1875rem)", lineHeight: 1.3 },
  "& p": { margin: 0 },
}));

export const ListingPrice = styled("p")({
  fontWeight: 600,
});

export const FiltersBar = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
  "& + &": { marginBlockStart: theme.spacing(1) },
  "& > button": { minHeight: 44 },
}));

export const SelectedFilter = styled(CategoryLink)(({ theme }) => ({
  gap: theme.spacing(0.5),
  maxWidth: "100%",
}));

export const FilterDialog = styled("dialog")(({ theme }) => ({
  boxSizing: "border-box",
  width: "min(100% - 32px, 33rem)",
  maxHeight: "min(88dvh, 46rem)",
  padding: theme.spacing(2.5),
  color: theme.palette.text.primary,
  background: theme.palette.background.paper,
  border: "1px solid " + theme.palette.divider,
  borderRadius: theme.shape.borderRadius,
  scrollbarWidth: "thin",
  scrollbarColor: alpha(theme.palette.text.primary, 0.25) + " transparent",
  "&:modal": { overscrollBehavior: "contain" },
  "&::backdrop": {
    background: alpha("#000", 0.46),
    overflow: "hidden",
    overscrollBehavior: "contain",
  },
  "&::-webkit-scrollbar": { width: 6, height: 6 },
  "&::-webkit-scrollbar-track": { background: "transparent !important" },
  "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
  "&::-webkit-scrollbar-thumb": { borderRadius: 9999, backgroundColor: alpha(theme.palette.text.primary, 0.2) },
  "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(theme.palette.text.primary, 0.35) },
  "& h1": { margin: 0, fontSize: theme.typography.h5.fontSize },
  "& p": { marginBlock: theme.spacing(1, 2), color: theme.palette.text.secondary },
}));

export const FilterGroup = styled("fieldset")(({ theme }) => ({
  border: 0,
  padding: 0,
  minWidth: 0,
  margin: theme.spacing(0, 0, 2),
  "& legend": { padding: 0, marginBlockEnd: theme.spacing(0.5), fontWeight: 650 },
  "& label": {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr) auto",
    alignItems: "center",
    gap: theme.spacing(1),
    minHeight: 44,
    paddingInline: theme.spacing(0.5),
  },
  "& input": { margin: 0, width: 20, height: 20, accentColor: theme.palette.primary.main },
  "& label:has(input:disabled)": { color: theme.palette.text.secondary },
  "& .count": { fontVariantNumeric: "tabular-nums", color: theme.palette.text.secondary },
}));

export const FilterActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: theme.spacing(1),
  "& button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& > button": { flex: "1 1 auto" } },
}));
