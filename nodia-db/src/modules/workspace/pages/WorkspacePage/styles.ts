import { alpha, styled } from "@mui/material/styles";

export const WorkspaceFrame = styled("div")(({ theme }) => ({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minInlineSize: 0,
  gap: theme.spacing(2),
  "&[data-document=true]": { gap: theme.spacing(1) },
}));

export const DocumentSummary = styled("div")({
  minInlineSize: 0,
});

export const DocumentMetadata = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, max-content) minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.spacing(0.75),
  minInlineSize: 0,
  "& > *": { minInlineSize: 0 },
  "&:has([data-save-state])": {
    [theme.breakpoints.down("sm")]: {
      gridTemplateColumns: "auto minmax(0, 1fr) max-content",
      columnGap: theme.spacing(0.5),
    },
    "@media (max-width: 359px)": {
      gridTemplateColumns: "auto max-content",
      "& .document-meta-text": { position: "absolute", inlineSize: 1, blockSize: 1, clipPath: "inset(50%)" },
    },
  },
}));

export const DocumentSaveStatus = styled("span")(({ theme }) => ({
  ...theme.typography.caption,
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.5),
  color: theme.palette.text.secondary,
  minInlineSize: 0,
  overflow: "hidden",
  whiteSpace: "nowrap",
  "&::before": {
    content: '""',
    flex: "0 0 5px",
    blockSize: 5,
    borderRadius: "50%",
    backgroundColor: "currentColor",
  },
  "&[data-save-state='unsaved']": { color: theme.palette.warning[theme.palette.mode === "dark" ? "light" : "dark"] },
  "&[data-save-state='saving']": { color: theme.palette.primary.main },
  "& .save-status-full": { minInlineSize: 0, overflow: "hidden", textOverflow: "ellipsis" },
  "& .save-status-compact": { display: "none" },
  [theme.breakpoints.down("sm")]: {
    "& .save-status-full": { position: "absolute", inlineSize: 1, blockSize: 1, clipPath: "inset(50%)" },
    "& .save-status-compact": { display: "block" },
  },
}));

export const PanelActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  "& .MuiButton-root": {
    minBlockSize: 44,
    minInlineSize: 44,
    flex: "1 0 auto",
    [theme.breakpoints.up("sm")]: { flex: "0 0 auto" },
  },
}));

export const Canvas = styled("section")({
  containerType: "inline-size",
  display: "grid",
  gridTemplateRows: "1fr",
  flex: 1,
  minInlineSize: 0,
  minBlockSize: "min(28rem, 75dvh)",
});

export const WorkspaceActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: theme.spacing(1),
}));

export const CanvasContent = styled("div")(({ theme }) => ({
  alignSelf: "center",
  justifySelf: "center",
  display: "grid",
  justifyItems: "stretch",
  gap: theme.spacing(1.5),
  inlineSize: "min(100%, 28rem)",
  padding: theme.spacing(2),
  marginBlock: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  textAlign: "start",
  overflowWrap: "break-word",
  "& h1": {
    fontSize: "clamp(1.75rem, 3vw, 2.25rem)",
  },
  "@container (min-width: 30rem)": {
    padding: theme.spacing(3),
  },
}));

export const CanvasHeading = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.25),
  minInlineSize: 0,
}));

export const CanvasSymbol = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  flex: `0 0 ${theme.spacing(4.5)}`,
  blockSize: theme.spacing(4.5),
  color: theme.palette.text.primary,
  backgroundColor: alpha(theme.palette.primary.main, 0.12),
  border: `1px solid ${alpha(theme.palette.primary.main, 0.25)}`,
  borderRadius: "0.15rem",
}));
