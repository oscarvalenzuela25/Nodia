import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ReviewDialogActions = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  gap: theme.spacing(2),
  width: "100%",
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    gap: theme.spacing(1),
    "& button": { width: "100%", minHeight: 44 },
  },
}));
