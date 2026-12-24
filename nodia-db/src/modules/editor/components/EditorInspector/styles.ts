import { alpha, styled, type Theme } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import { iconActionStyle } from "../../../../components/ActionIconButton/styles";

const displayFont = editorialTypographyScope["--nodia-editorial-display"];

const rowReorderStyles = (theme: Theme) => ({
  "& [data-reorder-handle]": {
    cursor: "grab", touchAction: "none", WebkitUserSelect: "none", userSelect: "none",
    "&:active": { cursor: "grabbing" },
  },
  "&[data-reorder-shift]": {
    transform: "translateY(var(--reorder-shift))",
    "@media (prefers-reduced-motion: no-preference)": {
      transition: theme.transitions.create("transform", { duration: 140 }),
    },
  },
  "&[data-reorder-source]": {
    zIndex: 2,
    backgroundColor: theme.palette.background.paper,
    boxShadow: theme.shadows[3],
    transition: "none",
    "& [data-reorder-handle]": { cursor: "grabbing" },
  },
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
    fontVariantNumeric: "tabular-nums",
    fontWeight: 600,
    "&.Mui-selected": { backgroundColor: alpha(theme.palette.primary.main, 0.07) },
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
  "& .MuiIconButton-root": {
    ...iconActionStyle(theme),
    minInlineSize: 44,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: theme.palette.action.hover,
  },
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
    padding: theme.spacing(0, 0, 1),
    listStyle: "none",
  };
});

export const EntityRow = styled("li")(({ theme }) => ({
  ...rowReorderStyles(theme),
  "--outline-row-height": theme.spacing(5),
  "--outline-action-size": theme.spacing(4.25),
  position: "relative",
  minInlineSize: 0,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "@media (pointer: coarse)": {
    "--outline-row-height": theme.spacing(5.5),
    "--outline-action-size": theme.spacing(5.5),
  },
  "&[data-sortable=true] > details > summary": {
    paddingInlineStart: `calc(var(--outline-action-size) + ${theme.spacing(0.5)})`,
  },
  "&[data-expanded-table=true]::before": {
    content: '""',
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: 0,
    inlineSize: 3,
    zIndex: 1,
    pointerEvents: "none",
    backgroundColor: `var(--outline-table-color, ${theme.palette.primary.main})`,
  },
  "& > details[open] > summary": { backgroundColor: alpha(theme.palette.text.primary, 0.045) },
  "&[data-selected=true] > details > summary": { backgroundColor: theme.palette.action.selected },
  "&[data-expanded-table=true] > details > summary": {
    fontFamily: displayFont,
    fontSize: theme.typography.pxToRem(15),
  },
  "&[data-visibility=true] > details > summary > bdi": { marginInlineEnd: "var(--outline-action-size)" },
}));

const disclosureMarkerStyles = (theme: Theme) => ({
  listStyle: "none",
  "&::-webkit-details-marker": { display: "none" },
  "& > svg": { flexShrink: 0, color: theme.palette.text.secondary, fontSize: 16 },
  "details[open] > & > svg": { transform: "rotate(180deg)" },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
});

export const EntitySummary = styled("summary")(({ theme }) => ({
  ...disclosureMarkerStyles(theme),
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(0.5),
  minBlockSize: "var(--outline-row-height)",
  cursor: "pointer",
  paddingInline: theme.spacing(1.5),
  fontSize: theme.typography.pxToRem(13),
  fontWeight: 600,
  "& > bdi": { flex: 1, minInlineSize: 0, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" },
  "&:hover": { backgroundColor: theme.palette.action.hover },
}));

export const ScreenReaderStatus = styled("span")({
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

// Dense outline rows keep native controls and share the editor's action treatment.
export const OutlineAction = styled("button")(({ theme }) => ({
  ...iconActionStyle(theme),
  border: 0,
  background: "transparent",
  color: theme.palette.text.secondary,
  display: "inline-grid",
  placeItems: "center",
  padding: 0,
  cursor: "pointer",
  "&:hover:not(:disabled)": { backgroundColor: theme.palette.action.hover },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "&:disabled": { cursor: "default", color: theme.palette.action.disabled },
  "@media (forced-colors: active)": {
    "&:focus-visible": { outlineColor: "Highlight" },
  },
}));

export const TableDragHandle = styled(OutlineAction)({
  position: "absolute",
  insetInlineStart: 0,
  insetBlockStart: 0,
  inlineSize: "var(--outline-action-size)",
  blockSize: "var(--outline-row-height)",
});

export const EntityVisibility = styled("span")(({ theme }) => ({
  display: "flex",
  position: "absolute",
  insetInlineEnd: theme.spacing(3.75),
  insetBlockStart: 0,
  inlineSize: "var(--outline-action-size)",
  blockSize: "var(--outline-row-height)",
  "& > button": { inlineSize: "100%", blockSize: "100%" },
}));

export const ConstraintDisclosure = styled("summary")(({ theme }) => ({
  ...disclosureMarkerStyles(theme),
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
  minBlockSize: 42,
  paddingInline: theme.spacing(1),
  cursor: "pointer",
  fontFamily: displayFont,
  fontSize: theme.typography.pxToRem(15),
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  "& > svg:not(:last-of-type)": { color: theme.palette.primary.main },
  "& > svg:last-child": { marginInlineStart: "auto" },
  "details[open] > & > svg:not(:last-of-type)": { transform: "none" },
  "&:hover": { backgroundColor: theme.palette.action.hover },
  "@media (pointer: coarse)": { minBlockSize: 44 },
}));

export const ConstraintList = styled("ul")(({ theme }) => ({
  display: "grid",
  gap: 0,
  margin: 0,
  padding: theme.spacing(0, 0.75, 0.75),
  listStyle: "none",
}));

export const ConstraintEntry = styled("li")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(0.5),
  minInlineSize: 0,
  padding: theme.spacing(0.75, 0.25),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& .MuiChip-root": {
    maxInlineSize: "100%",
    borderRadius: theme.spacing(0.5),
    fontFamily: "ui-monospace, Consolas, monospace",
    fontSize: theme.typography.pxToRem(11),
  },
  "& .MuiIconButton-root": { ...iconActionStyle(theme), flexShrink: 0 },
}));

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

export const RelationPairs = styled("ul")(({ theme }) => ({
  margin: 0,
  padding: 0,
  listStyle: "none",
  borderBlock: `1px solid ${theme.palette.divider}`,
}));

export const RelationPair = styled("li")(({ theme }) => ({
  ...theme.typography.body2,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.spacing(0.75),
  paddingBlock: theme.spacing(0.75),
  "& + &": { borderBlockStart: `1px solid ${theme.palette.divider}` },
  "& > svg": { color: theme.palette.text.secondary },
}));

export const TableEditor = styled(EntityDetails)(({ theme }) => ({
  gap: theme.spacing(1.25),
  padding: theme.spacing(1.25, 1.5, 1.5),
  "--field-min-height": "34px",
  "& .MuiOutlinedInput-root": {
    backgroundColor: alpha(theme.palette.text.primary, 0.075),
    borderRadius: theme.spacing(0.5),
    minBlockSize: 34,
  },
  "& .MuiOutlinedInput-input": { paddingBlock: theme.spacing(0.75) },
  "& input:not(:focus)": { textOverflow: "ellipsis" },
  "& > details": {
    borderBlock: `1px solid ${theme.palette.divider}`,
  },
  "@media (pointer: coarse)": { "--field-min-height": "44px", "& .MuiOutlinedInput-root": { minBlockSize: 44 } },
}));

export const FieldRow = styled("li")(({ theme }) => ({
  ...rowReorderStyles(theme),
  "--field-grip-size": theme.spacing(3.25),
  "--field-action-size": theme.spacing(4),
  "--field-compact-inset": theme.spacing(0.875),
  position: "relative",
  display: "grid",
  gridTemplateColumns: "var(--field-grip-size) minmax(0, 1fr) minmax(0, 1fr)",
  alignItems: "start",
  gap: theme.spacing(0.5),
  paddingBlock: theme.spacing(0.25),
  minInlineSize: 0,
  "& + &": {
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    paddingBlockStart: theme.spacing(0.75),
  },
  "& .MuiInputBase-input": { paddingInline: theme.spacing(0.875) },
  "& .MuiSelect-select.MuiOutlinedInput-input": {
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    paddingInlineEnd: theme.spacing(2.75),
  },
  "& .MuiSelect-icon": {
    right: "auto",
    left: "auto",
    insetInlineEnd: theme.spacing(0.5),
    fontSize: theme.typography.pxToRem(16),
  },
  "& > .MuiTextField-root": { minInlineSize: 0 },
  "& > .MuiTextField-root:first-of-type": { gridColumn: 2 },
  "& > [data-field-grip]": {
    ...iconActionStyle(theme),
    gridColumn: 1,
    inlineSize: "var(--field-grip-size)",
    blockSize: 34,
    padding: 0,
    "&.Mui-disabled": { color: alpha(theme.palette.text.secondary, 0.6) },
  },
  "& > [data-field-actions]": {
    gridColumn: "2 / -1",
    display: "flex",
    justifyContent: "flex-end",
    gap: theme.spacing(0.5),
    "& .MuiIconButton-root": {
      ...iconActionStyle(theme),
      backgroundColor: alpha(theme.palette.text.primary, 0.065),
      inlineSize: "var(--field-action-size)",
      blockSize: 34,
      padding: 0,
      "&[aria-pressed=true], &[aria-expanded=true]": {
        backgroundColor: alpha(theme.palette.primary.main, 0.18),
        color: theme.palette.primary.main,
      },
      "&:hover": { backgroundColor: theme.palette.action.hover },
    },
  },
  "@container (min-width: 22rem)": {
    "@media (pointer: fine)": {
      gridTemplateColumns: "var(--field-grip-size) minmax(0, 1fr) minmax(0, 1fr) auto",
      "& > [data-field-actions]": { gridColumn: 4 },
    },
  },
  "@media (pointer: coarse)": {
    "--field-grip-size": theme.spacing(5.5),
    "--field-action-size": theme.spacing(5.5),
    "& > [data-field-grip], & > [data-field-actions] .MuiIconButton-root": { minBlockSize: 44 },
  },
}));

export const TableActions = styled("div")(({ theme }) => ({
  "--color-swatch-size": theme.spacing(4),
  marginBlockStart: theme.spacing(1),
  display: "flex",
  gap: theme.spacing(0.5),
  alignItems: "center",
  flexWrap: "wrap",
  "& .MuiIconButton-root": {
    ...iconActionStyle(theme),
    backgroundColor: theme.palette.action.hover,
    "&:hover, &[aria-expanded=true]": { backgroundColor: theme.palette.action.selected },
  },
  "@media (pointer: coarse)": { "--color-swatch-size": "44px" },
  "@container (max-width: 19rem)": {
    "& > [data-table-add-actions]": { flexBasis: `calc(100% - var(--color-swatch-size) - ${theme.spacing(0.5)})` },
  },
}));

export const TableAddActions = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "stretch",
  flex: "1 1 auto",
  minInlineSize: 0,
  gap: theme.spacing(0.5),
  "& > .MuiIconButton-root": { flexShrink: 0, inlineSize: theme.spacing(4) },
  "& > .MuiButton-root": { flex: "1 1 auto", backgroundColor: theme.palette.action.hover },
}));

export const inspectorPopoverStyles = {
  inlineSize: "min(21rem, calc(100vw - 32px))",
  "@media (pointer: coarse)": {
    "& .MuiIconButton-root, & .MuiButton-root, & .MuiInputBase-root, & .MuiFormControlLabel-root": {
      minBlockSize: 44,
    },
    "& .MuiIconButton-root": { minInlineSize: 44 },
  },
} as const;

export const EditorPopoverHeader = styled("div")(({ theme }) => ({
  position: "sticky",
  zIndex: 1,
  insetBlockStart: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  padding: theme.spacing(0.75, 0.75, 0.75, 1.5),
  borderBlockEnd: "1px solid " + theme.palette.divider,
  backgroundColor: theme.palette.background.paper,
  "& .MuiIconButton-root": { flexShrink: 0 },
}));

export const EditorPopoverForm = styled("form")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.25),
  padding: theme.spacing(1.5),
  minInlineSize: 0,
  "& .MuiOutlinedInput-root": { backgroundColor: theme.palette.action.hover },
}));

export const EditorPopoverFlags = styled("fieldset")(({ theme }) => ({
  display: "grid",
  border: 0,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  minInlineSize: 0,
  margin: 0,
  padding: theme.spacing(0, 0, 0.75),
  "& > legend": {
    ...theme.typography.subtitle2,
    padding: 0,
    marginBlockEnd: theme.spacing(0.25),
  },
}));

export const EditorPopoverActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(0.5),
  "& > .MuiButton-root": { minBlockSize: 34, paddingInline: theme.spacing(0.75), lineHeight: 1.2 },
  "&[data-secondary]": {
    borderBlockStart: "1px solid " + theme.palette.divider,
    paddingBlockStart: theme.spacing(0.75),
    "& > .MuiButton-root": { color: theme.palette.text.secondary },
    "& > .MuiButton-colorError": { color: theme.palette.error.main },
    "& > .Mui-disabled": { color: theme.palette.action.disabled },
  },
}));
