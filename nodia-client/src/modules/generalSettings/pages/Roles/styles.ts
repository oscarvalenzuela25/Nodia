import { styled } from "@mui/material/styles";
import { Box, Table, TablePagination } from "@mui/material";

export const PageHeader = styled("header")(({ theme }) => ({
  marginBlockEnd: theme.spacing(2.5),
  display: "grid",
  gap: theme.spacing(0.75),
}));

export const RoleTable = styled(Table)(({ theme }) => ({
  minWidth: 940,
  tableLayout: "fixed",
  "& thead .MuiTableCell-root": {
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(13),
    fontWeight: 600,
    verticalAlign: "middle",
    borderBlockEnd: "1px solid " + theme.palette.divider,
  },
  "& th[scope='row']": {
    fontWeight: 600,
    color: theme.palette.text.primary,
  },
  "& td:nth-last-of-type(-n + 2), & thead th:nth-last-of-type(-n + 2)": {
    paddingInline: theme.spacing(0.5),
    whiteSpace: "nowrap",
  },
}));

export const AssignmentList = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.5),
  "& .MuiChip-root": {
    maxWidth: "100%",
    height: "auto",
    minHeight: 24,
    borderRadius: 0,
    color: theme.palette.text.primary,
    borderColor: theme.palette.divider,
  },
  "& .MuiChip-label": {
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    paddingInline: theme.spacing(0.75),
    paddingBlock: theme.spacing(0.5),
  },
}));

// Kept for the comparison harness under src/test/manual/pagination.
export const ListPagination = TablePagination;
