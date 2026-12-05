import Alert from "@mui/material/Alert";
import { styled } from "@mui/material/styles";

export const BarcodeAlert = styled(Alert)({
  "& .MuiAlert-message": { minWidth: 0, overflowWrap: "anywhere" },
});

export const ConflictList = styled("ul")(({ theme }) => ({
  margin: 0,
  paddingInlineStart: theme.spacing(2),
}));
