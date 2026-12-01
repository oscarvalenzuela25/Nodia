import Tabs from "@mui/material/Tabs";
import { alpha, styled } from "@mui/material/styles";

export const PreviewPage = styled("section")(({ theme }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(2),
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const PreviewHeading = styled("h1")(({ theme }) => ({
  ...theme.typography.h4,
  margin: 0,
  color: theme.palette.text.primary,
  fontSize: "1.5rem",
  fontWeight: 700,
  [theme.breakpoints.up("sm")]: { fontSize: "1.875rem" },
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
}));

export const NewsWorkspace = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  alignContent: "start",
  width: "100%",
  maxWidth: 1120,
  marginInline: "auto",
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

export const NewsMasthead = styled(PreviewSurface)(({ theme }) => ({
  gap: theme.spacing(0.75),
  borderInlineStart: `3px solid ${theme.palette.primary.main}`,
  backgroundImage: `linear-gradient(115deg, ${alpha(theme.palette.primary.main, 0.09)}, transparent 65%)`,
}));

export const NewsGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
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
  "& .MuiTab-root": {
    minWidth: 0,
    minHeight: 48,
    paddingInline: theme.spacing(0.75),
    overflowWrap: "anywhere",
    [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(2) },
  },
  "& .MuiTabs-indicator": { borderBlockEnd: `2px solid ${theme.palette.primary.main}` },
}));
