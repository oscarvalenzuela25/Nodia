import { alpha, styled } from "@mui/material/styles";

export const Fieldset = styled("fieldset")({ minInlineSize: 0, padding: 0, margin: 0, border: 0 });

export const Legend = styled("legend")(({ theme }) => ({
  ...theme.typography.subtitle2,
  padding: 0,
  marginBlockEnd: theme.spacing(1),
  color: theme.palette.text.primary,
}));

export const CardGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 6.75rem), 1fr))",
  gap: theme.spacing(1),
  "&[data-layout='rows']": {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& label": {
      display: "grid",
      gridTemplateColumns: "auto minmax(0, 1fr) auto",
      alignItems: "center",
      textAlign: "start",
      "& > :last-child": { position: "static" },
    },
  },
}));

export const RadioInput = styled("input")({
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  clipPath: "inset(50%)",
  overflow: "hidden",
});

export const Card = styled("label")(({ theme }) => ({
  "--choice-accent": theme.palette.primary.main,
  position: "relative",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  minBlockSize: 72,
  minInlineSize: 0,
  gap: theme.spacing(0.75),
  padding: theme.spacing(1.25),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  backgroundColor: theme.palette.background.paper,
  cursor: "pointer",
  "&[data-selected='true']": {
    borderColor: "var(--choice-accent)",
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
  },
  "&[data-disabled='true']": { cursor: "default", opacity: 0.55 },
  "@media (hover: hover)": {
    "&:hover:not([data-disabled='true'])": { borderColor: "var(--choice-accent)" },
  },
  "&:has(input:focus-visible)": { outline: "2px solid var(--choice-accent)", outlineOffset: 2 },
  "@media (forced-colors: active)": {
    "&[data-selected='true']": { borderColor: "Highlight" },
    "&:has(input:focus-visible)": { outlineColor: "Highlight" },
  },
}));

export const CardIcon = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  inlineSize: 34,
  blockSize: 34,
  borderRadius: theme.spacing(1),
  backgroundColor: alpha(theme.palette.primary.main, 0.1),
  color: "var(--choice-accent)",
  "& svg": { fontSize: 19 },
}));

export const CardLabel = styled("span")(({ theme }) => ({
  ...theme.typography.body2,
  display: "grid",
  gap: theme.spacing(0.25),
  minInlineSize: 0,
  overflowWrap: "anywhere",
  fontWeight: 700,
  "& .choice-description": { ...theme.typography.caption, color: theme.palette.text.secondary },
}));

export const CheckedIcon = styled("span")(({ theme }) => ({
  position: "absolute",
  display: "flex",
  insetBlockStart: theme.spacing(0.75),
  insetInlineEnd: theme.spacing(0.75),
  color: theme.palette.text.secondary,
  pointerEvents: "none",
  "& svg": { fontSize: 16 },
  "[data-selected='true'] &": { color: "var(--choice-accent)" },
}));
