import { styled } from "@mui/material/styles";
import { Box, ButtonBase, FormControlLabel, Switch } from "@mui/material";

export const InvoiceSetup = styled("section")(({ theme }) => ({
  containerType: "inline-size",
  minWidth: 0,
  display: "grid",
  gap: theme.spacing(3),
  "& [data-testid='analysis-console']": {
    minWidth: 0,
    borderRadius: theme.editorial ? 0 : undefined,
    "& .MuiAlert-action": { flexShrink: 0 },
  },
}));

export const InvoiceSetupGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  gap: theme.spacing(3, 2),
  "@container (min-width: 760px)": {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
}));

export const InvoiceSetupBlock = styled("section")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(2),
  minWidth: 0,
  paddingTop: theme.spacing(2),
  borderTop: `1px solid ${theme.palette.divider}`,
  "& > *": { minWidth: 0 },
}));

export const InvoiceFileButton = styled(ButtonBase)(({ theme }) => ({
  minWidth: 0,
  width: "100%",
  minHeight: 160,
  padding: theme.spacing(2),
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: theme.spacing(1.5),
  textAlign: "center",
  color: theme.palette.text.primary,
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
  "&[data-dragging='true'], &:hover:not(:disabled)": {
    borderColor: theme.palette.primary.main,
    backgroundColor: theme.palette.action.hover,
  },
  "&:focus-visible, &.Mui-focusVisible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
  },
  "& .MuiSvgIcon-root": { flexShrink: 0 },
  "&:disabled": { color: theme.palette.text.secondary },
}));

export const InvoiceImagePreview = styled("img")({
  display: "block",
  maxWidth: "100%",
  maxHeight: 180,
  objectFit: "contain",
});

export const FormContainer = styled("form")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2.5),
  minWidth: 0,
  "& .MuiOutlinedInput-root": { minHeight: 44 },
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

export const ModalActionsContainer = styled(Box)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: { flexDirection: "column-reverse", alignItems: "stretch", "& button": { width: "100%", minHeight: 44 } },
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: theme.spacing(2),
  width: "100%",
}));

