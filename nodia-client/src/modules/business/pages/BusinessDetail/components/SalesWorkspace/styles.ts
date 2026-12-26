import { Box, Button, Paper, Typography } from "@mui/material";
import { alpha, getContrastRatio, styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";

export const Workspace = styled(Box)(({ theme }) => ({
  ...(theme.editorial && clientEditorialTypography),
  display: "grid", gap: theme.spacing(3), minWidth: 0,
}));
export const PointOfSaleGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: theme.spacing(2),
  rowGap: theme.spacing(3),
  alignItems: "start",
  [theme.breakpoints.up("lg")]: { gridTemplateColumns: "clamp(144px, 10.5vw, 184px) minmax(0, 1fr)" },
}));
export const SalePanels = styled(PointOfSaleGrid)(({ theme }) => ({
  minWidth: 0,
  [theme.breakpoints.up("lg")]: { gridTemplateColumns: "minmax(0, 1fr) clamp(20rem, 26vw, 26rem)" },
}));
export const OpenSalesRail = styled(Box)(({ theme }) => ({
  minWidth: 0,
  [theme.breakpoints.up("lg")]: {
    borderInlineEnd: `1px solid ${theme.palette.divider}`,
    paddingInlineEnd: theme.spacing(1.5),
  },
}));
export const wideCheckout = "@container pos-checkout (min-width: 21rem)";
export const spaciousCheckout = "@container pos-checkout (min-width: 23rem)";

export const CheckoutColumn = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  containerType: "inline-size",
  containerName: "pos-checkout",
  [theme.breakpoints.up("lg")]: { gap: theme.spacing(1.5) },
}));
export const NewSaleButton = styled(Button)(({ theme }) => ({
  minHeight: 48, fontSize: "1.125rem", fontWeight: 700,
  [wideCheckout]: { minHeight: 56, fontSize: "1.25rem" },
  "&.Mui-focusVisible": { outline: `3px solid ${theme.palette.text.primary}`, outlineOffset: 2 },
}));
const Panel = styled(Paper)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  minWidth: 0,
  boxShadow: "none",
}));
export const CatalogPanel = styled(Panel)(({ theme }) => ({
  gap: theme.spacing(2),
  containerType: "inline-size",
  containerName: "pos-catalog",
  background: "none",
  border: 0,
  padding: 0,
}));
export const SaleHeading = styled("h2")(({ theme }) => ({
  margin: 0,
  color: theme.palette.text.primary,
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.875rem, 3vw, 2.75rem)",
  fontWeight: 600,
  lineHeight: 1.1,
  overflowWrap: "anywhere",
  scrollMarginBlock: theme.spacing(2),
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
}));
export const SaleJump = styled(Button)(({ theme }) => ({
  "&&": {
    display: "flex",
    minHeight: 44,
    width: "100%",
    flexWrap: "wrap",
    justifyContent: "start",
    gap: theme.spacing(.5, 1),
    textAlign: "start",
    fontVariantNumeric: "tabular-nums",
  },
  "& > span:not([class])": { minWidth: 0, overflowWrap: "anywhere" },
  "& > span:nth-of-type(2)": { marginInlineStart: "auto" },
  "& .MuiButton-icon": { margin: 0 },
  [theme.breakpoints.up("lg")]: { "&&": { display: "none" } },
}));
export const ScannerFields = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  "@container pos-catalog (min-width: 26rem)": {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "end",
  },
}));
export const CartPanel = styled(Panel)(({ theme }) => ({
  gap: theme.spacing(1.75),
  scrollMarginBlock: theme.spacing(2),
  [wideCheckout]: { gap: theme.spacing(2) },
  [spaciousCheckout]: { padding: theme.spacing(3), gap: theme.spacing(2.5) },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
}));
export const CombinedPaymentsTitle = styled(Typography)(({ theme }) => ({
  fontSize: "1.5rem",
  fontWeight: theme.typography.fontWeightBold,
  [spaciousCheckout]: { fontSize: "1.625rem" },
}));
export const CompleteSaleButton = styled(Button)(({ theme }) => {
  const fill = theme.palette.text.primary;
  return {
    minHeight: 56, fontSize: "1.25rem", lineHeight: 1.2, fontWeight: 700,
    [wideCheckout]: { minHeight: 64, fontSize: "1.375rem" },
    [spaciousCheckout]: { minHeight: 68, fontSize: "1.5rem" },
    "& .MuiButton-startIcon > svg": { fontSize: "1.5rem" },
    "&.Mui-focusVisible": { outline: `3px solid ${theme.palette.text.primary}`, outlineOffset: 2 },
    backgroundColor: fill,
    color: getContrastRatio(theme.palette.common.black, fill) >= 4.5
      ? theme.palette.common.black
      : theme.palette.common.white,
    "&:hover:not(.Mui-disabled)": { backgroundColor: fill, boxShadow: `0 0 0 2px ${alpha(fill, .4)}` },
    "&.Mui-disabled": { backgroundColor: theme.palette.action.disabledBackground, color: theme.palette.text.secondary },
  };
});
export const TotalRow = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: theme.spacing(.5, 1),
  minWidth: 0,
  marginBlock: "12px",
  paddingBlockStart: theme.spacing(1.5),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
}));
export const TotalLabel = styled(Typography)({
  fontFamily: "var(--nodia-editorial-display)", fontSize: "1.5rem", lineHeight: 1.25, fontWeight: 600,
  [wideCheckout]: { fontSize: "1.75rem" },
  [spaciousCheckout]: { fontSize: "2rem" },
});
export const TotalAmount = styled(Typography)({
  fontSize: "2.125rem", lineHeight: 1.2, fontWeight: 650, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere", minWidth: 0,
  marginInlineStart: "auto", textAlign: "end",
  [wideCheckout]: { fontSize: "2.375rem" },
  [spaciousCheckout]: { fontSize: "2.625rem" },
});
export const Actions = styled(Box)(({ theme }) => ({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: theme.spacing(1),
  [theme.breakpoints.down("sm")]: {
    "& > button": { flex: "1 1 100%" },
    "& > button:not(.MuiButton-sizeLarge)": { minHeight: 44 },
  },
}));
