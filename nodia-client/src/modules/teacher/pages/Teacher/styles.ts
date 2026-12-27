import { alpha, styled } from "@mui/material/styles";
import { Box, Chip, FormControlLabel, Paper, Stack, Typography } from "@mui/material";
import { productBrandStyle } from "../../../../theme/productBrand";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
import { contentPanel } from "../../../../theme/contentPanel";

export const ProductBrand = styled(Typography)(productBrandStyle);
export const PlanFilters = styled(Stack)(({ theme }) => ({ gap: theme.spacing(1), alignItems: "flex-start", [theme.breakpoints.up("sm")]: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", columnGap: theme.spacing(2) } }));
export const PlanSearch = styled(Box)(({ theme }) => ({ width: "100%", minWidth: 0, [theme.breakpoints.up("sm")]: { width: "50%" } }));
export const ArchivedFilter = styled(FormControlLabel)(({ theme }) => ({ margin: 0, minHeight: 44, "& .MuiFormControlLabel-label": { ...theme.typography.body2 } }));
export const StateChip = styled(Chip)(({ theme }) => ({ fontWeight: theme.typography.fontWeightBold }));

export const Page = styled(Stack)(({ theme }) => ({
  ...clientEditorialTypography,
  gap: theme.spacing(3), minWidth: 0,
  "& .MuiButton-root": { minHeight: 44 },
  "& .MuiIconButton-root": { width: 44, height: 44 },
}));
export const SessionPage = styled(Page)(({ theme }) => ({ gap: theme.spacing(2) }));
export const Header = styled(Box)(({ theme }) => ({
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: theme.spacing(2), flexWrap: "wrap",
  paddingBlockEnd: theme.spacing(1.5), borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& h1": { fontFamily: "var(--nodia-editorial-display)", fontSize: "clamp(2rem, 1.45rem + 1.6vw, 3rem)", fontWeight: 600 },
  "& > button": { [theme.breakpoints.down("sm")]: { width: "100%" } },
}));
export const SessionTitleRow = styled(Box)(({ theme }) => ({
  display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "start", gap: theme.spacing(2),
  "& h1": { minWidth: 0, overflowWrap: "anywhere" },
  "& .MuiChip-root": { justifySelf: "start", alignSelf: "center", flexShrink: 0 },
  [theme.breakpoints.down("sm")]: { gridTemplateColumns: "minmax(0, 1fr)", gap: theme.spacing(.75) },
}));
export const SessionActions = styled(Stack)(({ theme }) => ({
  display: "flex", flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: theme.spacing(1), minWidth: 0,
  "& > button": { minHeight: 44, [theme.breakpoints.down("sm")]: { width: "100%" } },
}));
export const Panel = styled(Paper)(({ theme }) => ({
  ...contentPanel(theme),
  padding: theme.spacing(3),
  overflowWrap: "anywhere",
  [theme.breakpoints.down("sm")]: { padding: theme.spacing(2) },
}));
export const PlanCard = styled("li")(({ theme }) => ({
  ...contentPanel(theme),
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.spacing(2),
  padding: theme.spacing(2),
  overflowWrap: "anywhere",
  "& h2": { fontFamily: "var(--nodia-editorial-display)", fontSize: "1.5rem", fontWeight: 600, lineHeight: 1.2 },
  "& > a": { justifySelf: "stretch" },
  "@container (min-width: 40rem)": {
    gridTemplateColumns: "minmax(0, 1fr) minmax(8rem, 13rem) auto",
    "& > a": { justifySelf: "end" },
  },
}));
export const PlanStatus = styled(Stack)(({ theme }) => ({
  flexDirection: "row", flexWrap: "wrap", gap: theme.spacing(1), alignItems: "center", minWidth: 0,
  "& .MuiChip-root": { maxWidth: "100%" },
}));
export const Workspace = styled(Box)(({ theme }) => ({ display: "grid", gridTemplateColumns: "minmax(0,1fr)", alignItems: "start", gap: theme.spacing(3, 3), [theme.breakpoints.up("md")]: { gridTemplateColumns: "minmax(220px, 27%) minmax(0, 1fr)" } }));
export const PlanGrid = styled("ul")(({ theme }) => ({
  display: "grid", gap: theme.spacing(3), listStyle: "none", margin: 0, padding: 0,
  minWidth: 0, containerType: "inline-size",
}));
export const Actions = styled(Stack)(({ theme }) => ({ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing(1), "& > button, & > a": { minHeight: 44, [theme.breakpoints.down("sm")]: { width: "100%" } } }));
export const LessonHeader = styled("header")(({ theme }) => ({
  paddingBlockEnd: theme.spacing(1.5), borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& h2": { fontWeight: 700, overflowWrap: "anywhere", scrollMarginBlockStart: theme.spacing(2) },
  "& .MuiTypography-overline": { color: theme.palette.text.secondary },
}));
export const QuizHeader = styled(Stack)(({ theme }) => ({
  flexDirection: "row", alignItems: "baseline", justifyContent: "space-between",
  flexWrap: "wrap", gap: theme.spacing(.5, 2),
  "& h2": { fontWeight: 700, scrollMarginBlockStart: theme.spacing(2) },
}));
export const QuizSteps = styled("nav")(({ theme }) => ({
  display: "flex", flexWrap: "wrap", gap: theme.spacing(1),
  "& .MuiButton-root": { minWidth: 44, paddingInline: theme.spacing(1) },
  '& [aria-current="step"].Mui-disabled': {
    backgroundColor: alpha(theme.palette.primary.main, 0.18),
    color: theme.palette.primary.main,
    boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.65)}`,
  },
  '& [data-submitted="true"].MuiButton-outlined:not(.Mui-disabled)': {
    backgroundColor: alpha(theme.palette.success.main, 0.09),
    color: theme.palette.success.main,
    borderColor: alpha(theme.palette.success.main, 0.5),
  },
}));
export const PracticeResult = styled("section")(({ theme }) => ({
  display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "start",
  gap: theme.spacing(1.5), padding: theme.spacing(2), borderRadius: theme.spacing(1.5),
  border: `1px solid ${alpha(theme.palette.success.main, 0.34)}`,
  background: alpha(theme.palette.success.main, theme.palette.mode === "dark" ? 0.085 : 0.055),
  "& .practice-result-icon": {
    display: "grid", placeItems: "center", width: 44, height: 44,
    borderRadius: theme.spacing(1.25), color: theme.palette.success.main,
    backgroundColor: alpha(theme.palette.success.main, 0.13),
  },
  "& .practice-result-next": { gridColumn: "1 / -1", alignItems: "flex-start", minWidth: 0 },
  "& h3": { fontWeight: 700, scrollMarginBlockStart: theme.spacing(2) },
  "& .MuiLinearProgress-root": { height: 6, borderRadius: theme.spacing(1), maxWidth: 270 },
  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(2.5), gap: theme.spacing(2),
    gridTemplateColumns: "auto minmax(0, 1fr) auto", alignItems: "center",
    "& .practice-result-next": { gridColumn: "auto", alignItems: "flex-end", maxWidth: 270, textAlign: "end" },
  },
}));

export const CourseHeader = styled("header")(({ theme }) => ({
  display: "grid", minWidth: 0, gap: theme.spacing(.75), paddingBlockEnd: theme.spacing(2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& p": { maxWidth: "70ch", overflowWrap: "anywhere" },
}));

export const CourseIndex = styled("aside")(({ theme }) => ({
  minWidth: 0, borderBlock: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.up("md")]: { borderBlock: 0, borderInlineEnd: `1px solid ${theme.palette.divider}`, paddingInlineEnd: theme.spacing(2) },
}));

export const CourseReading = styled(Stack)(({ theme }) => ({
  minWidth: 0, maxWidth: "58rem", width: "100%", gap: theme.spacing(3),
}));

export const CourseSection = styled("section")({ minWidth: 0, overflowWrap: "anywhere" });

export const ReviewComparison = styled(Box)(({ theme }) => ({
  display: "grid", gap: theme.spacing(2), gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 20rem), 1fr))",
  "& > div": { minWidth: 0, overflowWrap: "anywhere", borderBlockStart: `1px solid ${theme.palette.divider}`, paddingBlockStart: theme.spacing(1) },
}));
