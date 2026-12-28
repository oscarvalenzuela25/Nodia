import { Box, Button } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export const Stepper = styled(Box)(({ theme }) => ({
  "--step-size": "var(--pos-line-control-size, 44px)",
  "--step-font-size": "calc(.9375rem * var(--sale-font-scale, 1))",
  position: "relative", containerType: "inline-size", minWidth: 0,
  width: "min(100%, calc(2 * var(--step-size) + 14ch + 12px))",
  fontFamily: theme.typography.fontFamily, fontSize: "var(--step-font-size)", fontVariantNumeric: "tabular-nums",
}));
export const ControlRow = styled(Box)(({ theme }) => ({
  // Keep the full decimal quantity visible between the two step buttons.
  "--step-value-font-size": "clamp(.75rem, calc((100cqi - 2 * var(--step-size) - 12px) / 8.5), var(--step-font-size))",
  display: "grid",
  gridTemplateColumns: "var(--step-size) minmax(0, 1fr) var(--step-size)",
  gap: theme.spacing(.25), alignItems: "center", minWidth: 0,
}));
export const StepButton = styled(Button)(({ theme, variant }) => {
  const increment = variant === "contained";
  return {
    minWidth: "var(--step-size)", width: "var(--step-size)", height: "var(--step-size)", minHeight: 0,
    padding: 0, borderRadius: theme.shape.borderRadius, boxShadow: "none",
    color: increment ? theme.palette.primary.main : theme.palette.text.secondary,
    backgroundColor: increment ? alpha(theme.palette.primary.main, .16) : alpha(theme.palette.text.primary, .04),
    border: `1px solid ${increment ? alpha(theme.palette.primary.main, .55) : alpha(theme.palette.text.secondary, .45)}`,
    "& svg": { width: 18, height: 18 },
    "&:hover": { backgroundColor: alpha(theme.palette.primary.main, increment ? .24 : .08), boxShadow: "none" },
    "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
    "&.Mui-disabled": { borderColor: theme.palette.divider },
  };
});
export const InputArea = styled(Box)({
  minWidth: 0, width: "100%",
  "&& .MuiOutlinedInput-root": {
    height: "var(--step-size)", backgroundColor: "transparent",
    "&:not(:hover):not(.Mui-focused):not(.Mui-error) fieldset": { borderColor: "transparent" },
  },
  "&& .MuiOutlinedInput-input": {
    boxSizing: "border-box", width: "100%", height: "100%", textAlign: "center",
    fontSize: "var(--step-value-font-size)", fontVariantNumeric: "tabular-nums", fontWeight: 700, padding: "0 4px",
  },
});
