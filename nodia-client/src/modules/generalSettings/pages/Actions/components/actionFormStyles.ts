import { FormControlLabel } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ActionForm = styled("form")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
}));

export const SwitchField = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  minHeight: 44,
  width: "100%",
  justifyContent: "space-between",
  paddingInline: theme.spacing(1.5),
  border: "1px solid " + theme.palette.divider,
  backgroundColor: theme.palette.action.hover,
  "& .MuiFormControlLabel-label": { fontWeight: 600 },
}));

export { ModalActionsContainer } from "../../../styles";
