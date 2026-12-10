import { Paper } from "@mui/material";
import { styled } from "@mui/material/styles";

export const StorePanel = styled(Paper)(({ theme }) => ({
  position: "relative",
  display: "grid",
  gap: theme.spacing(1.5),
  minWidth: 0,
  padding: theme.spacing(2),
  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(3),
  },
}));
