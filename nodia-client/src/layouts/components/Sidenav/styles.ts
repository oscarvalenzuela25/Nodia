import {
  Drawer,
  ListItemButton,
  List,
  ListItemText,
  Box,
} from "@mui/material";
import { styled, alpha, getContrastRatio } from "@mui/material/styles";

export const DRAWER_WIDTH = 272;
export const DRAWER_COLLAPSED_WIDTH = 88;

export const SidenavDrawer = styled(Drawer, {
  shouldForwardProp: (prop) => prop !== "collapsed" && prop !== "demo" && prop !== "split",
})<{ collapsed?: boolean; demo?: boolean; split?: boolean }>(({ theme, collapsed, demo, split }) => ({
  width: collapsed ? DRAWER_COLLAPSED_WIDTH : DRAWER_WIDTH,
  flexShrink: 0,
  "& .MuiDrawer-paper": {
    width: collapsed ? DRAWER_COLLAPSED_WIDTH : DRAWER_WIDTH,
    boxSizing: "border-box",
    padding: split ? 0 : collapsed ? "16px 8px" : "16px",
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
    ...(split && { overflow: "hidden" }),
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

export const SplitNavigation = styled("nav")({
  display: "grid",
  gridTemplateColumns: "64px minmax(0, 1fr)",
  flex: 1,
  minHeight: 0,
});

export const NavigationRail = styled("div")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  minHeight: 0,
  borderInlineEnd: `1px solid ${theme.palette.divider}`,
  backgroundColor: alpha(
    theme.palette.mode === "dark" ? "#000" : theme.palette.text.primary,
    theme.palette.mode === "dark" ? 0.18 : 0.035,
  ),
}));

export const RailBrand = styled(LogoTitle)({
  display: "grid",
  minHeight: 64,
  placeItems: "center",
  fontSize: "26px",
  letterSpacing: 0,
  userSelect: "none",
});

export const RailItems = styled(List)(({ theme }) => ({
  overflow: "auto",
  padding: theme.spacing(0, 0.5, 1),
  "& > li + li": { marginTop: theme.spacing(0.5) },
  "& > li[data-group-start]": {
    marginTop: theme.spacing(1),
    paddingTop: theme.spacing(1),
    borderBlockStart: `1px solid ${theme.palette.divider}`,
  },
}));

export const RailButton = styled(ListItemButton)(({ theme }) => {
  const accent = theme.palette.tertiary?.main;
  const groupColor = accent && getContrastRatio(theme.palette.background.paper, accent) >= 4.5
    ? accent
    : theme.palette.text.primary;
  return {
    width: 44,
    flexGrow: 0,
    minHeight: 44,
    marginInline: "auto",
    padding: 0,
    justifyContent: "center",
    border: "1px solid transparent",
    borderRadius: theme.shape.borderRadius,
    color: theme.palette.text.secondary,
    "&.Mui-focusVisible": { outlineOffset: -2 },
    "&.Mui-selected, &.Mui-selected:hover": {
      backgroundColor: alpha(theme.palette.primary.main, 0.14),
      borderColor: alpha(theme.palette.primary.main, 0.54),
      color: theme.palette.text.primary,
    },
    "&[aria-pressed='true']": { color: groupColor },
  };
});

export const NavigationPanel = styled("section")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  minHeight: 0,
  padding: theme.spacing(1, 0, 0),
}));

export const PanelHeading = styled("h2")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  margin: theme.spacing(0, 1.25, 0.75),
  minHeight: 48,
  padding: theme.spacing(0.5),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  fontSize: theme.typography.pxToRem(16),
  lineHeight: 1.3,
  fontWeight: 700,
  overflowWrap: "anywhere",
  "& > svg": { fontSize: 18, flexShrink: 0, color: theme.palette.text.secondary },
}));

export const PanelItems = styled(List)(({ theme }) => ({
  overflow: "auto",
  padding: theme.spacing(0.25, 1.25, 1),
}));

export const PanelItemButton = styled(ListItemButton)(({ theme }) => ({
  minHeight: 44,
  gap: theme.spacing(1),
  marginBottom: theme.spacing(0.5),
  padding: theme.spacing(0.75, 1),
  border: "1px solid transparent",
  borderRadius: theme.shape.borderRadius,
  color: theme.palette.text.primary,
  "& .MuiListItemIcon-root": { minWidth: 0, color: theme.palette.text.secondary },
  "& .MuiSvgIcon-root": { fontSize: 18 },
  "& .MuiTypography-root": { overflowWrap: "anywhere", whiteSpace: "normal" },
  "&.Mui-selected, &.Mui-selected:hover": {
    borderColor: alpha(theme.palette.primary.main, 0.54),
    backgroundColor: alpha(theme.palette.primary.main, 0.15),
    "& .MuiListItemIcon-root": { color: "inherit" },
    "& .MuiTypography-root": { fontWeight: 700 },
  },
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

export const NavItemButton = styled(ListItemButton)(({ theme }) => ({
  borderRadius: typeof theme.shape.borderRadius === "number" ? theme.shape.borderRadius * 1.5 : 8,
  padding: theme.spacing(1, 1.5),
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
