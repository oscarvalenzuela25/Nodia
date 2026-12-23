import { alpha, styled } from "@mui/material/styles";
import { overlayScrollbar } from "../../../../components/editorialOverlayStyles";

export const DbmlSurface = styled("aside")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
  minInlineSize: 0,
  minBlockSize: "100%",
  border: "1px solid " + theme.palette.divider,
  background: theme.palette.background.paper,
  borderRadius: "0.15rem",
  padding: theme.spacing(1.5),
  overflowWrap: "anywhere",
  "&[hidden]": { display: "none" },
  "& .MuiButton-root": { minBlockSize: 36, minInlineSize: 36, whiteSpace: "normal" },
  "@media (pointer: coarse)": {
    "& .MuiButton-root": { minBlockSize: 44, minInlineSize: 44 },
  },
}));

export const DbmlHeader = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  minInlineSize: 0,
  "& > h2:focus-visible": {
    outline: "2px solid " + theme.palette.primary.main,
    outlineOffset: 2,
  },
}));

export const DbmlFacts = styled("ul")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.5, 1.5),
  margin: 0,
  padding: theme.spacing(0, 0, 0.75),
  listStyle: "none",
  borderBlockEnd: "1px solid " + theme.palette.divider,
  color: theme.palette.text.secondary,
  fontSize: theme.typography.pxToRem(12),
  fontVariantNumeric: "tabular-nums",
  "& > li": { display: "inline-flex", alignItems: "center", gap: theme.spacing(0.5) },
  "& svg": { fontSize: "1rem" },
}));

export const CodeViewport = styled("div")(({ theme }) => ({
  "--dbml-code-pad": theme.spacing(1.25),
  "--dbml-line-height": "1.65",
  "--dbml-code-color": theme.palette.text.primary,
  position: "relative",
  flex: "1 0 auto",
  display: "flex",
  inlineSize: "100%",
  minBlockSize: "clamp(12rem, 44dvh, 34rem)",
  border: "1px solid " + theme.palette.divider,
  borderRadius: "0.15rem",
  background: theme.palette.background.default,
  isolation: "isolate",
  overflow: "hidden",
  fontFamily: "ui-monospace, Consolas, Monaco, monospace",
  fontSize: "0.8125rem",
  fontVariantLigatures: "none",
  fontWeight: 400,
  lineHeight: "var(--dbml-line-height)",
  tabSize: 2,
  "&:focus-within": { borderColor: theme.palette.primary.main, outline: "1px solid " + theme.palette.primary.main },
  "&:has(textarea[aria-invalid=true])": { borderColor: theme.palette.error.main },
  "&:has(textarea[aria-invalid=true]):focus-within": { outlineColor: theme.palette.error.main },
  [theme.breakpoints.down("sm")]: { minBlockSize: "clamp(10rem, 32dvh, 23rem)" },
}));

export const CodeArea = styled("textarea")(({ theme }) => ({
  ...overlayScrollbar(theme),
  position: "relative",
  display: "block",
  flex: 1,
  boxSizing: "border-box",
  minInlineSize: 0,
  minBlockSize: "10rem",
  alignSelf: "stretch",
  padding: "var(--dbml-code-pad)",
  paddingInlineStart: "calc(var(--dbml-gutter) + var(--dbml-code-pad))",
  margin: 0,
  color: "transparent",
  caretColor: "var(--dbml-code-color)",
  background: "transparent",
  border: 0,
  outline: "none",
  font: "inherit",
  fontVariantLigatures: "inherit",
  textAlign: "left",
  resize: "vertical",
  overscrollBehavior: "contain",
  whiteSpace: "pre",
  "&[data-composing=true]": { color: "var(--dbml-code-color)" },
  "&::selection": { color: theme.palette.text.primary, background: alpha(theme.palette.primary.main, 0.32) },
  "@media (forced-colors: active)": {
    color: "CanvasText",
    caretColor: "CanvasText",
    "&::selection": { color: "HighlightText", background: "Highlight" },
  },
}));

export const CodeMirror = styled("div")(({ theme }) => {
  const dark = theme.palette.mode === "dark";
  return {
    position: "absolute",
    insetBlockStart: "var(--dbml-code-pad)",
    insetInlineStart: "calc(var(--dbml-gutter) + var(--dbml-code-pad))",
    pointerEvents: "none",
    whiteSpace: "pre",
    color: "var(--dbml-code-color)",
    overflowWrap: "normal",
    "& [data-token=keyword]": { color: dark ? "#90bcff" : "#164c9b" },
    "& [data-token=type]": { color: dark ? "#5cdbc7" : "#00665c" },
    "& [data-token=literal]": { color: dark ? "#f3bd89" : "#91430b" },
    "& [data-token=number], & [data-token=punctuation]": { color: dark ? "#d7b1f4" : "#67429a" },
    "& [data-token=comment]": { color: theme.palette.text.secondary },
    "@media (forced-colors: active)": { display: "none" },
  };
});

export const CodeGutter = styled("div")(({ theme }) => ({
  position: "absolute",
  inset: "0 auto 0 0",
  zIndex: 1,
  inlineSize: "var(--dbml-gutter)",
  borderInlineEnd: "1px solid " + theme.palette.divider,
  background: theme.palette.background.paper,
  paddingBlockStart: "var(--dbml-code-pad)",
  paddingInlineEnd: "1ch",
  pointerEvents: "none",
  textAlign: "end",
  color: theme.palette.text.secondary,
  fontVariantNumeric: "tabular-nums",
  "@media (forced-colors: active)": { background: "Canvas", color: "CanvasText" },
}));

export const ProblemDisclosure = styled("details")(({ theme }) => ({
  borderBlockStart: "1px solid " + theme.palette.divider,
  borderBlockEnd: "1px solid " + theme.palette.divider,
  "& > summary": {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(0.75),
    minBlockSize: 36,
    paddingInline: theme.spacing(1),
    color: theme.palette.text.primary,
    fontSize: theme.typography.pxToRem(13),
    fontWeight: 700,
    cursor: "pointer",
    listStyle: "none",
    "&::-webkit-details-marker": { display: "none" },
    "&:focus-visible": { outline: "2px solid " + theme.palette.primary.main, outlineOffset: -2 },
    "&:hover": { backgroundColor: theme.palette.action.hover },
    "& > svg:last-child": { marginInlineStart: "auto", flexShrink: 0 },
    "& > [data-problem-count]": { color: theme.palette.text.secondary, fontVariantNumeric: "tabular-nums" },
    "@media (pointer: coarse)": { minBlockSize: 44 },
  },
  "&[open] > summary > svg:last-child": { transform: "rotate(180deg)" },
}));

export const Problems = styled("ul")(({ theme }) => ({
  ...overlayScrollbar(theme),
  display: "grid",
  gap: theme.spacing(0.25),
  margin: 0,
  padding: theme.spacing(0, 0.5, 0.5),
  listStyle: "none",
  minInlineSize: 0,
  maxBlockSize: "9rem",
  overflow: "auto",
  "& .MuiButton-root": { justifyContent: "flex-start", textAlign: "start" },
}));
