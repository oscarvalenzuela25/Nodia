import { Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import { editorialActionStyle } from "../editorialActionStyle";

export const DialogShell = styled(Dialog)(({ theme }) => ({
  "& .MuiBackdrop-root": {
    backgroundColor: alpha("#080e18", theme.palette.mode === "dark" ? 0.72 : 0.46),
  },
  "& .MuiDialog-container": {
    boxSizing: "border-box",
    paddingBlockStart: "var(--overlay-viewport-top, 0px)",
    paddingBlockEnd: "var(--overlay-viewport-bottom, 0px)",
    container: "workspace-dialog / size",
  },
  "& .MuiDialog-paper": {
    margin: "var(--dialog-top) var(--dialog-right) var(--dialog-bottom) var(--dialog-left)",
    width: "calc(100% - var(--dialog-left) - var(--dialog-right))",
    maxHeight: "calc(100% - var(--dialog-top) - var(--dialog-bottom))",
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(0.75),
    backgroundImage: "none",
    boxShadow: theme.shadows[12],
    overflow: "hidden",
  },
  "--dialog-top": "max(var(--dialog-gutter), env(safe-area-inset-top, 0px))",
  "--dialog-right": "max(var(--dialog-gutter), env(safe-area-inset-right, 0px))",
  "--dialog-bottom": "max(var(--dialog-gutter), env(safe-area-inset-bottom, 0px))",
  "--dialog-left": "max(var(--dialog-gutter), env(safe-area-inset-left, 0px))",
  "--dialog-gutter": theme.spacing(4),
  [theme.breakpoints.down("sm")]: { "--dialog-gutter": theme.spacing(1.5) },
}));

export const FormLayout = styled("form")({
  flex: "1 1 auto",
  minBlockSize: 0,
  display: "flex",
  flexDirection: "column",
});

export const DialogHeader = styled("div")(({ theme }) => ({
  display: "flex",
  flex: "0 0 auto",
  alignItems: "flex-start",
  gap: theme.spacing(1),
  padding: theme.spacing(1.5, 2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.up("sm")]: { gap: theme.spacing(1.5), padding: theme.spacing(2, 3) },
  "@container workspace-dialog (max-height: 27rem)": { paddingBlock: theme.spacing(0.5) },
}));

export const DialogText = styled("div")(({ theme }) => ({
  flex: "1 1 auto",
  alignSelf: "center",
  minInlineSize: 0,
  overflowWrap: "anywhere",
  "& > p": { marginBlockStart: theme.spacing(0.375) },
}));

export const DialogHeading = styled(DialogTitle)(({ theme }) => ({
  padding: 0,
  fontFamily: editorialTypographyScope["--nodia-editorial-display"],
  fontWeight: 600,
  fontSize: theme.typography.pxToRem(24),
  lineHeight: 1.1,
  [theme.breakpoints.up("sm")]: { fontSize: theme.typography.pxToRem(28) },
}));

export const DialogMark = styled("span")(({ theme }) => ({
  flex: "0 0 auto",
  marginBlock: theme.spacing(0.5),
  display: "grid",
  placeItems: "center",
  width: 36,
  height: 36,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.action.hover,
  color: theme.palette.primary.main,
  border: `1px solid ${theme.palette.divider}`,
  "& .MuiSvgIcon-root": { fontSize: 20 },
}));

export const DialogBody = styled(DialogContent)(({ theme }) => {
  const ink = theme.palette.mode === "dark" ? "#fff" : "#000";
  return {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    alignContent: "start",
    gap: theme.spacing(1.5),
    minBlockSize: 0,
    padding: theme.spacing(2),
    scrollPaddingBlock: theme.spacing(1),
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
    scrollbarColor: `${alpha(ink, 0.2)} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { borderRadius: 9999, backgroundColor: alpha(ink, 0.2) },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(ink, 0.35) },
    [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5, 3) },
    "@container workspace-dialog (max-height: 27rem)": { paddingBlock: theme.spacing(1) },
  };
});

export const DialogFooter = styled(DialogActions)(({ theme }) => ({
  flex: "0 0 auto",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  padding: theme.spacing(1.5, 2),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  backgroundColor: alpha(theme.palette.text.primary, 0.025),
  "& > :not(:first-of-type)": { marginInlineStart: 0 },
  "& .MuiButton-root": { ...editorialActionStyle, minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    "& > .MuiButton-root": { flex: "1 1 9rem", minInlineSize: 0 },
    "& > .MuiButton-contained": { flexBasis: "100%" },
  },
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
  "@container workspace-dialog (max-height: 27rem)": {
    paddingBlock: theme.spacing(0.5),
    gap: theme.spacing(0.5),
  },
}));

export const Section = styled("div")(({ theme }) => ({
  minInlineSize: 0,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignContent: "start",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2) },
}));

export const SectionHeading = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.375),
  overflowWrap: "anywhere",
  "& > h3": { fontWeight: 700 },
}));
