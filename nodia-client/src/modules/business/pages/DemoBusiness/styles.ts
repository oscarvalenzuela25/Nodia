import { styled } from "@mui/material/styles";
import { Box, Paper, Stack } from "@mui/material";
import { CatalogSurface } from "../../../generalSettings/catalogStyles";
import { contentPanel } from "../../../../theme/contentPanel";

export const BusinessToolbar = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
}));

export const BusinessFilters = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
}));

export const BusinessNotice = styled(Paper)(({ theme }) => ({
  display: "grid",
  justifyItems: "center",
  gap: theme.spacing(1.5),
  padding: theme.spacing(3),
  textAlign: "center",
  borderRadius: theme.spacing(2),
  ...(theme.editorial ? contentPanel(theme) : {}),
}));

export const DemoDetailSurface = styled(CatalogSurface)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  gridTemplateColumns: "minmax(0, 1fr)",
  "& > a": { justifySelf: "start", minHeight: 44 },
}));

export const DemoDetailNav = styled(Box)(({ theme }) => ({
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
  paddingBlockEnd: theme.spacing(0.5),
  "& .MuiTab-root": { minHeight: 44 },
}));

export const DemoDetailNavRow = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "end",
  gap: theme.spacing(0.5),
}));

export const DemoOverviewSurface = styled(CatalogSurface)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  gridTemplateColumns: "minmax(0, 1fr)",
  containerName: "demo-business-overview",
  containerType: "inline-size",
}));

export const DemoOverviewColumns = styled(Box)(({ theme }) => ({
  display: "grid",
  alignItems: "start",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3, 2),
  "@container demo-business-overview (min-width: 44rem)": {
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.5fr)",
  },
}));

export const DemoOverviewSection = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  ...contentPanel(theme),
  padding: theme.spacing(1.5, 2),
  "& h2": {
    margin: 0,
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "1.375rem",
    fontWeight: 600,
    lineHeight: 1.15,
  },
}));

export const DemoOverviewStats = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(0, 2),
  margin: 0,
  "& > div": {
    minWidth: 0,
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "baseline",
    gap: theme.spacing(1),
    paddingBlock: theme.spacing(1),
    borderBlockStart: "1px solid var(--catalog-rule)",
  },
  "& dt": { overflowWrap: "anywhere" },
  "& dd": { margin: 0, fontWeight: 600, fontVariantNumeric: "tabular-nums", textAlign: "end" },
  "&[data-summary-counts]": {
    gap: theme.spacing(3, 2),
    "& > div": {
      ...contentPanel(theme),
      minHeight: "3.25rem",
      padding: theme.spacing(1.5, 2),
      alignItems: "center",
    },
  },
  "@container demo-business-overview (min-width: 38rem)": {
    "&[data-summary-counts]": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
  },
}));

export const DemoOverviewRows = styled("ul")({
  display: "grid",
  listStyle: "none",
  margin: 0,
  padding: 0,
  "& > li": {
    minWidth: 0,
    paddingBlock: 8,
    borderBlockEnd: "1px solid var(--catalog-rule)",
  },
});

export const DemoInvoiceSummaryRow = styled("li")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 44px",
  gridTemplateAreas: '"identity actions" "amount actions"',
  gap: theme.spacing(0.5, 1),
  alignItems: "start",
  overflowWrap: "anywhere",
  "& [data-invoice-identity]": { gridArea: "identity" },
  "& [data-invoice-amount]": { gridArea: "amount", fontVariantNumeric: "tabular-nums" },
  "& .MuiIconButton-root": { gridArea: "actions", width: 44, height: 44 },
  "@container demo-business-overview (min-width: 44rem)": {
    gridTemplateColumns: "minmax(0, 1fr) auto 44px",
    gridTemplateAreas: '"identity amount actions"',
    "& [data-invoice-amount]": { textAlign: "end" },
  },
}));
