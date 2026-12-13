import { styled } from "@mui/material/styles";
import { Stack } from "@mui/material";

export const FinanceFilters = styled(Stack)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))",
  alignItems: "start",
  gap: theme.spacing(2),
}));

export const FinanceActions = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    "& .MuiButton-root": { width: "100%" },
  },
}));
