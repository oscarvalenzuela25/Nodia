import { styled } from "@mui/material/styles";
import { Box, Button, Table } from "@mui/material";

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

export const AssignmentButton = styled(Button)({
  minHeight: 44,
  minWidth: 0,
  maxWidth: "100%",
  whiteSpace: "normal",
  overflowWrap: "anywhere",
});

export const AssignmentList = styled("ul")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.75),
  margin: 0,
  paddingInlineStart: theme.spacing(2.5),
  overflowWrap: "anywhere",
}));
