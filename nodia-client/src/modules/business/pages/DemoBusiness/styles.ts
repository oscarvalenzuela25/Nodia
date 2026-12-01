import { styled } from "@mui/material/styles";
import { Paper, Stack } from "@mui/material";

export const BusinessToolbar = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
}));

export const BusinessFilters = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
}));

export const BusinessNotice = styled(Paper)(({ theme }) => ({
  display: "grid",
  justifyItems: "center",
  gap: theme.spacing(1.5),
  padding: theme.spacing(3),
  textAlign: "center",
  borderRadius: theme.spacing(2),
}));
