import { Drawer, FormControlLabel } from "@mui/material";
import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";

export const ChecklistDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiDrawer-paper": {
    ...(theme.editorial && clientEditorialTypography),
    width: "100%",
    maxWidth: "100%",
    overflow: "hidden",
    backgroundColor: theme.palette.background.default,
    backgroundImage: "none",
    [theme.breakpoints.up("sm")]: { width: 480 },
  },
}));

export const DrawerHeader = styled("header")(({ theme }) => ({
  flexShrink: 0,
  display: "grid",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2),
  borderBottom: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
  "@media (max-height: 400px)": { paddingBlock: theme.spacing(1.5), gap: theme.spacing(1) },
}));

export const DrawerTitle = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "start",
  gap: theme.spacing(1.5),
  "& h2": {
    margin: 0,
    fontFamily: theme.editorial ? "var(--nodia-editorial-display)" : theme.typography.fontFamily,
    fontWeight: 600,
    fontSize: "clamp(1.5rem, 1.25rem + 1vw, 2rem)",
    lineHeight: 1.1,
    overflowWrap: "anywhere",
    "@media (max-height: 480px)": {
      display: "-webkit-box",
      WebkitBoxOrient: "vertical",
      WebkitLineClamp: 3,
      overflow: "hidden",
    },
    "@media (max-height: 400px)": { WebkitLineClamp: 2 },
  },
}));

export const DrawerContent = styled("div")(({ theme }) => ({
  flex: "1 1 auto",
  minHeight: 0,
  overflowY: "auto",
  overscrollBehavior: "contain",
  padding: theme.spacing(1.5, 2),
  paddingBottom: `max(${theme.spacing(2)}, env(safe-area-inset-bottom))`,
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
  "& > [data-checklist-read-error]": {
    marginBottom: theme.spacing(1.5),
    "& button": { minHeight: 44 },
  },
}));

export const CheckRow = styled("li")(({ theme }) => ({
  minWidth: 0,
  borderBottom: `1px solid ${theme.palette.divider}`,
}));

export const CheckControl = styled(FormControlLabel)(({ theme }) => ({
  width: "100%",
  margin: 0,
  alignItems: "flex-start",
  minHeight: 44,
  minWidth: 0,
  "&:hover:not(.Mui-disabled)": { backgroundColor: theme.palette.action.hover },
  "&:has(.Mui-checked)": { backgroundColor: theme.palette.action.selected },
  "&:has(:focus-visible)": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
}));

export const CheckItemText = styled("span")(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  padding: theme.spacing(1.25, 0.75),
  display: "grid",
  alignItems: "start",
  gap: theme.spacing(0.25),
  overflowWrap: "anywhere",
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    columnGap: theme.spacing(1.5),
  },
  "& .checklist-quantity": {
    fontVariantNumeric: "tabular-nums",
    [theme.breakpoints.up("sm")]: { textAlign: "end" },
  },
}));
