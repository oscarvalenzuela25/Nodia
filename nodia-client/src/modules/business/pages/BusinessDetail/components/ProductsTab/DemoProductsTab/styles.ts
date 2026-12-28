import { Box, styled } from "@mui/material";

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
