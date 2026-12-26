import { Box, Stack, styled } from "@mui/material";

export const CatalogToolbar = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  gap: theme.spacing(2),
  alignItems: "center",
  "& > :first-of-type": { minWidth: 0, flex: 1 },
  [theme.breakpoints.down("sm")]: {
    alignItems: "stretch",
    flexDirection: "column",
  },
}));

export const EditorialCatalogToolbar = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto auto",
  gap: theme.spacing(1.5),
  alignItems: "center",
  "& > :first-child": { minWidth: 0 },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > button": { width: "100%", minHeight: 44 },
  },
}));

export const CatalogFilters = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  alignItems: "end",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
}));

export const AppliedCriteria = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
  minWidth: 0,
}));
