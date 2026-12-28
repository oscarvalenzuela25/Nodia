import { Box, FormControlLabel } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
export const SwitchWrapper = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: theme.spacing(1.5, 2),
  [theme.breakpoints.down("sm")]: {
    padding: theme.spacing(1, 1.5),
  },
  borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: alpha(theme.palette.background.default, 0.5),
}));

export const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  width: "100%",
  minWidth: 0,
  minHeight: 44,
  justifyContent: "space-between",
  "& .MuiFormControlLabel-label": {
    fontWeight: 600,
    fontSize: "0.875rem",
    color: theme.palette.text.primary,
  },
  "& .MuiSwitch-root": { flexShrink: 0 },
}));

export const Form = styled("form")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
}));
