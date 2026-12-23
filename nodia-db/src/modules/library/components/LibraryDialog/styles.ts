import { ButtonBase, DialogActions, DialogContent, Drawer } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import ActionIconButton from "../../../../components/ActionIconButton";
import EditorialAlert from "../../../../components/EditorialAlert";

export const LibraryDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiDrawer-paper": {
    boxSizing: "border-box",
    inlineSize: "min(100%, 33rem)",
    top: "var(--overlay-viewport-top, 0px)",
    blockSize: "calc(100vh - var(--overlay-viewport-top, 0px) - var(--overlay-viewport-bottom, 0px))",
    "@supports (height: 100dvh)": {
      blockSize: "calc(100dvh - var(--overlay-viewport-top, 0px) - var(--overlay-viewport-bottom, 0px))",
    },
    overflow: "hidden",
    paddingBlockStart: "env(safe-area-inset-top, 0px)",
    paddingInlineStart: "env(safe-area-inset-left, 0px)",
    paddingInlineEnd: "env(safe-area-inset-right, 0px)",
    borderInlineStart: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.background.paper,
    backgroundImage: "none",
    [theme.breakpoints.down("sm")]: { borderInlineStart: 0 },
  },
  "& .MuiBackdrop-root": {
    backgroundColor: alpha("#080e18", theme.palette.mode === "dark" ? 0.72 : 0.46),
  },
}));

export const DrawerHeader = styled("div")(({ theme }) => ({
  display: "flex",
  flex: "0 0 auto",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  padding: theme.spacing(1.5, 2, 1),
  "& h2": { display: "flex", alignItems: "center", gap: theme.spacing(1) },
  "& h2 > svg": { flexShrink: 0 },
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
}));

export const DrawerContent = styled(DialogContent)(({ theme }) => {
  const ink = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  const thumb = alpha(ink, 0.2);
  return {
    minBlockSize: 0,
    overscrollBehavior: "contain",
    padding: theme.spacing(2),
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { backgroundColor: thumb, borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(ink, 0.35) },
    [theme.breakpoints.up("sm")]: { padding: theme.spacing(2, 3) },
  };
});

export const DrawerActions = styled(DialogActions)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  flex: "0 0 auto",
  justifyContent: "space-between",
  gap: theme.spacing(0.5, 1),
  padding: theme.spacing(1, 2),
  paddingBlockEnd: `max(${theme.spacing(1)}, env(safe-area-inset-bottom, 0px))`,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& .MuiButton-root": { minBlockSize: 44, margin: 0, textAlign: "start" },
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
}));

export const DrawerTools = styled("div")(({ theme }) => ({
  display: "grid",
  flex: "0 0 auto",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  padding: theme.spacing(0.5, 2, 2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& .MuiButton-root": { minBlockSize: 44 },
  "& .MuiInputBase-root": { minBlockSize: 44 },
  [theme.breakpoints.up("sm")]: {
    paddingInline: theme.spacing(3),
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
}));

export const SourceCard = styled("section")(({ theme }) => ({
  minInlineSize: 0,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  backgroundColor: alpha(theme.palette.text.primary, 0.025),
}));

export const SourceHeading = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: theme.spacing(0.25),
  padding: theme.spacing(0.5, 0.75),
}));

export const SourceToggle = styled(ButtonBase)(({ theme }) => ({
  inlineSize: "100%",
  minBlockSize: 44,
  display: "flex",
  justifyContent: "flex-start",
  gap: theme.spacing(0.75),
  padding: theme.spacing(0.5, 0.75),
  borderRadius: "0.15rem",
  color: theme.palette.text.primary,
  textAlign: "start",
  fontSize: theme.typography.pxToRem(14),
  fontWeight: 700,
  lineHeight: 1.25,
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "& > svg": { flexShrink: 0, color: theme.palette.text.secondary },
  "&[aria-expanded='false'] > svg": { transform: "rotate(-90deg)" },
  "& .source-icon": { display: "flex", color: theme.palette.primary.main },
}));

export const SourceCount = styled("span")(({ theme }) => ({
  flexShrink: 0,
  padding: theme.spacing(0.25, 0.75),
  borderRadius: theme.spacing(2),
  color: theme.palette.text.secondary,
  backgroundColor: theme.palette.action.selected,
  fontSize: theme.typography.pxToRem(12),
  fontVariantNumeric: "tabular-nums",
}));

export const SourceBody = styled("div")(({ theme }) => ({
  "&:not([hidden])": { display: "grid" },
  gap: theme.spacing(1.25),
  padding: theme.spacing(1.25),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
}));

export const RecordOpen = styled(ButtonBase)(({ theme }) => ({
  gridArea: "1 / 1",
  minInlineSize: 0,
  display: "flex",
  justifyContent: "flex-start",
  gap: theme.spacing(1.25),
  padding: theme.spacing(1.5, 1.75),
  paddingInlineEnd: theme.spacing(6.5),
  minBlockSize: 64,
  textAlign: "start",
  borderRadius: "0.15rem",
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "& .record-icon": {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    inlineSize: 36,
    blockSize: 36,
    borderRadius: "0.15rem",
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.13),
  },
}));

export const RecordActions = styled(ActionIconButton)(({ theme }) => ({
  gridArea: "1 / 1",
  alignSelf: "center",
  justifySelf: "end",
  zIndex: 1,
  marginInlineEnd: theme.spacing(0.25),
}));

export const RecordList = styled("ul")(({ theme }) => ({
  display: "grid",
  listStyle: "none",
  padding: 0,
  margin: 0,
  gap: theme.spacing(1),
}));

export const RecordTitle = styled("span")(({ theme }) => ({
  minInlineSize: 0,
  fontFamily: editorialTypographyScope["--nodia-editorial-display"],
  fontSize: theme.typography.pxToRem(17),
  fontWeight: 600,
  lineHeight: 1.2,
  overflowWrap: "anywhere",
}));

export const RecordItem = styled("li")(({ theme }) => ({
  containerType: "inline-size",
  minInlineSize: 0,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  padding: theme.spacing(1.25, 1.5),
  backgroundColor: theme.palette.background.paper,
  "& .MuiButton-root, & .MuiIconButton-root": { minHeight: 44, minWidth: 44 },
  "&[data-library-record]": { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", padding: 0 },
  "&[data-current]": { borderColor: theme.palette.primary.main },
}));

export const RecordBody = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  alignItems: "start",
  "& bdi": { overflowWrap: "anywhere" },
  "@container (min-width: 24rem)": {
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
}));

export const TransferVersions = styled("dl")(({ theme }) => ({
  margin: 0,
  "& > div": {
    display: "grid",
    gridTemplateColumns: "minmax(5rem, 0.42fr) minmax(0, 1fr)",
    gap: theme.spacing(0.75),
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    paddingBlock: theme.spacing(0.625),
    fontSize: theme.typography.pxToRem(13),
    lineHeight: 1.45,
  },
  "& dt": { color: theme.palette.text.secondary },
  "& dd": { margin: 0, overflowWrap: "anywhere" },
}));
export const NoticePanel = styled("div")(({ theme }) => ({
  display: "grid",
  alignItems: "center",
  minBlockSize: theme.spacing(8.5),
  padding: theme.spacing(1.25, 1.5),
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.secondary,
  fontSize: theme.typography.pxToRem(14),
  lineHeight: 1.45,
  overflowWrap: "anywhere",
}));

export const ListingArea = styled("div")(({ theme }) => ({
  minInlineSize: 0,
  minBlockSize: theme.spacing(8.5),
}));

export const ProgressTrack = styled("div")({
  blockSize: 2,
  flexShrink: 0,
  "& .MuiLinearProgress-root": { blockSize: "100%" },
});

export const ListingAlert = styled(EditorialAlert)(({ theme }) => ({
  "& .MuiAlert-action": { flexShrink: 0, marginInlineEnd: 0, paddingBlockStart: 0 },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    "& .MuiAlert-action": { gridColumn: 2, justifySelf: "start", margin: 0, padding: 0 },
  },
}));

export const FileInput = styled("input")({
  display: "none",
});
