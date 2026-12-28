import Box from "@mui/material/Box";
import { styled } from "@mui/material/styles";

export const ToolbarRoot = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  minWidth: 0,
}));

export const TableToolsRow = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
  minWidth: 0,
}));

export const TableSearch = styled(Box)(({ theme }) => ({
  flex: "1 1 12rem",
  maxWidth: "20rem",
  minWidth: 0,
  [theme.breakpoints.down("sm")]: { flexBasis: "100%", maxWidth: "none" },
}));

export const TableActions = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  flex: "1 0 auto",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
  maxWidth: "100%",
  minWidth: 0,
  "& > .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    flexBasis: "100%",
    "& > .MuiButton-root": { width: "100%" },
  },
}));
