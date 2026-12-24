import { alpha, styled } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import { overlayScrollbar } from "../../../../components/editorialOverlayStyles";
import { fieldHeight, headerHeight } from "./geometry";

export const CanvasViewport = styled("section")(({ theme }) => ({
  minInlineSize: 0,
  minBlockSize: "clamp(21rem, 55dvh, 46rem)",
  "@media (orientation: landscape) and (max-height: 500px)": { minBlockSize: "min(21rem, 60dvh)" },
  flex: "1 1 auto",
  position: "relative",
  containerType: "inline-size",
  containerName: "diagram-canvas",
  isolation: "isolate",
  overflow: "hidden",
  "@supports (overflow: clip)": { overflow: "clip" },
  backgroundColor: theme.palette.background.default,
  backgroundImage: "linear-gradient(color-mix(in srgb, transparent 66%, var(--diagram-surface)), color-mix(in srgb, transparent 66%, var(--diagram-surface)))",
  "&[data-grid-extended=true]": { background: "transparent" },
  "--diagram-surface": theme.palette.background.paper,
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
  willChange: "transform",
});

export const WireLayer = styled("svg")({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none",
  overflow: "visible",
  willChange: "transform",
  "& [data-wire-line]": { strokeWidth: 1.5 },
  "& [data-wire-state=related] [data-wire-line]": { strokeWidth: 2 },
  "& [data-wire-state=selected] [data-wire-line]": { strokeWidth: 2.65 },
  "& [data-wire-state=muted]": { opacity: 0.28 },
  "& [data-wire-state=muted]:hover, & [data-wire-state=muted]:focus-within": { opacity: 1 },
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

const wireText = {
  textAnchor: "middle",
  dominantBaseline: "central",
  unicodeBidi: "plaintext",
  pointerEvents: "none",
} as const;

export const WireName = styled("g")(({ theme }) => ({
  "& rect": { fill: theme.palette.background.paper, stroke: "currentColor", strokeOpacity: 0.66, pointerEvents: "all", cursor: "pointer" },
  "[data-wire-state=selected] & rect": { strokeOpacity: 1 },
  "& text": { ...wireText, fill: theme.palette.text.primary, fontSize: 12, fontWeight: 600 },
  fontFamily: theme.typography.fontFamily,
}));

export const WireMarker = styled("g")(({ theme }) => ({
  "& rect": { fill: theme.palette.background.paper, stroke: "currentColor", strokeOpacity: 0.8 },
  "& text": { ...wireText, fill: theme.palette.text.primary, fontSize: 12, fontWeight: 600 },
  fontFamily: theme.typography.fontFamily,
}));

export const DiagramNode = styled("article")(({ theme }) => ({
  position: "absolute",
  display: "flex",
  minWidth: 0,
  flexDirection: "column",
  borderRadius: "0.15rem",
  outline: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.primary,
  pointerEvents: "none",
  "&[data-selected=true]": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
    zIndex: 1,
  },
  "&[data-kind=area]": {
    outline: `1px dashed color-mix(in srgb, var(--diagram-node-color), ${theme.palette.divider})`,
    backgroundColor: "transparent",
    "&[data-selected=true]": { outline: `2px dashed ${theme.palette.primary.main}` },
  },
}));

export const NodeHeader = styled("header")(({ theme }) => ({
  position: "relative",
  display: "flex",
  alignItems: "center",
  flex: `0 0 ${headerHeight}px`,
  minHeight: headerHeight,
  boxSizing: "border-box",
  borderStartStartRadius: "inherit",
  borderStartEndRadius: "inherit",
  backgroundColor: `color-mix(in srgb, var(--diagram-node-color) 10%, ${theme.palette.background.paper})`,
  pointerEvents: "auto",
  "[data-kind=table] &::before": {
    content: '""',
    position: "absolute",
    insetBlockStart: 0,
    insetInline: 0,
    blockSize: 2,
    borderStartStartRadius: "inherit",
    borderStartEndRadius: "inherit",
    backgroundColor: "var(--diagram-node-color)",
    pointerEvents: "none",
  },
  "[data-kind=note] &, [data-kind=view] &": { borderBlockEnd: `1px solid ${theme.palette.divider}` },
  "[data-kind=area] &": {
    alignSelf: "flex-start",
    maxInlineSize: "100%",
    inlineSize: "max-content",
    borderRadius: "inherit",
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
    borderInlineEnd: `1px solid ${theme.palette.divider}`,
  },
}));

export const NodeTitle = styled("button")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  flex: "1 1 0",
  minInlineSize: 0,
  alignSelf: "stretch",
  color: theme.palette.text.primary,
  font: "inherit",
  fontFamily: editorialTypographyScope["--nodia-editorial-display"],
  fontWeight: 600,
  fontSize: theme.typography.pxToRem(17),
  textAlign: "start",
  paddingInline: theme.spacing(1.25, 0.75),
  border: 0,
  background: "transparent",
  borderRadius: "0.15rem",
  cursor: "pointer",
  "&[data-movable=true]": {
    cursor: "grab",
    touchAction: "none",
    userSelect: "none",
    WebkitUserSelect: "none",
    "&:active": { cursor: "grabbing" },
  },
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "& [data-node-icon]": { fontSize: 16, color: theme.palette.text.secondary, flexShrink: 0 },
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
  "header &": { inlineSize: 30, blockSize: 36, "& svg": { fontSize: 17 } },
  "&:active": { cursor: "grabbing" },
  "&:hover": { backgroundColor: theme.palette.action.hover, color: theme.palette.text.primary },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "&[data-resize=true]": {
    position: "absolute",
    insetBlockEnd: 0,
    cursor: "nwse-resize",
  },
}));

export const NodeAction = styled("button")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  flex: "0 0 27px",
  blockSize: 32,
  padding: 0,
  border: 0,
  borderRadius: "0.15rem",
  backgroundColor: "transparent",
  color: theme.palette.text.secondary,
  cursor: "pointer",
  touchAction: "manipulation",
  "& svg": { fontSize: 17 },
  "&:hover": { backgroundColor: theme.palette.action.hover, color: theme.palette.primary.main },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "@media (forced-colors: active)": {
    "&:focus-visible": { outlineColor: "Highlight" },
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
  "&[data-with-types=true]": { "--diagram-field-type-width": "44%" },
  "&[data-with-comments=true]": { "--diagram-field-comment-width": "20px" },
});

export const FieldOverview = styled("div")(({ theme }) => ({
  flexShrink: 0,
  pointerEvents: "auto",
  backgroundImage: `repeating-linear-gradient(to bottom, ${theme.palette.divider} 0 1px, transparent 1px ${fieldHeight}px)`,
  "&[data-selectable=true]": { cursor: "pointer" },
}));

export const FieldRow = styled("li")(({ theme }) => ({
  position: "relative",
  display: "flex",
  alignItems: "stretch",
  minInlineSize: 0,
  height: fieldHeight,
  boxSizing: "border-box",
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "&[data-diagram-link]": { cursor: "pointer" },
  "&:hover, &:focus-within": { backgroundColor: theme.palette.action.hover },
  "&:hover [data-side], &:focus-within [data-side], &[data-link-visible=true] [data-side]": {
    opacity: 1,
    pointerEvents: "auto",
  },
  "&:focus-visible, &:focus-within": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -2,
  },
}));

export const fieldGripSize = 30;

export const FieldGrip = styled("button")(({ theme }) => ({
  position: "absolute",
  display: "grid",
  placeItems: "center",
  insetBlockStart: "50%",
  inlineSize: fieldGripSize,
  blockSize: fieldGripSize,
  transform: "translateY(-50%)",
  padding: 0,
  border: 0,
  borderRadius: "50%",
  backgroundColor: "transparent",
  color: theme.palette.primary.main,
  touchAction: "none",
  userSelect: "none",
  WebkitUserSelect: "none",
  cursor: "crosshair",
  opacity: 0,
  pointerEvents: "none",
  zIndex: 1,
  "&[data-side='-1']": { left: -fieldGripSize / 2 },
  "&[data-side='1']": { right: -fieldGripSize / 2 },
  "&::after": {
    content: '""',
    inlineSize: 10,
    blockSize: 10,
    borderRadius: "50%",
    border: "1.5px solid currentColor",
    backgroundColor: theme.palette.background.paper,
  },
  "&:hover::after, &[aria-pressed=true]::after": { backgroundColor: "currentColor" },
  "&:focus-visible": { opacity: 1, outline: `2px solid ${theme.palette.primary.main}` },
}));

export const FieldContents = styled("span")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "16px minmax(0, 1fr) var(--diagram-field-type-width, 0px) var(--diagram-field-comment-width, 0px)",
  alignItems: "center",
  flex: "1 1 0",
  minInlineSize: 0,
  paddingInline: theme.spacing(1.25),
  "& bdi": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  "& [data-field-key]": { gridColumn: 1, fontSize: 14, color: theme.palette.text.secondary },
  "& [data-field-key=primary]": { color: theme.palette.mode === "dark" ? theme.palette.warning.light : theme.palette.warning.dark },
  "& [data-field-name]": { gridColumn: 2, marginInlineStart: theme.spacing(1), fontSize: theme.typography.pxToRem(14), lineHeight: 1.4 },
  "& [data-field-type]": {
    gridColumn: 3,
    marginInlineStart: theme.spacing(0.375),
    fontSize: theme.typography.pxToRem(12),
    fontVariantNumeric: "tabular-nums",
    color: theme.palette.text.secondary,
    textAlign: "end",
  },
  "& [data-field-comment]": { gridColumn: 4, justifySelf: "end", fontSize: 14, color: theme.palette.text.secondary },
  "& [data-field-empty]": {
    gridColumn: "2 / -1",
    marginInlineStart: theme.spacing(1),
    fontSize: theme.typography.pxToRem(12),
    color: theme.palette.text.secondary,
  },
}));

export const FieldLink = styled("button")(({ theme }) => ({
  display: "flex",
  flex: "1 1 0",
  minInlineSize: 0,
  alignItems: "center",
  gap: theme.spacing(0.5),
  color: theme.palette.text.primary,
  font: "inherit",
  paddingInlineStart: 0,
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
  ...overlayScrollbar(theme),
  fontSize: theme.typography.pxToRem(13),
  lineHeight: 1.45,
  padding: theme.spacing(1, 1.25),
  whiteSpace: "pre-wrap",
  overflow: "auto",
  overflowWrap: "anywhere",
  minBlockSize: 0,
  maxBlockSize: `calc(100% - ${headerHeight}px)`,
  pointerEvents: "auto",
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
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
  "&[data-with-corner=true]:not([data-empty])": { insetInlineStart: theme.spacing(8) },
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
  display: "grid",
  gridTemplateAreas: '"pan viewport"',
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "end",
  rowGap: theme.spacing(0.75),
  columnGap: theme.spacing(1),
  zIndex: 2,
  pointerEvents: "none",
  "&[data-with-tools=true]": { gridTemplateAreas: '"tools tools" "pan viewport"' },
  "&[data-with-navigation=false]": {
    gridTemplateAreas: '"tools"',
    gridTemplateColumns: "minmax(0, 1fr)",
  },
  "@container diagram-canvas (max-width: 28rem)": {
    insetInline: theme.spacing(0.5),
    columnGap: theme.spacing(0.5),
    "& [data-zoom-readout]": { paddingInline: theme.spacing(0.5) },
  },
  "@container diagram-canvas (min-width: 70rem)": {
    "&[data-with-tools=true][data-with-navigation=true]": {
      gridTemplateAreas: '"pan tools viewport"',
      gridTemplateColumns: "minmax(15rem, 1fr) minmax(0, auto) minmax(15rem, 1fr)",
    },
  },
}));

export const CanvasToolsSlot = styled("div")({
  gridArea: "tools",
  justifySelf: "center",
  minInlineSize: 0,
  maxInlineSize: "100%",
});

export const CanvasButtonGroup = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  maxInlineSize: "100%",
  pointerEvents: "auto",
  borderRadius: "0.15rem",
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  "&[data-dock-area=pan]": { gridArea: "pan", justifySelf: "start" },
  "&[data-dock-area=viewport]": { gridArea: "viewport", justifySelf: "end", justifyContent: "flex-end" },
  "& .MuiIconButton-root, & .MuiButton-root": { minWidth: 44, minHeight: 44 },
  "& .MuiButton-root": { fontVariantNumeric: "tabular-nums", color: theme.palette.text.primary },
}));

export const CanvasCorner = styled("div")(({ theme }) => ({
  position: "absolute",
  insetBlockStart: theme.spacing(1),
  insetInlineStart: theme.spacing(1),
  zIndex: 2,
  display: "grid",
  borderRadius: "50%",
  backgroundColor: theme.palette.background.paper,
  boxShadow: theme.shadows[3],
  "& > .MuiIconButton-root": {
    minInlineSize: 44,
    minBlockSize: 44,
    borderRadius: "inherit",
    border: `1px solid ${theme.palette.divider}`,
  },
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
