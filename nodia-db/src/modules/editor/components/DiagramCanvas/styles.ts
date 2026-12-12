import { alpha, styled } from "@mui/material/styles";
import { fieldHeight, headerHeight } from "./geometry";

export const CanvasViewport = styled("section")(({ theme }) => ({
  minInlineSize: 0,
  minBlockSize: "clamp(23rem, 60dvh, 48rem)",
  flex: "1 1 auto",
  position: "relative",
  isolation: "isolate",
  overflow: "hidden",
  "@supports (overflow: clip)": { overflow: "clip" },
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.background.default,
  "--diagram-grid-color": alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.18 : 0.22),
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
}));

export const Background = styled("div")({
  position: "absolute",
  inset: 0,
  touchAction: "pan-y pinch-zoom",
  "&[data-pan=true]": {
    cursor: "grab",
    touchAction: "none",
    userSelect: "none",
    WebkitUserSelect: "none",
  },
  "&[data-link=true]": { cursor: "crosshair" },
});

export const World = styled("div")({
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
});

export const WireLayer = styled("svg")({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none",
  "& [data-wire-hit]": {
    fill: "none",
    stroke: "transparent",
    strokeWidth: 18,
    pointerEvents: "stroke",
    cursor: "pointer",
    outline: "none",
  },
  "& [data-wire-hit]:focus-visible": { stroke: "currentColor", strokeOpacity: 0.25 },
});

export const WireLabel = styled("text")(({ theme }) => ({
  fill: theme.palette.text.primary,
  stroke: theme.palette.background.default,
  strokeWidth: 4,
  paintOrder: "stroke",
  fontFamily: theme.typography.fontFamily,
  fontSize: 12,
  fontWeight: 600,
  unicodeBidi: "plaintext",
}));

export const DiagramNode = styled("article")(({ theme }) => ({
  position: "absolute",
  display: "flex",
  minWidth: 0,
  flexDirection: "column",
  borderRadius: theme.shape.borderRadius,
  outline: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.primary,
  boxShadow: theme.shadows[3],
  "&[data-selected=true]": {
    outline: `2px solid ${theme.palette.primary.main}`,
  },
  "&[data-kind=area]": {
    outline: "1px dashed var(--diagram-node-color)",
    backgroundColor: "transparent",
    boxShadow: "none",
    "&[data-selected=true]": { outline: `2px dashed ${theme.palette.primary.main}` },
  },
  "&[data-kind=table]": { boxShadow: `inset 0 2px var(--diagram-node-color), ${theme.shadows[3]}` },
  "&[data-kind=area] header": { alignSelf: "flex-start", maxWidth: "100%", width: "max-content", borderRadius: theme.shape.borderRadius },
}));

export const NodeHeader = styled("header")(({ theme }) => ({
  display: "flex",
  alignItems: "stretch",
  flex: `0 0 ${headerHeight}px`,
  minHeight: headerHeight,
  borderStartStartRadius: theme.shape.borderRadius,
  borderStartEndRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.action.hover,
  backgroundImage: "linear-gradient(color-mix(in srgb,var(--diagram-node-color) 10%, transparent), color-mix(in srgb,var(--diagram-node-color) 10%, transparent))",
  pointerEvents: "auto",
}));

export const NodeTitle = styled("button")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
  flex: "1 1 0",
  minInlineSize: 0,
  color: theme.palette.text.primary,
  font: "inherit",
  fontWeight: 700,
  fontSize: theme.typography.pxToRem(14),
  textAlign: "start",
  paddingInline: theme.spacing(1),
  border: 0,
  background: "transparent",
  borderRadius: theme.shape.borderRadius,
  cursor: "pointer",
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "& bdi": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
}));

export const NodeControl = styled("button")(({ theme }) => ({
  position: "relative",
  display: "grid",
  placeItems: "center",
  inlineSize: 44,
  blockSize: 44,
  flexShrink: 0,
  color: theme.palette.text.secondary,
  background: "transparent",
  border: 0,
  borderRadius: theme.shape.borderRadius,
  cursor: "grab",
  touchAction: "none",
  userSelect: "none",
  WebkitUserSelect: "none",
  pointerEvents: "auto",
  "&:active": { cursor: "grabbing" },
  "&:hover": { backgroundColor: theme.palette.action.hover, color: theme.palette.text.primary },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "&[data-resize=true]": {
    position: "absolute",
    insetBlockEnd: 0,
    cursor: "nwse-resize",
  },
}));

export const NodeCoordinates = styled("span")(({ theme }) => ({
  position: "absolute",
  insetBlockEnd: "100%",
  insetInlineStart: 0,
  fontSize: theme.typography.pxToRem(11),
  maxInlineSize: "100%",
  overflowWrap: "anywhere",
  paddingInline: theme.spacing(0.75),
  color: theme.palette.text.primary,
  backgroundColor: theme.palette.background.paper,
  borderRadius: theme.shape.borderRadius,
  pointerEvents: "none",
}));

export const FieldRows = styled("ul")({
  listStyle: "none",
  padding: 0,
  margin: 0,
  minWidth: 0,
  pointerEvents: "auto",
});

export const FieldRow = styled("li")(({ theme }) => ({
  display: "flex",
  alignItems: "stretch",
  minInlineSize: 0,
  height: fieldHeight,
  boxSizing: "border-box",
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "&:focus-visible, &:focus-within": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
}));

export const FieldContents = styled("span")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(0.75),
  flex: "1 1 0",
  minInlineSize: 0,
  paddingInline: theme.spacing(1),
  "& bdi": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
}));

export const FieldLink = styled("button")(({ theme }) => ({
  display: "flex",
  flex: "1 1 0",
  minInlineSize: 0,
  alignItems: "center",
  gap: theme.spacing(0.5),
  color: theme.palette.text.primary,
  font: "inherit",
  paddingInlineEnd: theme.spacing(1),
  border: 0,
  background: "transparent",
  cursor: "crosshair",
  touchAction: "none",
  userSelect: "none",
  WebkitUserSelect: "none",
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "&[aria-pressed=true]": { backgroundColor: theme.palette.action.selected, color: theme.palette.primary.main },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
}));

export const NoteBody = styled("div")(({ theme }) => ({
  fontSize: theme.typography.pxToRem(13),
  padding: theme.spacing(1),
  whiteSpace: "pre-wrap",
  overflow: "auto",
  overflowWrap: "anywhere",
  minBlockSize: 0,
  maxBlockSize: `calc(100% - ${headerHeight}px)`,
  pointerEvents: "auto",
  "[data-kind=note][data-locked=false] &": { paddingInlineEnd: theme.spacing(5.5) },
}));

export const RectangleOverlay = styled("div")(({ theme }) => ({
  position: "absolute",
  pointerEvents: "none",
  border: `1px solid ${theme.palette.primary.main}`,
  backgroundColor: alpha(theme.palette.primary.main, 0.14),
}));

export const CanvasNotice = styled("div")(({ theme }) => ({
  position: "absolute",
  insetInline: theme.spacing(2),
  insetBlockStart: theme.spacing(1.5),
  width: "fit-content",
  maxWidth: `calc(100% - ${theme.spacing(4)})`,
  marginInline: "auto",
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(1, 1.5),
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.primary,
  fontSize: theme.typography.pxToRem(13),
  textAlign: "center",
  pointerEvents: "none",
  "&[data-empty=true]": {
    insetBlock: 0,
    marginBlock: "auto",
    height: "fit-content",
    padding: theme.spacing(2),
    color: theme.palette.text.secondary,
  },
}));

export const CanvasActions = styled("div")(({ theme }) => ({
  position: "absolute",
  insetInline: theme.spacing(1),
  insetBlockEnd: theme.spacing(1),
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "space-between",
  rowGap: theme.spacing(0.75),
  columnGap: theme.spacing(1),
  pointerEvents: "none",
  "& > :last-child": { marginInlineStart: "auto" },
}));

export const CanvasButtonGroup = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  maxInlineSize: "100%",
  pointerEvents: "auto",
  borderRadius: theme.shape.borderRadius,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  boxShadow: theme.shadows[3],
  "& .MuiIconButton-root": { minWidth: 44, minHeight: 44 },
}));

export const CanvasDebug = styled("div")(({ theme }) => ({
  position: "absolute",
  insetInlineEnd: theme.spacing(1),
  insetBlockStart: theme.spacing(1),
  display: "grid",
  maxInlineSize: `min(24rem, calc(100% - ${theme.spacing(2)}))`,
  padding: theme.spacing(0.75, 1),
  pointerEvents: "none",
  overflowWrap: "anywhere",
  color: theme.palette.text.primary,
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  fontSize: theme.typography.pxToRem(11),
  fontVariantNumeric: "tabular-nums",
  "&[data-linking=true]": { insetBlockStart: theme.spacing(9) },
}));

export const VisuallyHidden = styled("span")({
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
