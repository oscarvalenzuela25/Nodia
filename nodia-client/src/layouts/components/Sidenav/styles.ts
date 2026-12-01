import {
  Drawer,
  ListItemButton,
  ListSubheader,
  ListItemText,
  Box,
} from "@mui/material";
import { styled, alpha } from "@mui/material/styles";

export const DRAWER_WIDTH = 272;
export const DRAWER_COLLAPSED_WIDTH = 88;

export const SidenavDrawer = styled(Drawer, {
  shouldForwardProp: (prop) => prop !== "collapsed" && prop !== "demo",
})<{ collapsed?: boolean; demo?: boolean }>(({ theme, collapsed, demo }) => ({
  width: collapsed ? DRAWER_COLLAPSED_WIDTH : DRAWER_WIDTH,
  flexShrink: 0,
  "& .MuiDrawer-paper": {
    width: collapsed ? DRAWER_COLLAPSED_WIDTH : DRAWER_WIDTH,
    boxSizing: "border-box",
    padding: collapsed ? "16px 8px" : "16px",
    overflowX: "hidden",
    backgroundImage: "none",
    ...(demo && {
      overflowY: "auto",
      maxWidth: "85vw",
      scrollbarWidth: "thin",
      scrollbarColor: `${alpha(theme.palette.mode === "dark" ? "#fff" : "#000", 0.2)} transparent`,
      "&::-webkit-scrollbar": { width: 6, height: 6 },
      "&::-webkit-scrollbar-track": { background: "transparent !important" },
      "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
      "&::-webkit-scrollbar-thumb": {
        borderRadius: 9999,
        backgroundColor: alpha(theme.palette.mode === "dark" ? "#fff" : "#000", 0.2),
        "&:hover": { backgroundColor: alpha(theme.palette.mode === "dark" ? "#fff" : "#000", 0.35) },
      },
      "& .MuiListItemButton-root": { minHeight: 44 },
      "& .MuiListItemButton-root:focus-visible": {
        outline: `2px solid ${theme.palette.primary.main}`,
        outlineOffset: 2,
      },
    }),
    "@media (prefers-reduced-motion: no-preference)": {
      transition: theme.transitions.create("width", {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.enteringScreen,
      }),
    },
  },
}));

export const LogoContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: theme.spacing(1, 0),
  width: "100%",
  userSelect: "none",
}));

export const LogoTitle = styled("h1")(({ theme }) => ({
  fontFamily: '"Karmatic Arcade", monospace, sans-serif',
  fontSize: "48px",
  fontWeight: 400,
  letterSpacing: "0.08em",
  background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.tertiary?.main ?? theme.palette.secondary.main} 100%)`,
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  textAlign: "center",
  lineHeight: 1.2,
  margin: 0,
  textTransform: "none",
  display: "inline-block",
}));

export const NavHeader = styled(ListSubheader)(({ theme }) => ({
  fontWeight: 600,
  fontSize: "16px",
  lineHeight: 1.5,
  padding: theme.spacing(0, 1.5),
  marginTop: theme.spacing(3),
  marginBottom: "12px",
  backgroundColor: "transparent",
  whiteSpace: "nowrap",
  color: theme.palette.text.secondary,
}));

export const ModuleHeaderButton = styled(ListItemButton)(({ theme }) => ({
  borderRadius: typeof theme.shape.borderRadius === "number" ? theme.shape.borderRadius * 1.5 : 8,
  padding: theme.spacing(1, 1.5),
  marginTop: theme.spacing(1.5),
  marginBottom: theme.spacing(0.5),
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  width: "100%",
  boxSizing: "border-box",
  color: theme.palette.text.secondary,
  transition: theme.transitions.create(
    ["background-color", "color"],
    { duration: theme.transitions.duration.shorter }
  ),
  "&:hover": {
    backgroundColor:
      theme.palette.mode === "dark"
        ? "rgba(255,255,255,0.05)"
        : "rgba(0,0,0,0.04)",
    color: theme.palette.text.primary,
    "& .MuiListItemIcon-root": {
      color: theme.palette.primary.main,
    },
  },
}));

export const ModuleHeaderText = styled(ListItemText)({
  whiteSpace: "nowrap",
  margin: 0,
  "& .MuiTypography-root": {
    fontSize: "0.9rem",
    fontWeight: 500,
    letterSpacing: "-0.01em",
    color: "inherit",
  },
});

export const NavItemButton = styled(ListItemButton, {
  shouldForwardProp: (prop) => prop !== "isSubItem",
})<{ isSubItem?: boolean }>(({ theme, isSubItem }) => ({
  borderRadius: typeof theme.shape.borderRadius === "number" ? theme.shape.borderRadius * 1.5 : 8,
  padding: theme.spacing(1, 1.5),
  ...(isSubItem && {
    paddingLeft: "24px",
  }),
  marginBottom: theme.spacing(0.5),
  width: "100%",
  boxSizing: "border-box",
  transition: theme.transitions.create(["background-color", "color", "box-shadow"], {
    duration: theme.transitions.duration.shorter,
  }),
  "&:hover": {
    backgroundColor: theme.palette.mode === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
    "& .MuiListItemIcon-root, & .MuiTypography-root": {
      color: theme.palette.primary.main,
    },
  },
  "&.Mui-selected": {
    backgroundColor: theme.palette.primary.main,
    boxShadow: `inset 0 1px 0 ${alpha(theme.palette.primary.contrastText, 0.14)}`,
    "& .MuiListItemIcon-root, & .MuiTypography-root": {
      color: theme.palette.primary.contrastText,
      fontWeight: 700,
    },
    "&:hover": {
      backgroundColor: theme.palette.primary.main,
      boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.contrastText, 0.4)}`,
    },
  },
}));

export const NavItemText = styled(ListItemText)({
  whiteSpace: "nowrap",
  margin: 0,
  "& .MuiTypography-root": {
    fontSize: "0.9rem",
    fontWeight: 500,
    letterSpacing: "-0.01em",
  },
});
