import { alpha, styled } from "@mui/material/styles";

export const Fieldset = styled("fieldset")({ minInlineSize: 0, padding: 0, margin: 0, border: 0 });

export const Legend = styled("legend")(({ theme }) => ({
  ...theme.typography.subtitle2,
  padding: 0,
  marginBlockEnd: theme.spacing(1),
  color: theme.palette.text.primary,
  overflowWrap: "anywhere",
}));

export const CardGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, max(6.5rem, 27%)), 1fr))",
  gap: theme.spacing(1),
  "&[data-layout='compact']": { gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, max(5.75rem, 27%)), 1fr))" },
  "&[data-layout='rows']": { gridTemplateColumns: "minmax(0, 1fr)" },
}));

export const RadioInput = styled("input")(({ theme }) => ({
  gridArea: "indicator",
  inlineSize: 16,
  blockSize: 16,
  margin: 0,
  accentColor: theme.palette.primary.main,
  cursor: "inherit",
}));

export const Card = styled("label")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gridTemplateAreas: '"icon indicator" "label label"',
  alignItems: "center",
  alignContent: "start",
  minBlockSize: 72,
  minInlineSize: 0,
  gap: theme.spacing(0.75, 1),
  padding: theme.spacing(1.25),
  border: `1px solid ${alpha(theme.palette.text.primary, 0.43)}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  cursor: "pointer",
  "[data-layout='compact'] &": { padding: theme.spacing(1), gap: theme.spacing(0.5, 1) },
  "[data-layout='rows'] &": {
    minBlockSize: 44,
    alignContent: "center",
    gridTemplateColumns: "auto minmax(0, 1fr) auto",
    gridTemplateAreas: '"icon label indicator"',
  },
  "&&:not(:has([data-choice-icon]))": {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gridTemplateAreas: '"label indicator"',
  },
  "&:has(input:checked)": {
    borderColor: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
  },
  "&:has(input:disabled)": {
    cursor: "default",
    borderColor: theme.palette.divider,
    backgroundColor: alpha(theme.palette.text.primary, 0.035),
    color: theme.palette.text.secondary,
  },
  "@media (hover: hover)": {
    "&:hover:has(input:enabled)": { borderColor: theme.palette.primary.main },
  },
  "&:has(input:focus-visible)": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
    "& input": { outline: "none" },
  },
  "@media (forced-colors: active)": {
    "&:has(input:checked)": { borderColor: "Highlight" },
    "&:has(input:focus-visible)": { outlineColor: "Highlight" },
  },
}));

export const CardIcon = styled("span")(({ theme }) => ({
  gridArea: "icon",
  display: "grid",
  placeItems: "center",
  inlineSize: 26,
  blockSize: 26,
  color: theme.palette.text.secondary,
}));

export const CardLabel = styled("span")(({ theme }) => ({
  ...theme.typography.body2,
  gridArea: "label",
  display: "grid",
  gap: theme.spacing(0.25),
  minInlineSize: 0,
  overflowWrap: "anywhere",
  fontWeight: 600,
  "& .choice-description": { ...theme.typography.caption, color: theme.palette.text.secondary, lineHeight: 1.4 },
}));
