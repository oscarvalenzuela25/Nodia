import { alpha, styled } from "@mui/material/styles";

export const WorkspaceFrame = styled("div")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minInlineSize: 0,
  gap: theme.spacing(2),
  "&[data-document=true]": { gap: theme.spacing(1) },
}));

export const DocumentBar = styled("header")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  minInlineSize: 0,
  gap: theme.spacing(0.75),
  "& .MuiButton-root, & .MuiIconButton-root": { minBlockSize: 44, minInlineSize: 44 },
  [theme.breakpoints.up("sm")]: { gap: theme.spacing(1.25) },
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

export const Canvas = styled("section")(({ theme }) => ({
  containerType: "inline-size",
  display: "grid",
  gridTemplateRows: "auto 1fr",
  flex: 1,
  backgroundColor: theme.palette.background.paper,
  backgroundImage: `radial-gradient(circle at 1px 1px, ${alpha(theme.palette.text.primary, 0.17)} 1px, transparent 1.35px)`,
  backgroundSize: `${theme.spacing(3)} ${theme.spacing(3)}`,
  minInlineSize: 0,
  minBlockSize: "min(28rem, 75dvh)",
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2) },
}));

export const CanvasActions = styled("div")({
  display: "flex",
  justifyContent: "flex-end",
});

export const CanvasContent = styled("div")(({ theme }) => ({
  alignSelf: "center",
  justifySelf: "center",
  display: "grid",
  justifyItems: "center",
  gap: theme.spacing(1.5),
  inlineSize: "min(100%, 28rem)",
  padding: theme.spacing(2),
  marginBlock: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
  textAlign: "center",
  overflowWrap: "break-word",
  "& h1": {
    fontSize: theme.typography.pxToRem(24),
    fontWeight: 700,
    textWrap: "balance",
  },
  "@container (min-width: 30rem)": {
    padding: theme.spacing(3),
    "& h1": { fontSize: theme.typography.pxToRem(32) },
  },
}));

export const CanvasSymbol = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  inlineSize: theme.spacing(7),
  blockSize: theme.spacing(7),
  color: theme.palette.text.primary,
  backgroundColor: alpha(theme.palette.primary.main, 0.12),
  border: `1px solid ${alpha(theme.palette.primary.main, 0.25)}`,
  borderRadius: theme.spacing(1.5),
}));
