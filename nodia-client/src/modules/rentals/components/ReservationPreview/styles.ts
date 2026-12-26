import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
export const PreviewStack = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1.5),
  minWidth: 0,
}));
export const PreviewHeader = styled(Box)({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  "& button": { minWidth: 44, minHeight: 44 },
});
export const PreviewTitle = styled("h3")(({ theme }) => ({
  margin: 0,
  fontFamily: theme.editorial ? "var(--nodia-editorial-display)" : theme.typography.fontFamily,
  fontSize: "clamp(1.5rem, 1.25rem + 0.65vw, 2rem)",
  fontWeight: 600,
  lineHeight: 1.1,
  overflowWrap: "anywhere",
}));
export const DatePair = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))",
  gap: theme.spacing(1, 1.5),
  margin: 0,
  fontVariantNumeric: "tabular-nums",
  "& dd": { margin: 0, fontWeight: 600 },
}));
export const DetailList = styled("dl")(({ theme }) => ({
  margin: 0,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
}));
export const AmountRow = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(0.25, 1),
  alignItems: "baseline",
  paddingBlock: theme.spacing(0.75),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  fontVariantNumeric: "tabular-nums",
  "& dd": { margin: 0, fontWeight: 600, overflowWrap: "anywhere" },
}));
