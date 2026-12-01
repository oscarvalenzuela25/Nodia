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

export const CatalogFilters = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  alignItems: "end",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
}));
