import { styled } from "@mui/material/styles";
import { Box, Table, TableCell, TableRow, ToggleButtonGroup } from "@mui/material";

export const CatalogSection = styled("section")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5),
  minWidth: 0,
  marginBlockStart: theme.spacing(3),
}));

export const CatalogSectionHeading = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "start",
  gap: theme.spacing(1.5),
  minWidth: 0,
  "& > div": { flex: 1, minWidth: 0 },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    "& > button": { gridColumn: "1 / -1", gridRow: 2 },
    "& > span": { gridColumn: 2, gridRow: 1 },
  },
}));

export const CatalogDataTable = styled(Table)(({ theme }) => ({
  tableLayout: "fixed",
  "& thead": { backgroundColor: theme.palette.background.default },
  "& thead .MuiTableCell-root": {
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(13),
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  "&& .MuiTableCell-root": { verticalAlign: "middle" },
  "& .MuiTableCell-root:last-child:not([colspan])": { paddingInline: theme.spacing(0.5) },
}));

export const CatalogSectionTitle = styled("h2")({
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "1.75rem",
  fontWeight: 600,
  lineHeight: 1.1,
  margin: 0,
  overflowWrap: "anywhere",
});

export const PerspectiveControls = styled(ToggleButtonGroup)(({ theme }) => ({
  maxWidth: "100%",
  "& .MuiToggleButton-root": {
    minHeight: 44,
    minWidth: 0,
    borderRadius: 0,
    fontWeight: 600,
    textTransform: "none",
    lineHeight: 1.15,
    gap: theme.spacing(0.75),
  },
  [theme.breakpoints.down("sm")]: {
    width: "100%",
    "& .MuiToggleButton-root": { flex: 1, paddingInline: theme.spacing(0.5) },
    "& .MuiToggleButton-root > svg": { display: "none" },
  },
}));

export const GroupToolbar = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 20rem) 1fr auto",
  alignItems: "center",
  gap: theme.spacing(1.5),
  "& > :last-child": { gridColumn: 3 },
  "& .MuiOutlinedInput-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > :last-child": { gridColumn: 1 },
  },
}));

export const GroupSectionHeading = styled("h3")(({ theme }) => ({
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "1.125rem",
  fontWeight: 600,
  lineHeight: 1.25,
  paddingBlock: theme.spacing(0.75),
  margin: 0,
  overflowWrap: "anywhere",
}));

export const DragHandleCell = styled(TableCell)(({ theme, variant }) => ({
  "&&": {
    position: "sticky",
    insetInlineStart: 0,
    zIndex: variant === "head" ? 3 : 2,
    padding: theme.spacing(0.5),
    verticalAlign: "middle",
    textAlign: "center",
    backgroundColor: theme.palette.background.default,
    borderInlineEnd: `1px solid ${theme.palette.divider}`,
  },
}));

export const DragOrderTableRow = styled(TableRow)(({ theme }) => ({
  "&&[data-order-placement='before'] > .MuiTableCell-root": { borderTop: `3px solid ${theme.palette.primary.main}` },
  "&&[data-order-placement='after'] > .MuiTableCell-root": { borderBottom: `3px solid ${theme.palette.primary.main}` },
  "&[data-order-dragging='true']": { opacity: 0.65 },
}));

export const DragOrderCard = styled(Box)(({ theme }) => ({
  minWidth: 0,
  "&[data-order-placement='before']": { boxShadow: `0 -3px ${theme.palette.primary.main}` },
  "&[data-order-placement='after']": { boxShadow: `0 3px ${theme.palette.primary.main}` },
  "&[data-order-dragging='true']": { opacity: 0.65 },
}));
