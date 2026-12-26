import Tabs from "@mui/material/Tabs";
import { alpha, styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../theme/editorialTypography";

export const PreviewPage = styled("section")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(2),
  minWidth: 0,
  overflowWrap: "anywhere",
  "&[data-demo-chat], &[data-demo-teacher]": clientEditorialTypography,
}));

export const PreviewHeading = styled("h1")(({ theme }) => ({
  ...theme.typography.h4,
  margin: 0,
  color: theme.palette.text.primary,
  fontSize: "1.5rem",
  fontWeight: 700,
  [theme.breakpoints.up("sm")]: { fontSize: "1.875rem" },
  "[data-demo-chat] &, [data-demo-teacher] &": {
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "clamp(2rem, 1.45rem + 1.8vw, 3.25rem)",
    fontWeight: 600,
    lineHeight: 1.1,
    paddingBlockEnd: theme.spacing(1.5),
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
  },
}));

export const PreviewStage = styled("div")(({ theme }) => ({
  position: "relative",
  display: "grid",
  isolation: "isolate",
  gridTemplateColumns: "minmax(0, 1fr)",
  padding: theme.spacing(2),
  minHeight: 352,
  "& > *": { gridArea: "1 / 1" },
  [theme.breakpoints.up("sm")]: { minHeight: 440, padding: theme.spacing(3) },
  [theme.breakpoints.down("sm")]: {
    "[data-demo-chat] &": {
      display: "flex",
      flexDirection: "column",
      minHeight: 0,
      padding: 0,
      gap: theme.spacing(2),
    },
  },
}));

export const Backdrop = styled("div")(({ theme }) => ({
  position: "absolute",
  inset: 0,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  overflow: "hidden",
  borderRadius: theme.spacing(2),
  opacity: 0.62,
  pointerEvents: "none",
  "[data-demo-chat] &": { borderRadius: 0 },
  [theme.breakpoints.down("sm")]: {
    "[data-demo-chat] &": { position: "relative", inset: "auto", order: 1, minHeight: 168 },
  },
}));

export const PlainStage = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  minHeight: 320,
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.default,
  backgroundImage: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.06)}, transparent 55%)`,
  "[data-demo-teacher] &": { borderRadius: 0, backgroundImage: "none" },
}));

export const AccessCard = styled("div")(({ theme }) => ({
  zIndex: 1,
  alignSelf: "center",
  justifySelf: "center",
  display: "grid",
  justifyItems: "center",
  gap: theme.spacing(2),
  width: "100%",
  maxWidth: 400,
  boxSizing: "border-box",
  padding: theme.spacing(2),
  color: theme.palette.text.primary,
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  boxShadow: theme.shadows[5],
  textAlign: "center",
  "& h2": { fontWeight: 650, lineHeight: 1.35 },
  "& .MuiButton-root": { minHeight: 44, width: "100%" },
  "[data-demo-chat] &": {
    maxWidth: 420,
    borderRadius: 0,
    boxShadow: "none",
    "& h2": { fontFamily: "var(--nodia-editorial-display)", fontSize: "1.65rem", lineHeight: 1.15 },
  },
  "[data-demo-teacher] &": {
    borderRadius: 0,
    boxShadow: "none",
    "& h2": { fontFamily: "var(--nodia-editorial-display)", fontSize: "1.65rem", lineHeight: 1.15 },
  },
  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(3),
    "& .MuiButton-root": { width: "auto" },
  },
}));

export const NoticeMark = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  width: 44,
  height: 44,
  color: theme.palette.primary.main,
  backgroundColor: alpha(theme.palette.primary.main, 0.1),
  borderRadius: theme.spacing(1.5),
}));

export const ChatWorkspace = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  gridTemplateColumns: "minmax(0, 1fr)",
  [theme.breakpoints.up("md")]: { gridTemplateColumns: "minmax(140px, 244px) minmax(0, 1fr)" },
}));

export const ChatHistoryFrame = styled("div")(({ theme }) => ({
  display: "none",
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
  "[data-demo-chat] &": { borderRadius: 0, borderWidth: 0, borderInlineEndWidth: 1, backgroundColor: "transparent" },
  backgroundImage: `linear-gradient(${alpha(theme.palette.primary.main, 0.07)}, transparent 112px)`,
  [theme.breakpoints.up("md")]: { display: "flex", alignItems: "flex-start", gap: theme.spacing(1) },
}));

export const ChatCanvas = styled("div")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "flex-end",
  minWidth: 0,
  padding: theme.spacing(0, 0, 2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.default,
  textAlign: "center",
  "[data-demo-chat] &": { borderRadius: 0 },
}));

export const ChatComposerFrame = styled("div")(({ theme }) => ({
  width: "calc(100% - 32px)",
  maxWidth: 640,
  boxSizing: "border-box",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  minHeight: 68,
  gap: theme.spacing(2),
  padding: theme.spacing(1.5, 2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
  "[data-demo-chat] &": { borderRadius: 0 },
}));

export const PreviewSurface = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  alignContent: "start",
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
}));

export const DocumentFrame = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  minHeight: 96,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  backgroundColor: alpha(theme.palette.primary.main, 0.04),
}));

export const StudyTabs = styled(Tabs)(({ theme }) => ({
  maxWidth: 680,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& .MuiTab-root": {
    minWidth: 0,
    minHeight: 48,
    paddingInline: theme.spacing(0.75),
    overflowWrap: "anywhere",
    [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(2) },
  },
  "& .MuiTabs-indicator": { borderBlockEnd: `2px solid ${theme.palette.primary.main}` },
}));
