import { Box } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { compactTableColors, compactTableFrame } from "@nodia/ui-preferences/theme";
import { CatalogTableScroll } from "../../../../../generalSettings/catalogStyles";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";

export const RecordsLayout = styled("section")(({ theme }) => ({
  ...clientEditorialTypography,
  "--catalog-rule": theme.palette.divider,
  display: "grid",
  gap: theme.spacing(1.5),
  [theme.breakpoints.up("sm")]: { gap: theme.spacing(2) },
  minWidth: 0,
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 2 },
}));

export const TableTopBar = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 23rem) auto minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.spacing(1.5),
  "& > *": { minWidth: 0 },
  "& .MuiOutlinedInput-root, & > div > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > div > button": { width: "100%" },
  },
}));

export const AppliedFilterRow = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
  minWidth: 0,
  "& > *": { maxWidth: "100%", minWidth: 0, whiteSpace: "normal", overflowWrap: "anywhere", textAlign: "start" },
  "& button": { minWidth: 44, minHeight: 44, flexShrink: 0 },
}));

export const FilteredTotal = styled(Box)(({ theme }) => ({
  minWidth: 0,
  textAlign: "end",
  overflowWrap: "anywhere",
  fontVariantNumeric: "tabular-nums",
  [theme.breakpoints.down("sm")]: { textAlign: "start" },
}));

export const FilteredTotalAmount = styled("div")({
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.625rem, 1.25rem + 1vw, 2.25rem)",
  fontWeight: 600,
  lineHeight: 1.1,
});

export const FilterDates = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 11rem), 1fr))",
  gap: theme.spacing(1),
  "& > *": { minWidth: 0 },
}));

export const RecordsPanel = styled(Box)(({ theme }) => ({
  position: "relative",
  minWidth: 0,
  [theme.breakpoints.up("sm")]: compactTableFrame(theme),
  [theme.breakpoints.down("sm")]: { borderBlockStart: `1px solid ${theme.palette.divider}` },
}));

export const SaleStatusLabel = styled("span")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: theme.spacing(.75),
  fontSize: theme.typography.pxToRem(14),
  fontWeight: 600,
  "&::before": {
    content: '""',
    flex: "0 0 6px",
    height: 6,
    borderRadius: "50%",
    backgroundColor: theme.palette.text.secondary,
  },
  "&[data-status='completed']::before": { backgroundColor: theme.palette.success.main },
  "&[data-status='draft']::before": { backgroundColor: theme.palette.warning.main },
  "&[data-status='cancelled']::before": { backgroundColor: theme.palette.error.main },
}));

export const RecordsScroll = styled(CatalogTableScroll)(({ theme }) => {
  const scrollColor = theme.palette.mode === "dark" ? "#fff" : "#000";
  const thumb = alpha(scrollColor, .2);
  return {
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": {
      background: thumb, borderRadius: 9999, border: 0,
      "&:hover": { background: alpha(scrollColor, .35) },
    },
    "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: -2 },
    "& .MuiTableCell-root": { verticalAlign: "middle", fontVariantNumeric: "tabular-nums" },
    "& .MuiTableCell-root[data-sale-actions]": {
      position: "sticky",
      insetInlineEnd: 0,
      zIndex: 1,
      borderInlineStart: `1px solid ${theme.palette.divider}`,
      paddingInlineEnd: 0,
      backgroundColor: compactTableColors(theme).surface,
      "&.MuiTableCell-head": { backgroundColor: compactTableColors(theme).header },
      whiteSpace: "nowrap",
      "& .MuiButton-root": { minHeight: 44 },
    },
  };
});
