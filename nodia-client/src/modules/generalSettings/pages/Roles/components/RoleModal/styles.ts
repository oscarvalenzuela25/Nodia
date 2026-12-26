import { Box, FormControlLabel, Switch } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export const FormContainer = styled("form")(({ theme }) => ({
  display: "grid",
  minWidth: 0,
  gap: theme.spacing(2),
}));

export const SwitchWrapper = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.5, 1.5),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: alpha(theme.palette.text.primary, 0.03),
  border: "1px solid " + theme.palette.divider,
}));

export const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  minHeight: 44,
  justifyContent: "space-between",
  "& .MuiFormControlLabel-label": {
    fontWeight: 600,
    color: theme.palette.text.primary,
  },
}));

export const StyledSwitch = styled(Switch)(({ theme }) => ({
  "& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled)": {
    color: theme.palette.success.main,
  },
  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
    backgroundColor: theme.palette.success.main,
  },
}));
