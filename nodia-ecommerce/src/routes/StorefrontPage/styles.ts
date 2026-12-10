import { styled } from "@mui/material/styles";

export const Content = styled("section")(({ theme }) => ({
  maxWidth: "53rem",
  borderBlockStart: "5px solid " + theme.palette.primary.main,
  paddingBlockStart: theme.spacing(4),
  overflowWrap: "anywhere",
  [theme.breakpoints.up("sm")]: { paddingBlockStart: theme.spacing(6) },
}));

export const Heading = styled("h1")({
  margin: 0,
  maxWidth: "18ch",
  fontFamily: 'Georgia, "Times New Roman", serif',
  fontSize: "clamp(2.5rem, 7vw, 5rem)",
  fontWeight: 400,
  lineHeight: 1.04,
  textWrap: "balance",
});

export const Copy = styled("p")(({ theme }) => ({
  maxWidth: "54ch",
  marginBlock: theme.spacing(2.5, 2.5),
  fontSize: "clamp(1.0625rem, 2.5vw, 1.375rem)",
  lineHeight: 1.6,
  whiteSpace: "pre-line",
}));

export const ProductLink = styled("a")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  marginBlockStart: theme.spacing(1),
  paddingInline: theme.spacing(2.5),
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.primary.main,
  color: theme.palette.primary.contrastText,
  fontWeight: 600,
  textDecoration: "none",
  "&:hover": { textDecoration: "underline", textUnderlineOffset: "0.2em" },
  "&:focus-visible": { outlineColor: theme.palette.text.primary },
}));
