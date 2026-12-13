import { alpha, styled } from "@mui/material/styles";

export const Flow = styled("section")(({ theme }) => {
  const { text, primary } = theme.palette;
  const border = "1px solid " + alpha(text.primary, 0.2);
  return {
    marginInline: "auto", maxWidth: "66rem", overflowWrap: "anywhere", lineHeight: 1.5,
    "& h1, & h2": { fontFamily: "Georgia, serif", lineHeight: 1.15, fontWeight: 500, margin: "0 0 1rem" },
    "& h1": { fontSize: "clamp(2rem, 5vw, 3.4rem)" },
    "& h2": { fontSize: "1.6rem" },
    "& p": { margin: "0.5rem 0" },
    "& .columns": {
      display: "grid", gap: theme.spacing(3), alignItems: "start",
      [theme.breakpoints.up("md")]: { gridTemplateColumns: "minmax(0, 1.6fr) minmax(18rem, 1fr)", gap: theme.spacing(5) },
    },
    "& article": { paddingBlock: theme.spacing(2), borderTop: border },
    "& aside": { borderRadius: 12, padding: "clamp(1rem, 3vw, 2rem)", background: alpha(text.primary, 0.05) },
    "& .row, & .actions": { display: "flex", alignItems: "center", gap: theme.spacing(1.5), flexWrap: "wrap" },
    "& .row": { justifyContent: "space-between", marginBlock: theme.spacing(1), fontVariantNumeric: "tabular-nums" },
    "& .total": { borderTop: border, paddingTop: theme.spacing(2), fontSize: "1.2rem" },
    "& a, & button": {
      display: "inline-flex", justifyContent: "center", alignItems: "center", font: "inherit", color: "inherit",
      minHeight: 44, boxSizing: "border-box", fontWeight: 650, textUnderlineOffset: "0.2em",
    },
    "& button, & .primary": {
      minWidth: 44, padding: theme.spacing(0.75, 1.25), border, borderRadius: 8, background: "transparent", cursor: "pointer",
    },
    "& .primary": {
      background: primary.main, color: primary.contrastText, border: 0, textDecoration: "none",
      minHeight: 48, marginBlock: theme.spacing(1), width: "100%",
    },
    "& button:disabled": { opacity: 0.55, cursor: "default" },
    "& .notice": { borderInlineStart: "4px solid", paddingInlineStart: theme.spacing(1.5), marginBlock: theme.spacing(2) },
    "& .status": { fontSize: "1.2rem", fontWeight: 650 },
    "& :focus-visible": { outline: "3px solid " + text.primary, outlineOffset: 3 },
  };
});
