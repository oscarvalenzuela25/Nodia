import { Box, Paper } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { compactTableColors, compactTableFrame } from "@nodia/ui-preferences/theme";

export const StorePanel = styled(Paper)(({ theme }) => ({
  position: "relative",
  display: "grid",
  gap: theme.spacing(2),
  minWidth: 0,
  gridTemplateColumns: "minmax(0, 1fr)",
  backgroundColor: "transparent",
  padding: theme.spacing(2),
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(3) },
}));

export const FieldGrid = styled("div")(({ theme }) => ({
  display: "grid",
  minWidth: 0,
  gap: theme.spacing(2),
  gridTemplateColumns: "minmax(0, 1fr)",
  [theme.breakpoints.up("sm")]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
}));

export const SectionPanel = styled(Paper)(({ theme }) => ({
  display: "grid",
  minWidth: 0,
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  padding: theme.spacing(2),
  overflowWrap: "anywhere",
}));

export const CategoryCard = styled(Paper)(({ theme }) => ({
  display: "grid",
  alignItems: "center",
  minWidth: 0,
  gap: theme.spacing(1.5),
  padding: theme.spacing(2),
  overflowWrap: "anywhere",
  [theme.breakpoints.up("sm")]: { gridTemplateColumns: "minmax(0, 1fr) auto" },
}));

export const CardActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.up("sm")]: { flexDirection: "row" },
}));

export const TableResults = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  "&:empty": { display: "none" },
  "&:has(> .MuiTableContainer-root)": {
    ...compactTableFrame(theme),
    gap: 0,
    "& > .MuiTableContainer-root :where(.MuiTable-root > tbody:last-of-type > tr:last-of-type > .MuiTableCell-root)": {
      borderBottomWidth: 0,
    },
    "& > .MuiTableContainer-root + *": {
      borderBlockStart: `1px solid ${compactTableColors(theme).divider}`,
      padding: theme.spacing(1, 2),
    },
  },
}));

export const ActivityControl = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  minHeight: 44,
  padding: theme.spacing(0.5, 1),
  backgroundColor: alpha(theme.palette.text.primary, 0.035),
  border: "1px solid " + theme.palette.divider,
  borderRadius: theme.shape.borderRadius,
  "& .MuiFormControlLabel-root": { margin: 0, width: "100%", justifyContent: "space-between", gap: theme.spacing(1) },
  "& .MuiFormControlLabel-label": { fontWeight: 600, overflowWrap: "anywhere" },
}));
