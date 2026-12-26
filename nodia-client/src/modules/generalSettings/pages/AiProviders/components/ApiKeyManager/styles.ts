import { styled } from "@mui/material/styles";
import { Box, Switch, Table, TablePagination } from "@mui/material";

export const Section = styled("section")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  minWidth: 0,
  "--catalog-rule": theme.palette.divider,
}));

export const SectionHeading = styled("h3")(({ theme }) => ({
  margin: 0,
  color: theme.palette.text.primary,
  fontFamily: "var(--nodia-editorial-display)",
  fontWeight: 600,
  fontSize: "1.5rem",
  lineHeight: 1.15,
}));

export const Toolbar = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1.5),
  "& button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    alignItems: "stretch",
    "& button": { width: "100%" },
  },
}));

export const KeyTable = styled(Table)(({ theme }) => ({
  minWidth: 650,
  tableLayout: "fixed",
  "& thead .MuiTableCell-root": {
    backgroundColor: theme.palette.background.default,
    color: theme.palette.text.secondary,
    fontSize: theme.typography.pxToRem(13),
    fontWeight: 600,
    verticalAlign: "middle",
  },
  "& th[scope='row']": { color: theme.palette.text.primary, fontWeight: 600 },
  "& td:nth-last-of-type(-n + 2), & thead th:nth-last-of-type(-n + 2)": {
    paddingInline: theme.spacing(0.5),
  },
}));

export const KeyCard = styled("article")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  paddingBlock: theme.spacing(1.5),
  minWidth: 0,
  overflowWrap: "anywhere",
  "&:not(:last-child)": { borderBlockEnd: "1px solid var(--catalog-rule)" },
}));

export const KeyHeader = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "start",
  gap: theme.spacing(1),
}));

export const KeySelection = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  minHeight: 44,
}));

export const KeySwitch = styled(Switch)(({ theme }) => ({
  minHeight: 44,
  alignItems: "center",
  "& .MuiSwitch-switchBase": { top: "50%", marginTop: "-19px" },
  "& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled)": { color: theme.palette.success.main },
  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { backgroundColor: theme.palette.success.main },
}));

export const Mask = styled("code")(({ theme }) => ({
  fontFamily: "monospace",
  fontSize: theme.typography.pxToRem(13),
  overflowWrap: "anywhere",
  color: theme.palette.text.primary,
}));

export const EmptyBox = styled(Box)(({ theme }) => ({
  textAlign: "center",
  padding: theme.spacing(4, 2),
}));

export const Form = styled("form")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
}));

// The manual pagination comparison mounts this variant alongside the other catalogues.
export const ListPagination = TablePagination;
