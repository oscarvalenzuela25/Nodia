import { Alert, styled } from "@mui/material";

export const DetailEditorForm = styled("form")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
  position: "relative",
}));

export const EditorHeader = styled("header")(({ theme }) => ({
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(2),
  paddingBlockEnd: theme.editorial ? theme.spacing(2) : 0,
  borderBlockEnd: theme.editorial ? `1px solid ${theme.palette.divider}` : undefined,
  [theme.breakpoints.down("sm")]: { alignItems: "stretch", flexDirection: "column" },
}));

export const EditorTitle = styled("h1")(({ theme }) => ({
  ...theme.typography.h4,
  margin: 0,
  overflowWrap: "anywhere",
  "&:focus-visible": { outline: `2px solid ${theme.palette.text.primary}`, outlineOffset: 3 },
  ...(theme.editorial && {
    fontFamily: "var(--nodia-editorial-display)",
    fontWeight: 600,
    fontSize: "clamp(2rem, 5vw, 3rem)",
    lineHeight: 1.08,
  }),
}));

export const ReviewHeading = styled("h2")(({ theme }) => ({
  ...theme.typography.h6,
  margin: 0,
  overflowWrap: "anywhere",
  "&:focus-visible": { outline: `2px solid ${theme.palette.text.primary}`, outlineOffset: 3 },
  ...(theme.editorial && {
    fontFamily: "var(--nodia-editorial-display)",
    fontWeight: 600,
  }),
}));

export const EditorActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  minWidth: 0,
  "& button": { minHeight: 44, whiteSpace: "normal", overflowWrap: "anywhere" },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    "& button[type='submit']": { gridColumn: "1 / -1" },
  },
}));

export const EditorLayout = styled("div")(({ theme }) => ({
  display: "grid",
  alignItems: "start",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3, 2),
  [theme.breakpoints.up("md")]: { gridTemplateColumns: "minmax(0, 7fr) minmax(0, 5fr)" },
}));

export const EditorFields = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  minWidth: 0,
  ...(theme.editorial && {
    "& input[type='number'], & input[name='stock']": { fontVariantNumeric: "tabular-nums" },
  }),
}));

export const EditorNotice = styled(Alert)(({ theme }) => ({
  "& .MuiAlert-message": { width: "100%", minWidth: 0, overflowWrap: "anywhere" },
  "& button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& button": { width: "100%" } },
}));

export const ReviewList = styled("ul")({
  listStyle: "none",
  margin: 0,
  padding: 0,
  minWidth: 0,
});

export const ReviewRow = styled("li")(({ theme }) => ({
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  paddingBlock: theme.spacing(1),
  "&:first-of-type": { borderBlockStart: `1px solid ${theme.palette.divider}` },
  "& dl": {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: theme.spacing(2),
    margin: theme.spacing(0.5, 0, 0),
    fontVariantNumeric: "tabular-nums",
  },
  "& dt": { color: theme.palette.text.secondary, fontSize: theme.typography.pxToRem(12) },
  "& dd": { margin: 0, overflowWrap: "anywhere" },
}));
