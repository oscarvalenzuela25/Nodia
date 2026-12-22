import { Dialog, DialogActions, DialogContent } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { editorialActionStyle } from "../editorialActionStyle";

export const DialogShell = styled(Dialog)(({ theme }) => ({
  "& .MuiBackdrop-root": {
    backgroundColor: alpha("#080e18", theme.palette.mode === "dark" ? 0.72 : 0.46),
  },
  "& .MuiDialog-paper": {
    margin: "var(--dialog-gutter)",
    width: "calc(100% - 2 * var(--dialog-gutter))",
    maxHeight: "calc(100vh - 2 * var(--dialog-gutter))",
    "@supports (height: 100dvh)": { maxHeight: "calc(100dvh - 2 * var(--dialog-gutter))" },
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.spacing(2.5),
    backgroundImage: "none",
    boxShadow: theme.shadows[12],
    overflow: "hidden",
  },
  "--dialog-gutter": theme.spacing(4),
  [theme.breakpoints.down("sm")]: {
    "--dialog-gutter": "max(0.75rem, env(safe-area-inset-top, 0px), env(safe-area-inset-bottom, 0px), env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))",
  },
}));

export const FormLayout = styled("form")({
  minBlockSize: 0,
  display: "flex",
  flexDirection: "column",
});

export const DialogHeader = styled("div")(({ theme }) => ({
  display: "flex",
  flex: "0 0 auto",
  alignItems: "center",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2, 2, 1.75),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  backgroundImage: `linear-gradient(110deg, ${alpha(theme.palette.primary.main, 0.11)}, transparent 70%)`,
  "& .MuiDialogTitle-root": { fontWeight: 750, lineHeight: 1.3, overflowWrap: "anywhere" },
  "& .MuiDialogTitle-root + p": { marginBlockStart: theme.spacing(0.375) },
  "& .MuiIconButton-root": { flexShrink: 0, minWidth: 44, minHeight: 44, borderRadius: theme.spacing(1.25) },
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5, 3, 2) },
}));

export const DialogMark = styled("span")(({ theme }) => ({
  flex: "0 0 auto",
  display: "grid",
  placeItems: "center",
  width: 42,
  height: 42,
  borderRadius: theme.spacing(1.5),
  backgroundColor: alpha(theme.palette.primary.main, 0.12),
  color: theme.palette.primary.main,
  border: `1px solid ${alpha(theme.palette.primary.main, 0.28)}`,
  "& .MuiSvgIcon-root": { fontSize: 22 },
}));

export const DialogBody = styled(DialogContent)(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(1.75),
  padding: theme.spacing(2),
  overscrollBehavior: "contain",
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5, 3) },
}));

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
}));

export const Section = styled("div")(({ theme }) => ({
  minInlineSize: 0,
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(1.5),
  padding: theme.spacing(1.75),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.75),
  backgroundColor: alpha(theme.palette.text.primary, 0.025),
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2) },
}));
