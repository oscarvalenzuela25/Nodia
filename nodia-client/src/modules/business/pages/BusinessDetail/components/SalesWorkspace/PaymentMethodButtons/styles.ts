import { Box, Button, FormControlLabel, Typography } from "@mui/material";
import { alpha, decomposeColor, recomposeColor, rgbToHex, styled } from "@mui/material/styles";
import { mixColor, readableColor, readableForeground } from "../../../../../../../themes/contrast";
import { spaciousCheckout, wideCheckout } from "../styles";

export const MethodHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  columnGap: theme.spacing(1),
  marginBottom: theme.spacing(1.25),
}));

export const MethodLabel = styled(Typography)(({ theme }) => ({
  fontSize: "1.25rem", fontWeight: 700,
  fontFamily: theme.editorial ? "var(--nodia-editorial-display)" : undefined,
  [spaciousCheckout]: { fontSize: "1.5rem" },
}));

export const PaymentSwitch = styled(FormControlLabel)(({ theme }) => ({
  minHeight: 44,
  margin: 0,
  "& .MuiFormControlLabel-label": { ...theme.typography.body2, fontWeight: 600 },
}));

export const MethodHint = styled(Typography)(({ theme }) => ({
  ...theme.typography.body2,
  color: theme.palette.text.secondary,
  marginBlockStart: theme.spacing(1),
}));

export const MethodGrid = styled(Box)(({ theme }) => ({
  display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: theme.spacing(1.25),
  "& > :first-of-type": { gridColumn: "1 / -1" },
  [spaciousCheckout]: { gap: theme.spacing(1.5) },
}));

export const MethodName = styled("span")({ gridArea: "name", minWidth: 0, maxWidth: "100%" });

export const MethodSelectionMark = styled("span")(({ theme }) => ({
  gridArea: "selection", minWidth: 0, maxWidth: "100%", display: "flex", flexWrap: "wrap",
  alignItems: "center", justifyContent: "inherit", gap: theme.spacing(.5), fontSize: "1rem", lineHeight: 1.25,
  "& svg": { flexShrink: 0, fontSize: "1.125rem" },
}));

type PaymentTone = "success" | "primary" | "info";
const toOpaqueHex = (value: string) => rgbToHex(recomposeColor(decomposeColor(value))).slice(0, 7);

export const MethodButton = styled(Button, { shouldForwardProp: (prop) => prop !== "tone" })<{ tone: PaymentTone }>(({ theme, tone }) => {
  const palette = theme.palette;
  const editorial = Boolean(theme.editorial);
  const color = editorial ? palette.primary : tone === "info" && palette.info.main === palette.primary.main ? palette.secondary : palette[tone];
  const surface = toOpaqueHex(editorial ? palette.background.default : palette.background.paper);
  const accent = toOpaqueHex(color.main);
  const baseFill = editorial ? surface : mixColor(surface, accent, .09);
  const hoverFill = mixColor(surface, accent, editorial ? .07 : .18);
  const ink = readableColor(toOpaqueHex(palette.text.primary), [baseFill, hoverFill]);
  const selectedFill = editorial ? mixColor(surface, accent, .13) : readableColor(accent, [readableForeground(accent)], 7.1);
  const accentInk = readableColor(accent, editorial ? [surface, hoverFill, selectedFill] : [surface, baseFill, hoverFill]);
  const selectedInk = editorial ? accentInk : readableForeground(accent);
  const selectedBorder = editorial ? accentInk : selectedInk;
  return {
    minWidth: 0,
    minHeight: 68,
    padding: theme.spacing(.5, .75),
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gridTemplateAreas: '"icon" "name" "selection"',
    gridTemplateRows: "auto auto minmax(1.25rem, auto)",
    justifyItems: "center",
    justifyContent: "center",
    alignContent: "center",
    textAlign: "center",
    color: ink,
    backgroundColor: editorial ? "transparent" : baseFill,
    border: editorial ? `1px solid ${alpha(palette.text.primary, .48)}` : `2px solid ${accentInk}`,
    fontSize: editorial ? "1rem" : "1.125rem",
    lineHeight: 1.25,
    fontWeight: 700,
    textTransform: "none",
    overflowWrap: "anywhere",
    borderRadius: editorial ? 0 : theme.spacing(1),
    // Keep the foreground, fill, and border in sync when the selection changes.
    transition: theme.transitions.create("box-shadow"),
    "& > .payment-method-icon": { gridArea: "icon", alignSelf: "center", color: editorial ? "inherit" : accentInk, fontSize: "1.25rem" },
    [wideCheckout]: { minHeight: editorial ? 76 : 104, padding: theme.spacing(1, .75), rowGap: theme.spacing(.5), "& > .payment-method-icon": { fontSize: editorial ? "1.375rem" : "1.75rem" } },
    [spaciousCheckout]: {
      minHeight: editorial ? 84 : 112, fontSize: editorial ? "1.125rem" : "1.25rem",
      "& > .payment-method-icon": { fontSize: editorial ? "1.5rem" : "2rem" },
    },
    "&.Mui-disabled": { opacity: .65 },
    "&:hover:not(.Mui-disabled)": { borderColor: ink, backgroundColor: hoverFill },
    "&[aria-pressed='true']": {
      color: selectedInk, borderColor: selectedBorder, backgroundColor: selectedFill,
      "& > .payment-method-icon": { color: "inherit" },
      "&:hover:not(.Mui-disabled)": {
        backgroundColor: selectedFill, borderColor: selectedBorder, boxShadow: `inset 0 0 0 1px ${selectedBorder}`,
      },
    },
    "&.Mui-focusVisible": { outline: `3px solid ${palette.text.primary}`, outlineOffset: 2, zIndex: 1 },
  };
});
