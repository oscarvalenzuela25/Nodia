import IconButton from "@mui/material/IconButton";
import { alpha, styled, type Theme } from "@mui/material/styles";

const rowReorderStyles = (theme: Theme) => ({
  "& [data-reorder-handle]": {
    cursor: "grab", touchAction: "none", WebkitUserSelect: "none", userSelect: "none",
    "&:active": { cursor: "grabbing" },
  },
  "&[data-reorder-source]": {
    opacity: 0.65,
    "& [data-reorder-handle]": { cursor: "grabbing" },
  },
  "&[data-reorder-drop]::before": {
    content: '""', position: "absolute", zIndex: 1, pointerEvents: "none",
    insetInline: 0, borderBlockStart: `2px solid ${theme.palette.primary.main}`,
    "@media (forced-colors: active)": { borderBlockStartColor: "Highlight" },
  },
  "&[data-reorder-drop=before]::before": { insetBlockStart: -2 },
  "&[data-reorder-drop=after]::before": { insetBlockEnd: -2 },
} as const);

export const InspectorBody = styled("div")(({ theme }) => ({
  containerType: "inline-size",
  display: "flex",
  flexDirection: "column",
  flex: "1 1 auto",
  minBlockSize: 0,
  minInlineSize: 0,
  "& bdi": { overflowWrap: "anywhere" },
  "& .MuiTabs-root": {
    minBlockSize: 44,
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
    "& .MuiTabs-indicator": { borderBlockEnd: "2px solid currentColor", color: theme.palette.primary.main },
  },
  "& .MuiTab-root": {
    minInlineSize: 0,
    minBlockSize: 44,
    padding: theme.spacing(0.75, 1),
    textTransform: "none",
    whiteSpace: "nowrap",
    fontWeight: 600,
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  },
  "& .MuiTabs-scrollButtons": { inlineSize: theme.spacing(3.5), "&.Mui-disabled": { display: "none" } },
  "@media (pointer: coarse)": {
    "& .MuiTabs-scrollButtons": { inlineSize: 44 },
  },
}));

export const StructurePanel = styled("div")({
  display: "flex",
  flexDirection: "column",
  flex: "1 1 auto",
  minBlockSize: 0,
  minInlineSize: 0,
});

export const PanelActions = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(1.25),
  "& .MuiInputBase-root, & .MuiIconButton-root": { minBlockSize: 44 },
  "& .MuiIconButton-root": { minInlineSize: 44 },
}));

export const EntityList = styled("ul")(({ theme }) => {
  const thumb = alpha(theme.palette.mode === "dark" ? "#ffffff" : "#000000", 0.2);
  const hoveredThumb = alpha(theme.palette.mode === "dark" ? "#ffffff" : "#000000", 0.35);
  return {
    flex: "1 1 auto",
    minBlockSize: 0,
    minInlineSize: 0,
    overflowY: "auto",
    overscrollBehaviorY: "contain",
    scrollbarGutter: "stable",
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { background: thumb, borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { background: hoveredThumb },
    margin: 0,
    padding: theme.spacing(0, 1, 1),
    listStyle: "none",
    "& > li + li": { marginBlockStart: theme.spacing(0.5) },
  };
});

export const EntityRow = styled("li")(({ theme }) => ({
  ...rowReorderStyles(theme),
  position: "relative",
  "&[data-sortable=true] > details > summary": {
    paddingInlineStart: 31,
    "@media (pointer: coarse)": { paddingInlineStart: 46 },
  },
  minInlineSize: 0,
  "& > details": {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    borderInlineStartColor: `var(--entity-color, ${theme.palette.divider})`,
    borderInlineStartWidth: 3,
  },
  "&[data-selected=true] > details": { outline: `1px solid ${theme.palette.primary.main}` },
  "&[data-selected=true] summary": { backgroundColor: theme.palette.action.selected },
  "&[data-visibility=true] summary": { paddingInlineEnd: 46 },
}));

export const EntitySummary = styled("summary")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
  minBlockSize: 44,
  cursor: "pointer",
  paddingInline: theme.spacing(0.75, 1),
  fontSize: theme.typography.pxToRem(13),
  fontWeight: 650,
  listStyle: "none",
  borderRadius: theme.shape.borderRadius,
  "&::-webkit-details-marker": { display: "none" },
  "& > svg": { flexShrink: 0, color: theme.palette.text.secondary, transition: theme.transitions.create("transform") },
  "details[open] > & > svg": { transform: "rotate(90deg)" },
  "@media (prefers-reduced-motion: reduce)": { "& > svg": { transition: "none" } },
  "& > bdi": { whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" },
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
}));

export const ScreenReaderStatus = styled("span")({
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

export const TableDragHandle = styled(IconButton)({
  position: "absolute",
  insetInlineStart: 2,
  insetBlockStart: 4,
  inlineSize: 29,
  blockSize: 38,
  "@media (pointer: coarse)": { inlineSize: 44, blockSize: 44, insetBlockStart: 1 },
});

export const EntityDetails = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(1.25, 1),
  minInlineSize: 0,
  "& .MuiButton-root": { minBlockSize: 36, textAlign: "start", lineHeight: 1.3 },
  "& .MuiInputBase-input": { minInlineSize: 0, fontSize: theme.typography.pxToRem(13) },
  "@media (pointer: coarse)": {
    "& .MuiButton-root, & .MuiIconButton-root, & .MuiInputBase-root": { minBlockSize: 44 },
    "& .MuiIconButton-root": { minInlineSize: 44 },
  },
}));

export const FieldRow = styled("li")(({ theme }) => ({
  ...rowReorderStyles(theme),
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.spacing(0.5),
  paddingBlock: theme.spacing(0.625),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  minInlineSize: 0,
  "& .MuiInputBase-input": { paddingInline: theme.spacing(0.875) },
  "& .MuiSelect-select.MuiOutlinedInput-input": { paddingInline: theme.spacing(0.875, 3) },
  "& > :last-child": { gridColumn: "1 / -1", justifyContent: "flex-end" },
  "@container (min-width: 18.5rem)": {
    "@media (pointer: fine)": {
      gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 1fr) auto",
      "& > :last-child": { gridColumn: "auto" },
    },
  },
}));
