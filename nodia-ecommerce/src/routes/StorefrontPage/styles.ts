import { alpha, styled } from "@mui/material/styles";
import { StorefrontImage } from "../../StorefrontImage";

export const Content = styled("section")(({ theme }) => ({
  maxWidth: "48rem",
  overflowWrap: "anywhere",
  paddingBlock: theme.spacing(2, 5),
}));

export const HeroContainer = styled("div")({ containerType: "inline-size" });

export const Hero = styled("section")(({ theme }) => ({
  display: "grid",
  minWidth: 0,
  overflow: "hidden",
  border: "1px solid " + alpha(theme.palette.text.primary, 0.12),
  borderRadius: theme.spacing(2),
  backgroundColor: alpha(theme.palette.primary.main, 0.065),
  "@container (min-width: 54rem)": {
    "&:has(> :nth-child(2))": { gridTemplateColumns: "minmax(0, 0.98fr) minmax(0, 1.02fr)" },
  },
}));

export const HeroCopy = styled("div")({
  alignSelf: "center",
  overflowWrap: "anywhere",
  padding: "clamp(1.5rem, 4.5cqi, 3.75rem)",
});

export const HeroImage = styled(StorefrontImage)({
  aspectRatio: "4 / 3",
  "@container (min-width: 54rem)": { aspectRatio: "auto", minHeight: "23rem" },
  "& img": { objectFit: "cover" },
});

export const Heading = styled("h1")({
  margin: 0,
  maxWidth: "18ch",
  fontFamily: 'Georgia, "Times New Roman", serif',
  fontSize: "clamp(2.5rem, 6.1vw, 5rem)",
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
  gap: theme.spacing(1.5),
  borderRadius: "999px",
  backgroundColor: theme.palette.primary.main,
  color: theme.palette.primary.contrastText,
  fontWeight: 600,
  textDecoration: "none",
  "&:hover": { textDecoration: "underline", textUnderlineOffset: "0.2em" },
  "&:focus-visible": { outlineColor: theme.palette.text.primary },
}));

export const Categories = styled("section")(({ theme }) => ({
  marginBlockStart: "clamp(2.5rem, 5vw, 4rem)",
  "& h2": {
    fontFamily: 'Georgia, "Times New Roman", serif',
    fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)",
    fontWeight: 400,
    marginBlock: theme.spacing(0, 2.25),
  },
}));

export const CategoryGrid = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 13rem), 1fr))",
  listStyleType: "none",
  padding: 0,
  margin: 0,
  gap: theme.spacing(1.25),
}));

export const CategoryLink = styled("a")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  height: "100%",
  minHeight: 64,
  padding: theme.spacing(1.25, 2),
  borderRadius: theme.spacing(1.25),
  border: "1px solid " + alpha(theme.palette.text.primary, 0.22),
  color: theme.palette.text.primary,
  textDecoration: "none",
  fontSize: "1.0625rem",
  fontWeight: 600,
  overflowWrap: "anywhere",
  "&:hover": { textDecoration: "underline", textUnderlineOffset: "0.22em" },
}));

export const ContactDetails = styled("dl")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2.5),
  marginBlock: theme.spacing(4, 0),
  "& dt": { fontWeight: 600 },
  "& dd": { margin: 0 },
  "& address": { fontStyle: "normal" },
  "& a": { color: "inherit", textUnderlineOffset: "0.22em" },
}));

export const FaqList = styled("div")(({ theme }) => ({
  marginBlockStart: theme.spacing(3),
  "& details": { borderBlockEnd: "1px solid " + alpha(theme.palette.text.primary, 0.24) },
  "& summary": { minHeight: 44, cursor: "pointer", padding: theme.spacing(1.5, 0), fontWeight: 600 },
  "& p": { whiteSpace: "pre-line", margin: theme.spacing(0, 0, 2) },
}));
