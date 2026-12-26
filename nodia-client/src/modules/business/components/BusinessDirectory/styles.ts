import Box from "@mui/material/Box";
import { styled } from "@mui/material/styles";
import { Link } from "react-router";
import { CatalogSurface } from "../../../generalSettings/catalogStyles";
import BusinessPagination from "../BusinessPagination";

export const DirectorySurface = styled(CatalogSurface)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  containerType: "inline-size",
  containerName: "business-directory",
}));

export const DirectoryHeader = styled("header")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: theme.spacing(1, 2),
  "& > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > button": { width: "100%" },
  },
}));

export const DirectoryFilters = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
  paddingBlock: theme.spacing(1.5),
  borderBlock: "1px solid var(--catalog-rule)",
  "& > *": { minWidth: 0, maxWidth: "100%" },
  "& > div:first-of-type": { flex: "1 1 18rem", maxWidth: "26rem" },
  "& .MuiOutlinedInput-root, & .MuiToggleButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    alignItems: "stretch",
    flexDirection: "column",
    "& > div:first-of-type": { flex: "0 1 auto", maxWidth: "none" },
    "& .MuiToggleButton-root": { flex: 1 },
  },
}));

export const DirectoryCards = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3, 2),
  "@container business-directory (min-width: 32rem)": {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
  "@container business-directory (min-width: 55rem)": {
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  },
}));

export const DirectoryCard = styled("article")(({ theme }) => ({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  gap: theme.spacing(1),
  padding: theme.spacing(1.5, 2),
  borderBlockStart: "1px solid var(--catalog-rule)",
  backgroundColor: theme.palette.background.paper,
  "&:focus-within": { borderBlockStartColor: theme.palette.primary.main },
}));

export const DirectoryCardHeader = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "start",
  gap: theme.spacing(1),
  "& h2": {
    margin: 0,
    fontFamily: "var(--nodia-editorial-display)",
    fontWeight: 600,
    fontSize: "1.375rem",
    lineHeight: 1.15,
    overflowWrap: "anywhere",
  },
  "& .MuiIconButton-root": { width: 44, height: 44 },
}));

export const DirectoryCardLink = styled(Link)(({ theme }) => ({
  color: theme.palette.text.primary,
  textDecoration: "none",
  "&:hover, &:focus-visible": { textDecoration: "underline" },
  "&:not([aria-disabled=true])::after": { content: '""', position: "absolute", inset: 0 },
  "&[aria-disabled=true]": { pointerEvents: "none" },
}));

export const DirectoryCardActions = styled(Box)(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(1),
  flexWrap: "wrap",
  position: "relative",
  zIndex: 1,
  "& .MuiButton-root": { minHeight: 44 },
}));

export const DirectoryCardState = styled("span")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
  marginBlockStart: theme.spacing(0.5),
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  "&::before": {
    content: '""',
    flex: "0 0 0.5em",
    height: "0.5em",
    borderRadius: "50%",
    backgroundColor: theme.palette.text.secondary,
  },
  '&[data-active="true"]::before': { backgroundColor: theme.palette.success.main },
}));

export const DirectoryCardProviders = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(0.75),
  "& .MuiChip-root": {
    maxWidth: "100%",
    borderRadius: 0,
    position: "relative",
    zIndex: 1,
  },
  "& .MuiChip-label": { whiteSpace: "normal", overflowWrap: "anywhere", paddingBlock: 3 },
}));

export const DirectoryCardMetrics = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.75, 2),
  paddingBlockStart: theme.spacing(1),
  marginBlockStart: "auto",
  borderBlockStart: "1px solid var(--catalog-rule)",
  fontVariantNumeric: "tabular-nums",
  "& > p": {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(0.5),
    overflowWrap: "anywhere",
  },
  "& svg": { flexShrink: 0 },
}));

export const DirectoryEmpty = styled(Box)(({ theme }) => ({
  display: "grid",
  justifyItems: "start",
  gap: theme.spacing(1),
  paddingBlock: theme.spacing(2, 3),
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& .MuiButton-root": { width: "100%" } },
}));

export const DirectoryPagination = styled(BusinessPagination)(({ theme }) => ({
  borderBlockStart: "1px solid var(--catalog-rule)",
  fontVariantNumeric: "tabular-nums",
  "& .MuiTablePagination-toolbar": {
    flexWrap: "wrap",
    gap: theme.spacing(0.5),
    paddingInline: 0,
  },
  "& .MuiTablePagination-actions": { marginInlineStart: "auto" },
  "& .MuiTablePagination-actions button": { width: 44, height: 44 },
  "& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows": { whiteSpace: "normal" },
}));
