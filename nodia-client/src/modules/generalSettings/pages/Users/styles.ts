import { styled } from "@mui/material/styles";
import { Box, Table } from "@mui/material";

export const PageHeader = styled("header")(({ theme }) => ({
  marginBlockEnd: theme.spacing(2.5),
  display: "grid",
  gap: theme.spacing(0.75),
  "& > .MuiAvatar-root": { alignSelf: "flex-start" },
}));

export const UserInfo = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
}));

export const UserTable = styled(Table)(({ theme }) => ({
  minWidth: 780,
  tableLayout: "fixed",
  "& thead .MuiTableCell-root": {
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(13),
    fontWeight: 600,
    verticalAlign: "middle",
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
  },
  "& th[scope='row']": {
    fontWeight: 600,
    color: theme.palette.text.primary,
  },
  "& .MuiTableCell-root:last-child": {
    paddingInline: theme.spacing(0.5),
    whiteSpace: "nowrap",
  },
  "& .MuiTableCell-root:nth-last-child(2)": {
    paddingInline: theme.spacing(0.5),
  },
}));

export const AssignmentList = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
  "& .MuiChip-root": {
    maxWidth: "100%", height: "auto", minHeight: 24, borderRadius: 0,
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
