import { alpha, styled } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import { editorialActionStyle } from "../../../../components/editorialActionStyle";

export const WelcomeLayout = styled("div")(({ theme }) => ({
  ...editorialTypographyScope,
  fontFamily: theme.typography.fontFamily,
  display: "grid",
  alignItems: "center",
  justifySelf: "center",
  alignSelf: "center",
  inlineSize: "min(100%, 66rem)",
  paddingBlock: theme.spacing(3),
  gap: theme.spacing(2.5),
  "@container (min-width: 47rem)": {
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 0.9fr)",
    gap: theme.spacing(5),
    paddingInline: theme.spacing(3),
  },
}));

export const WelcomeContent = styled("div")(({ theme }) => ({
  display: "grid",
  justifyItems: "center",
  textAlign: "center",
  gap: theme.spacing(1.5),
  "& h1": {
    margin: 0,
    maxInlineSize: "13ch",
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "clamp(2.75rem, 5.3vw, 4.5rem)",
    lineHeight: 1,
    fontWeight: 600,
    letterSpacing: "-0.035em",
    textWrap: "balance",
  },
  "& p": {
    margin: 0,
    maxInlineSize: "40ch",
    fontSize: "clamp(0.9375rem, 1.5vw, 1.125rem)",
    lineHeight: 1.65,
    textWrap: "pretty",
  },
  "@container (min-width: 47rem)": { justifyItems: "start", textAlign: "start" },
}));

export const WelcomeActions = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  marginBlockStart: theme.spacing(1),
  inlineSize: "min(100%, 29rem)",
  "& .MuiButton-root": {
    ...editorialActionStyle,
    minBlockSize: 48,
    paddingInline: theme.spacing(1.5),
  },
  "& .MuiButton-outlined": {
    borderColor: alpha(theme.palette.text.primary, 0.55),
    color: theme.palette.text.primary,
    backgroundColor: theme.palette.background.default,
    "&:hover": { borderColor: "currentColor", backgroundColor: theme.palette.background.paper },
  },
  "& .tour-trigger": { justifySelf: "center" },
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "repeat(2, max-content)",
    justifyContent: "center",
    "& .MuiButton-root": { paddingInline: theme.spacing(2) },
    "& .tour-trigger": { gridColumn: "1 / -1" },
  },
  "@container (min-width: 47rem)": {
    justifyContent: "start",
    "& .tour-trigger": { justifySelf: "start", marginInlineStart: theme.spacing(-1) },
  },
}));

export const ModelPreview = styled("div")(({ theme }) => ({
  position: "relative",
  isolation: "isolate",
  justifySelf: "center",
  inlineSize: "min(100%, 20rem)",
  aspectRatio: "1.85",
  color: theme.palette.primary.main,
  "&::before": {
    content: '""',
    position: "absolute",
    inset: "-15% -4%",
    zIndex: -1,
    background: `radial-gradient(ellipse at center, ${alpha(theme.palette.primary.main, 0.19)}, transparent 66%)`,
  },
  "& .preview-wire": {
    position: "absolute",
    insetInlineStart: "43%",
    inlineSize: "17%",
    blockSize: "24%",
    color: alpha(theme.palette.primary.main, 0.7),
    borderStyle: "solid",
    borderWidth: 0,
    borderInlineEndWidth: 2,
  },
  "& .preview-wire::before": {
    content: '""',
    position: "absolute",
    insetInlineStart: -3,
    inlineSize: 7,
    blockSize: 7,
    borderRadius: "50%",
    backgroundColor: theme.palette.primary.main,
  },
  "& .preview-wire-top": { insetBlockStart: "23%", borderBlockStartWidth: 2, borderStartEndRadius: 10 },
  "& .preview-wire-top::before": { insetBlockStart: -4 },
  "& .preview-wire-bottom": { insetBlockEnd: "21%", borderBlockEndWidth: 2, borderEndEndRadius: 10 },
  "& .preview-wire-bottom::before": { insetBlockEnd: -4 },
  "@container (min-width: 47rem)": { inlineSize: "100%", aspectRatio: "1.28" },
}));

export const PreviewNode = styled("div")(({ theme }) => ({
  position: "absolute",
  inlineSize: "43%",
  border: `1px solid ${alpha(theme.palette.primary.main, 0.28)}`,
  borderRadius: theme.spacing(1.5),
  overflow: "clip",
  backgroundColor: theme.palette.background.paper,
  boxShadow: theme.shadows[4],
  "&[data-node='projects']": { insetInlineStart: "2%", insetBlockStart: "2%" },
  "&[data-node='tasks']": {
    insetInlineEnd: "1%",
    insetBlockStart: "30%",
    inlineSize: "47%",
    borderColor: alpha(theme.palette.primary.main, 0.55),
  },
  "&[data-node='members']": { insetInlineStart: "6%", insetBlockEnd: "0%" },
  "& .preview-node-header": {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.75, 1),
    backgroundColor: alpha(theme.palette.primary.main, 0.13),
    color: theme.palette.text.primary,
    fontSize: "clamp(0.7rem, 1.3vw, 0.95rem)",
    fontWeight: 700,
  },
  "& .preview-node-header svg": { color: theme.palette.primary.main },
  "& .preview-fields": {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    alignItems: "center",
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.75, 1),
    fontSize: "0.85rem",
  },
  "& .preview-fields span": {
    blockSize: 4,
    inlineSize: "70%",
    borderRadius: 4,
    backgroundColor: alpha(theme.palette.text.primary, 0.24),
  },
  "& .preview-fields span:nth-of-type(2)": { inlineSize: 4, justifySelf: "center" },
  "& .preview-fields span:last-child": { inlineSize: "47%" },
  "@container (min-width: 47rem)": {
    "& .preview-node-header, & .preview-fields": { padding: theme.spacing(1.25, 1.5) },
  },
}));
