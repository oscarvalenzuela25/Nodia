import { alpha, styled } from "@mui/material/styles";

export const Layout = styled("div")(({ theme }) => {
  const { text, primary } = theme.palette;
  const border = "1px solid " + alpha(text.primary, 0.23);
  return {
    overflowWrap: "anywhere",
    lineHeight: 1.5,
    "& h1, & h2, & p, & ul": { margin: 0 },
    "& h1": { fontSize: "clamp(1.8rem, 4vw, 2.7rem)", letterSpacing: "-.04em" },
    "& h2": { fontSize: "1.25rem", letterSpacing: "-.02em", scrollMarginTop: 100 },
    "& a": { color: "inherit", textUnderlineOffset: "0.2em" },
    "& summary": { cursor: "pointer", fontWeight: 600, paddingBlock: 10 },
    "& summary:focus-visible": { outline: "2px solid currentColor", outlineOffset: 2 },
    "& details p": { whiteSpace: "pre-wrap", marginBottom: 12 },
    "& .columns": {
      display: "grid", gap: theme.spacing(3), alignItems: "start", marginTop: theme.spacing(3),
      gridTemplateColumns: "minmax(0, 1fr)",
      [theme.breakpoints.up("md")]: { gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: theme.spacing(6) },
    },
    "& .pair": {
      display: "grid", gap: theme.spacing(2),
      [theme.breakpoints.up("sm")]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
    },
    "& fieldset, & aside": {
      display: "grid", gap: theme.spacing(2), minWidth: 0, border: 0, margin: 0, padding: 0,
    },
    "& aside": {
      background: alpha(text.primary, 0.045), borderRadius: theme.shape.borderRadius,
      padding: theme.spacing(2),
      [theme.breakpoints.up("sm")]: { padding: theme.spacing(3) },
    },
    "& form + form": { marginTop: theme.spacing(3), paddingTop: theme.spacing(3), borderTop: border },
    "& label": { display: "grid", gap: 5, fontSize: "0.9375rem", fontWeight: 600 },
    "& input, & button": {
      minWidth: 0, font: "inherit", fontSize: "1rem", color: "inherit", background: "transparent",
      borderRadius: theme.shape.borderRadius, border: "1px solid " + alpha(text.primary, 0.5),
      padding: theme.spacing(1.25, 1.5), minHeight: 46, boxSizing: "border-box", width: "100%",
    },
    "& input": { fontWeight: 400, scrollMarginTop: 100 },
    "& input:user-invalid": { borderColor: theme.palette.error.main, borderWidth: 2 },
    "& .choice": {
      display: "flex", alignItems: "flex-start", gap: theme.spacing(1.5),
      cursor: "pointer", minHeight: 44, paddingBlock: 4,
    },
    "& .choice input": {
      flexShrink: 0, width: 20, height: 20, minHeight: 20, margin: "2px 0 0", accentColor: primary.main,
    },
    "& button": { fontWeight: 700, cursor: "pointer" },
    "& button.primary": { background: primary.main, color: primary.contrastText, borderColor: primary.main },
    "& button:enabled:hover": { boxShadow: "0 0 0 2px " + alpha(text.primary, 0.25) },
    "& :is(input, button):disabled": { opacity: 0.6, cursor: "default" },
    "& :focus-visible": { outline: "2px solid " + text.primary, outlineOffset: 3 },
    "& small": { display: "block", fontSize: "0.9rem", fontWeight: 400 },
    "& ul": { listStyle: "none", padding: 0, display: "grid", gap: theme.spacing(1.5) },
    "& .row": {
      display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: theme.spacing(1),
      flexWrap: "wrap", fontVariantNumeric: "tabular-nums",
    },
    "& .total": { borderTop: border, paddingTop: theme.spacing(2), fontSize: "1.15rem", fontWeight: 700 },
    "& [role=alert]": {
      padding: theme.spacing(1.5), borderInlineStart: "3px solid " + text.primary,
      background: alpha(text.primary, 0.06), scrollMarginTop: 100,
    },
  };
});
