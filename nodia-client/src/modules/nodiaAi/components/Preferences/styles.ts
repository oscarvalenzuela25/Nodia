import { Box, Drawer } from "@mui/material";
import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
import { ScrollArea } from "../../pages/NodiaAI/styles";

export const PreferencesDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiDrawer-paper": {
    ...clientEditorialTypography,
    width: "min(100vw, 560px)",
    maxWidth: "100vw",
    boxSizing: "border-box",
    background: theme.palette.background.paper,
    paddingInlineEnd: "env(safe-area-inset-right)",
    borderInlineStart: `1px solid ${theme.palette.divider}`,
  },
}));
export const Header = styled(Box)(({ theme }) => ({
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: theme.spacing(2), padding: theme.spacing(2, 3), borderBottom: `1px solid ${theme.palette.divider}`,
  flexShrink: 0,
  "& h2": { fontFamily: "var(--nodia-editorial-display)", fontWeight: 700, fontSize: "1.75rem", lineHeight: 1.05 },
  "& button": { minWidth: 44, minHeight: 44 },
  [theme.breakpoints.down("sm")]: { padding: theme.spacing(2) },
}));
export const Content = styled(ScrollArea)(({ theme }) => ({
  flex: 1, display: "flex", flexDirection: "column", gap: theme.spacing(2), padding: theme.spacing(3),
  paddingBottom: `max(${theme.spacing(3)}, env(safe-area-inset-bottom))`,
  "& > *": { flexShrink: 0 },
  "& .MuiAlert-root": { minWidth: 0, flexWrap: "wrap" },
  "& .MuiAlert-message": { minWidth: 0, overflowWrap: "anywhere" },
  "& .MuiAlert-action button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    padding: theme.spacing(2),
    paddingBottom: `max(${theme.spacing(2)}, env(safe-area-inset-bottom))`,
    "& .MuiAlert-action": { width: "100%", margin: 0, padding: 0 },
    "& .MuiAlert-action button": { width: "100%" },
  },
}));
export const Card = styled("article")(({ theme }) => ({
  minWidth: 0, overflowWrap: "anywhere", display: "flex", flexDirection: "column", gap: theme.spacing(1),
  paddingBlockStart: theme.spacing(2), borderBlockStart: `1px solid ${theme.palette.divider}`,
}));
export const Actions = styled(Box)(({ theme }) => ({
  display: "flex", flexWrap: "wrap", gap: theme.spacing(1), "& button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { flexDirection: "column", "& button": { width: "100%" } },
}));
