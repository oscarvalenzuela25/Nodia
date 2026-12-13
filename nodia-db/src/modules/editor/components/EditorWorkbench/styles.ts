import { styled } from "@mui/material/styles";

export const Workbench = styled("section")(({ theme }) => ({
  minInlineSize: 0,
  display: "flex",
  flexDirection: "column",
  flex: 1,
  gap: theme.spacing(1.5),
}));

export const ToolStrip = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.75),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  backgroundColor: theme.palette.background.paper,
  "& .MuiButton-root, & .MuiIconButton-root": { minBlockSize: 44, minInlineSize: 44 },
}));

export const EditorColumns = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5),
  minInlineSize: 0,
  flex: 1,
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
}));

export const CanvasSlot = styled("div")({ minWidth: 0, containerType: "inline-size" });

export const EditorSurfaces = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  gap: theme.spacing(1.5),
  "@container (min-width: 48rem)": {
    "&[data-dbml-open='true']": { gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 1fr)" },
  },
}));

export const Inspector = styled("aside")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1.5),
  minWidth: 0,
  width: "clamp(15rem, 22vw, 21rem)",
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  backgroundColor: theme.palette.background.paper,
}));
