import { Table } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ActionTable = styled(Table)(({ theme }) => ({
  minWidth: 800,
  tableLayout: "fixed",
  "& thead .MuiTableCell-root": {
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(13),
    fontWeight: 600,
    verticalAlign: "middle",
  },
  "& .MuiTableCell-root:last-child": {
    paddingInline: theme.spacing(0.5),
    whiteSpace: "nowrap",
  },
  "& tbody th[scope='row']:first-of-type": {
    paddingInlineStart: theme.spacing(2),
  },
}));

export const ActionSectionTitle = styled("h2")(({ theme }) => ({
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.5rem, 1.3rem + 0.6vw, 1.75rem)",
  fontWeight: 600,
  lineHeight: 1.15,
  margin: theme.spacing(0, 0, 1),
}));

export { CatalogPagination as ListPagination } from "../../catalogStyles";
