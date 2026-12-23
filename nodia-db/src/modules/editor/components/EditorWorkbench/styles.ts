import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import MenuItem from "@mui/material/MenuItem";
import { alpha, styled } from "@mui/material/styles";
import { iconActionStyle } from "../../../../components/ActionIconButton";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";

export const Workbench = styled("section")(({ theme }) => ({
  minInlineSize: 0,
  display: "flex",
  flexDirection: "column",
  flex: 1,
  gap: theme.spacing(1),
  minBlockSize: 0,
}));

export const EditorToolGroups = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  alignItems: "center",
  maxInlineSize: "100%",
  gap: theme.spacing(0.75),
  "& .MuiToggleButton-root": { ...iconActionStyle(theme), minBlockSize: 44, minInlineSize: 44, border: 0 },
  "& .MuiToggleButton-root.Mui-selected": {
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.12),
    boxShadow: "inset 0 -2px currentColor",
  },
  "& button[data-primary-command]": {
    color: theme.palette.primary.main, fontWeight: 700,
    backgroundColor: alpha(theme.palette.primary.main, 0.075),
    "&:hover": { backgroundColor: alpha(theme.palette.primary.main, 0.14) },
  },
  "& [aria-haspopup='menu'][aria-expanded='true']": { backgroundColor: theme.palette.action.selected, color: theme.palette.primary.main },
  "& [data-editor-command-label]": { display: "none" },
  "@container (min-width: 50rem)": {
    "& [data-editor-command-label]": { display: "inline" },
  },
}));

export const EditorMenuButton = styled(Button)(({ theme }) => ({
  gap: theme.spacing(0.75),
  paddingInline: theme.spacing(1),
  color: theme.palette.text.primary,
}));

export const CommandItem = styled(MenuItem)(({ theme }) => ({
  "& .MuiListItemText-root": { minInlineSize: 0 },
  "& .MuiListItemText-primary": {
    fontSize: theme.typography.pxToRem(14), fontWeight: 600, lineHeight: 1.35,
  },
  "& .MuiListItemText-secondary": {
    fontSize: theme.typography.pxToRem(12), lineHeight: 1.4, maxInlineSize: "32ch",
  },
}));

export const CommandShortcut = styled("kbd")(({ theme }) => ({
  ...theme.typography.caption,
  marginInlineStart: theme.spacing(1),
  paddingInline: theme.spacing(0.625),
  color: theme.palette.text.secondary,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  whiteSpace: "nowrap",
  flexShrink: 0,
}));

export const PanelLedger = styled("ul")(({ theme }) => ({
  ...theme.typography.body2,
  listStyle: "none",
  padding: 0,
  margin: 0,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& > li": {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: theme.spacing(0.5, 1.5),
    minInlineSize: 0,
    padding: theme.spacing(1.25, 0.5),
    overflowWrap: "anywhere",
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
  },
  "& time": { color: theme.palette.text.secondary, fontVariantNumeric: "tabular-nums" },
  "& [data-entry-title]": { fontFamily: editorialTypographyScope["--nodia-editorial-display"], fontWeight: 600 },
  "& [data-state=undone]": { color: theme.palette.text.secondary },
}));

export const EditorColumns = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  minInlineSize: 0,
  minBlockSize: 0,
  flex: 1,
  [theme.breakpoints.up("sm")]: {
    "&[data-structure=true]": { gridTemplateColumns: "auto minmax(0, 1fr)" },
  },
}));

export const CanvasSlot = styled("div")({
  display: "grid",
  minInlineSize: 0,
  minBlockSize: 0,
  containerType: "inline-size",
});

export const EditorSurfaces = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  minBlockSize: 0,
  "&[data-dbml-open=true]": { gap: theme.spacing(1) },
  "@container (min-width: 48rem)": {
    "&[data-dbml-open=true]": { gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 1fr)" },
  },
}));

export const Inspector = styled("aside")(({ theme }) => ({
  contain: "size",
  display: "flex",
  flexDirection: "column",
  minInlineSize: 0,
  minBlockSize: 0,
  inlineSize: "clamp(16.5rem, 24vw, 22rem)",
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(0.75),
  backgroundColor: theme.palette.background.paper,
  "&[data-code=true]": { inlineSize: "clamp(17.5rem, 34vw, 30rem)" },
}));

export const InspectorHeading = styled("div")(({ theme }) => ({
  display: "flex",
  flex: "0 0 auto",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  padding: theme.spacing(0.25, 1.5),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& .MuiButton-root": { minBlockSize: 44, borderRadius: "0.15rem" },
}));

export const StructureDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiBackdrop-root": {
    backgroundColor: alpha("#080e18", theme.palette.mode === "dark" ? 0.72 : 0.46),
  },
  "& .MuiDrawer-paper": {
    boxSizing: "border-box",
    minBlockSize: 0,
    bottom: "var(--overlay-viewport-bottom, 0px)",
    blockSize: "min(75vh, 42rem)",
    "@supports (height: 100dvh)": { blockSize: "min(75dvh, 42rem)" },
    maxBlockSize: "calc(100% - var(--overlay-viewport-top, 0px) - var(--overlay-viewport-bottom, 0px))",
    paddingInlineStart: "env(safe-area-inset-left, 0px)",
    paddingInlineEnd: "env(safe-area-inset-right, 0px)",
    paddingBlockEnd: "env(safe-area-inset-bottom, 0px)",
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    borderRadius: `${theme.spacing(0.75)} ${theme.spacing(0.75)} 0 0`,
    backgroundColor: theme.palette.background.paper,
    backgroundImage: "none",
    overflow: "hidden",
  },
}));

export const InspectorFooter = styled("div")(({ theme }) => ({
  display: "flex",
  flex: "0 0 auto",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.5, 1),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& .MuiToggleButton-root": {
    display: "inline-flex",
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.625, 1),
    minBlockSize: 36,
    textTransform: "none",
    "&[aria-pressed=true]": { color: theme.palette.primary.main, fontWeight: 700 },
  },
  "@media (pointer: coarse)": {
    "& .MuiToggleButton-root, & .MuiIconButton-root": { minBlockSize: 44, minInlineSize: 44 },
  },
}));

export const CodePane = styled("div")(({ theme }) => {
  const color = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  const thumb = alpha(color, 0.2);
  return {
    minInlineSize: 0,
    minBlockSize: 0,
    flex: "1 1 auto",
    overflow: "auto",
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { background: thumb, borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { background: alpha(color, 0.35) },
    ".nodia-structure-panel & > aside": { border: 0, borderRadius: 0 },
  };
});
