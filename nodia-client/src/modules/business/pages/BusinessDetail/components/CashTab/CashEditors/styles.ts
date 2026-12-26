import { Box, Drawer, FormControlLabel, IconButton, Switch } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../../theme/editorialTypography";

export const EditorForm = styled("form")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  minWidth: 0,
  '& input[name="amount"]': { fontVariantNumeric: "tabular-nums" },
}));

export const SwitchWrapper = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1, 1.5),
  borderRadius: theme.editorial
    ? 0
    : typeof theme.shape.borderRadius === "number" ? theme.shape.borderRadius * 1.5 : 8,
  backgroundColor:
    theme.palette.mode === "dark"
      ? alpha(theme.palette.common.white, 0.03)
      : alpha(theme.palette.common.black, 0.02),
  border: `1px solid ${theme.palette.border?.default ?? theme.palette.divider}`,
}));

export const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  width: "100%",
  justifyContent: "space-between",
  "& .MuiFormControlLabel-label": {
    fontWeight: 600,
    fontSize: "0.875rem",
    color: theme.palette.text.primary,
  },
}));

export const StyledSwitch = styled(Switch)(({ theme }) => ({
  "& .MuiSwitch-switchBase.Mui-checked": {
    color: theme.palette.success.main,
    "&:hover": { backgroundColor: alpha(theme.palette.success.main, 0.08) },
  },
  "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
    backgroundColor: theme.palette.success.main,
  },
}));

export const QuickCategoryButton = styled(IconButton)(({ theme }) => ({
  width: 44,
  height: 44,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
}));

export const CategoryDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiDrawer-paper": {
    width: "min(100vw, 520px)",
    maxWidth: "100vw",
    boxSizing: "border-box",
    backgroundColor: theme.palette.background.paper,
    overflow: "hidden",
    ...(theme.editorial && {
      ...clientEditorialTypography,
      backgroundImage: "none",
      borderInlineStart: `1px solid ${theme.palette.divider}`,
    }),
  },
}));

export const DrawerHeader = styled("header")(({ theme }) => ({
  flexShrink: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(2),
  padding: theme.spacing(2, 3),
  borderBottom: `1px solid ${theme.palette.divider}`,
  ...(theme.editorial && {
    "& h2": {
      fontFamily: "var(--nodia-editorial-display)",
      fontWeight: 600,
      fontSize: "clamp(1.75rem, 3vw, 2rem)",
      lineHeight: 1.05,
    },
  }),
  [theme.breakpoints.down("sm")]: { padding: theme.spacing(1.5, 2) },
}));

export const DrawerBody = styled("div")(({ theme }) => {
  const scrollbar = theme.palette.mode === "dark" ? theme.palette.common.white : theme.palette.common.black;

  return {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(2),
    overflowY: "auto",
    overflowWrap: "anywhere",
    scrollbarWidth: "thin",
    scrollbarColor: `${alpha(scrollbar, 0.2)} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": {
      backgroundColor: alpha(scrollbar, 0.2),
      borderRadius: 9999,
      "&:hover": { backgroundColor: alpha(scrollbar, 0.35) },
    },
    padding: theme.spacing(2, 3),
    [theme.breakpoints.down("sm")]: { padding: theme.spacing(2) },
  };
});

export const CategoryList = styled("ul")(({ theme }) => ({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "grid",
  gap: theme.editorial ? 0 : theme.spacing(1),
  ...(theme.editorial && { borderTop: `1px solid ${theme.palette.divider}` }),
}));

export const CategoryRow = styled("li")(({ theme }) => ({
  minWidth: 0,
  padding: theme.editorial ? theme.spacing(1.25, 0) : theme.spacing(1.5),
  border: theme.editorial ? undefined : `1px solid ${theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
  ...(theme.editorial && { borderBottom: `1px solid ${theme.palette.divider}` }),
}));

export const CategoryRowHeader = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: theme.spacing(1),
}));

export const CategoryRowTitle = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  minWidth: 0,
  gap: theme.spacing(1),
}));

export const CategoryRowActions = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.5),
  "& .MuiIconButton-root": { width: 44, height: 44 },
}));

export const DrawerFooter = styled("footer")(({ theme }) => ({
  flexShrink: 0,
  display: "flex",
  justifyContent: "flex-end",
  gap: theme.spacing(1),
  padding: theme.spacing(2, 3),
  paddingBottom: `max(${theme.spacing(2)}, env(safe-area-inset-bottom))`,
  borderTop: `1px solid ${theme.palette.divider}`,
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column-reverse",
    paddingInline: theme.spacing(2),
    "& .MuiButton-root": { width: "100%" },
  },
}));
