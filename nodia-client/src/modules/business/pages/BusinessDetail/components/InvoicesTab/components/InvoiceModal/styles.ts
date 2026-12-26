import { Box, FormControlLabel, Switch } from "@mui/material";
import { styled } from "@mui/material/styles";

export const FormContainer = styled("form")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
}));

export const InvoiceSection = styled("fieldset")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  minWidth: 0,
  padding: 0,
  margin: 0,
  border: 0,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  paddingBlockEnd: theme.spacing(2.5),
}));

export const InvoiceSectionTitle = styled("legend")(({ theme }) => ({
  marginBlockEnd: theme.spacing(1.25),
  padding: 0,
  color: theme.palette.text.primary,
  fontFamily: "var(--nodia-editorial-display, inherit)",
  fontSize: "1.25rem",
  fontWeight: 600,
  lineHeight: 1.2,
}));

export const SwitchWrapper = styled(Box)(({ theme }) => {
  const borderColor = theme.palette.border?.default ?? theme.palette.divider;

  return {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: theme.spacing(1, 1.5),
    borderRadius:
      typeof theme.shape.borderRadius === "number"
        ? theme.shape.borderRadius * 1.5
        : 8,
    backgroundColor:
      theme.palette.mode === "dark"
        ? "rgba(255, 255, 255, 0.03)"
        : "rgba(0, 0, 0, 0.02)",
    border: `1px solid ${borderColor}`,
  };
});

export const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  width: "100%",
  justifyContent: "space-between",
  "& .MuiFormControlLabel-label": {
    fontWeight: 600,
    fontSize: "0.875rem",
    color: theme.palette.text.primary,
  },
}));

export const StyledSwitch = styled(Switch)(({ theme }) => ({
  "& .MuiSwitch-switchBase.Mui-checked": {
    color: theme.palette.success.main,
    "&:hover": {
      backgroundColor: "rgba(56, 142, 60, 0.08)",
    },
  },
  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
    backgroundColor: theme.palette.success.main,
  },
}));

export const FileDropzoneBox = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  minWidth: 0,
  padding: theme.spacing(1.5),
  border: `1px dashed ${theme.palette.divider}`,
}));

export const SelectedFileContainer = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  alignItems: "center",
  minWidth: 0,
  gap: theme.spacing(1),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(1),
}));

export const ModalActionsContainer = styled(Box)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: { flexDirection: "column-reverse", alignItems: "stretch", "& button": { width: "100%" } },
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: theme.spacing(1),
  width: "100%",
  "& button": { minHeight: 44 },
}));
