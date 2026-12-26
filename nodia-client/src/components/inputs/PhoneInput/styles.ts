import { styled } from "@mui/material/styles";
export const PhoneFields = styled("div")(({ theme }) => ({
  minWidth: 0,
  gridColumn: "1 / -1",
  display: "grid",
  gap: theme.spacing(2),
  alignItems: "start",
  gridTemplateColumns: "minmax(0,1fr)",
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "minmax(0,220px) minmax(0,1fr)",
  },
}));

export const IntegratedPhoneField = styled("div")(({ theme }) => ({
  minWidth: 0,
  display: "grid",
  gridTemplateColumns: "auto minmax(0,1fr)",
  alignItems: "center",
  border: `1.5px solid ${theme.palette.border?.default ?? theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : (typeof theme.shape.borderRadius === "number" ? theme.shape.borderRadius * 1.5 : 8),
  backgroundColor: theme.palette.background.paper,
  transition: theme.transitions.create("border-color", { duration: theme.transitions.duration.shorter }),
  "&:not([data-disabled], [data-error]):hover": { borderColor: theme.palette.text.secondary },
  "&:not([data-disabled], [data-error]):is(:focus-within, :has([aria-expanded=true]))": {
    borderColor: theme.palette.primary.main,
  },
  "&[data-error=true]": { borderColor: theme.palette.error.main },
  "& .MuiOutlinedInput-root": {
    minHeight: 44,
    paddingInlineStart: theme.spacing(0.5),
    backgroundColor: "transparent",
    "& fieldset": { border: 0 },
  },
  "& .MuiOutlinedInput-input": {
    minWidth: 0,
    paddingInlineStart: 0,
  },
  "& .MuiInputAdornment-root": {
    color: theme.palette.text.primary,
    fontSize: "0.875rem",
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
    marginInlineEnd: theme.spacing(1),
  },
  "&[data-disabled=true] .MuiInputAdornment-root": { color: theme.palette.text.disabled },
}));
