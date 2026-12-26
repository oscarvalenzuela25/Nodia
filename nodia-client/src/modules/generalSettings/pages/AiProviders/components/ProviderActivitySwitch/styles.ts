import { FormControlLabel, Switch } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export const SwitchWrapper = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  minHeight: 44,
  flexShrink: 0,
  paddingInline: theme.spacing(1),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
  backgroundColor: alpha(theme.palette.background.default, 0.5),
  "& .MuiFormControlLabel-label": { fontSize: theme.typography.caption.fontSize, fontWeight: 600 },
}));

export const StatusLabel = styled("span")({ whiteSpace: "nowrap" });

export const StyledSwitch = styled(Switch)(({ theme }) => ({
  marginInlineStart: theme.spacing(0.5),
}));
