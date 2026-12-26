import { styled } from "@mui/material/styles";
import Box from "@mui/material/Box";
import TableContainer from "@mui/material/TableContainer";
import TablePagination from "@mui/material/TablePagination";
import { clientEditorialTypography } from "../../theme/editorialTypography";
import { PageTitle, PageTitleContainer } from "./styles";

export const CatalogSurface = styled("section")(({ theme }) => ({
  ...clientEditorialTypography,
  fontFamily: "var(--nodia-editorial-body)",
  minWidth: 0,
  "& .MuiTypography-root, & .MuiButton-root, & .MuiTableCell-root, & .MuiChip-root, & .MuiInputBase-root": {
    fontFamily: "var(--nodia-editorial-body)",
  },
  "& :focus-visible": {
    outline: "2px solid CanvasText",
    outlineOffset: -2,
  },
  "--catalog-rule": theme.palette.divider,
}));

export const CatalogTitleContainer = styled(PageTitleContainer)(({ theme }) => ({
  gap: theme.spacing(1),
  "& > svg": {
    width: 24,
    height: 24,
    padding: 0,
    background: "transparent",
    boxShadow: "none",
  },
}));

export const CatalogTitle = styled(PageTitle)({
  fontFamily: "var(--nodia-editorial-display)",
  fontWeight: 600,
  fontSize: "clamp(2rem, 1.65rem + 1.7vw, 3.125rem)",
  lineHeight: 1.08,
  letterSpacing: "-0.02em",
});

export const CatalogToolbar = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 20rem) 1fr auto auto",
  alignItems: "center",
  gap: theme.spacing(1.5),
  marginBottom: theme.spacing(1.5),
  "& > :nth-child(2)": { gridColumn: 3 },
  "& > :last-child": { gridColumn: 4 },
  "& > button, & .MuiOutlinedInput-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    "& > :nth-child(2)": { gridColumn: 2 },
    "& > :last-child": { gridColumn: "1 / -1", width: "100%" },
  },
}));

export const CatalogFilters = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  marginBlockEnd: theme.spacing(1.5),
  minWidth: 0,
}));

export const CatalogResults = styled(Box)({
  borderBlockStart: "1px solid var(--catalog-rule)",
  minWidth: 0,
  position: "relative",
});

export const CatalogTableScroll = styled(TableContainer)({
  overflowX: "auto",
  maxWidth: "100%",
  "& .MuiTableCell-root": {
    overflowWrap: "anywhere",
    paddingBlock: 10,
    verticalAlign: "top",
    borderBottom: "1px solid var(--catalog-rule)",
    "&:first-child": { paddingInlineStart: 0 },
  },
});

export const CatalogPagination = styled(TablePagination)(({ theme }) => ({
  borderBlockStart: "1px solid var(--catalog-rule)",
  fontVariantNumeric: "tabular-nums",
  [theme.breakpoints.up("sm")]: {
    "& .MuiTablePagination-toolbar": { paddingInline: 0 },
  },
  "& .MuiTablePagination-actions button": { width: 44, height: 44 },
})) as typeof TablePagination;
