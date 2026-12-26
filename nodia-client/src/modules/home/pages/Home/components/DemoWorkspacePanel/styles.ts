import { styled } from "@mui/material/styles";

export const WorkspacePanel = styled("section")(({ theme }) => ({
  minWidth: 0,
  display: "grid",
  position: "relative",
  containerType: "inline-size",
  gap: theme.spacing(1.5),
  paddingBlockStart: theme.spacing(1.5),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  overflowWrap: "anywhere",
  "& > .MuiLinearProgress-root": {
    position: "absolute",
    insetBlockStart: -1,
    insetInline: 0,
  },
  "& .MuiButton-root": { minHeight: 44, whiteSpace: "normal" },
}));

export const WorkspaceTitle = styled("h2")(({ theme }) => ({
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "1.625rem",
  fontWeight: 600,
  lineHeight: 1.15,
  margin: theme.spacing(0, 0, 0.5),
}));

export const SavedShortcut = styled("div")(({ theme }) => ({
  minWidth: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  columnGap: theme.spacing(1),
  minHeight: 44,
  "& .MuiButton-root": {
    paddingInline: 0,
    textAlign: "start",
    justifyContent: "start",
  },
  "& .MuiButton-root:hover": {
    textDecoration: "underline",
    textUnderlineOffset: "0.18em",
    backgroundColor: "transparent",
  },
}));

export const ShortcutForm = styled("form")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "end",
  gap: theme.spacing(1, 2),
  [theme.breakpoints.up("sm")]: {
    "& > .MuiButton-root": { justifySelf: "start" },
    "@container (min-width: 28rem)": {
      gridTemplateColumns: "minmax(0, 1fr) 13rem",
      "& > .MuiButton-root": { justifySelf: "stretch" },
    },
  },
}));

export const WorkspaceFooter = styled("footer")(({ theme }) => ({
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(0.5),
  "& .MuiButton-root": { paddingInline: 0 },
}));
