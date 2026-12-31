import { alpha, getContrastRatio, type Theme } from "@mui/material/styles";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";

export const cvWorkspaceGrid = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: 2,
  rowGap: 3,
  alignItems: "start",
  "@container (min-width: 54rem)": { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" },
} as const;

export const cvWorkspaceColumn = {
  minWidth: 0,
  pt: 2,
} as const;

export const cvWorkspaceSection = {
  ...cvWorkspaceColumn,
  borderBlockStart: "1px solid",
  borderColor: "divider",
} as const;

export const cvWorkspaceHeading = ({ editorial }: Theme) => ({
  fontFamily: editorial ? "var(--nodia-editorial-display)" : undefined,
  fontSize: editorial ? "1.5rem" : undefined,
  lineHeight: 1.15,
  fontWeight: 700,
  overflowWrap: "anywhere",
} as const);

export const cvModeChoice = {
  minHeight: 44,
  flex: { xs: 1, sm: "0 0 auto" },
  minWidth: 0,
  overflowWrap: "anywhere",
  textTransform: "none",
} as const;

export const cvOfferSourceChoice = {
  minHeight: 44,
  px: 1.25,
  textTransform: "none",
  whiteSpace: "nowrap",
} as const;

export const cvFieldsGrid = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: 1.5,
  "@container (min-width: 31rem)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
} as const;

export const cvPrimaryHover = ({ palette }: Theme) => {
  const { dark, contrastText } = palette.primary;
  const { black, white } = palette.common;
  const hoverText = [contrastText, white, black].find((color) => getContrastRatio(color, dark) >= 4.5);

  return {
    "@media (hover: hover)": { "&:hover": { "--variant-containedColor": hoverText ?? contrastText } },
  };
};

export const cvEvidenceHighlight = ({ palette }: Theme) => ({
  "&[data-cv-evidence-highlighted]": {
    backgroundColor: alpha(palette.primary.main, palette.action.selectedOpacity),
    outline: `2px solid ${palette.primary.main}`,
    outlineOffset: -2,
    borderRadius: 0,
    scrollMarginBlock: "4rem",
  },
});

const cvTemplateColors = {
  professional: { light: "#1c1d20", dark: "#e7e6e4" },
  classic: { light: "#224e62", dark: "#a9cbd8" },
  compact: { light: "#364558", dark: "#c3cfdf" },
  editorial: { light: "#664b35", dark: "#e0c3aa" },
  contemporary: { light: "#29477a", dark: "#b6c9f2" },
} satisfies Record<CvPdfTemplate, { light: string; dark: string }>;

const serif = 'Georgia, "Times New Roman", serif';

export const cvDraftDocumentStyle = (template: CvPdfTemplate) => ({ palette, typography, spacing }: Theme) => {
  const compact = template === "compact";
  const contemporary = template === "contemporary";
  const professional = template === "professional";
  const headlineFont = professional || template === "editorial" ? serif : typography.fontFamily;
  const accent = cvTemplateColors[template][palette.mode];
  const headingColor = getContrastRatio(accent, palette.background.paper) >= 4.5 ? accent : palette.text.primary;

  return {
    display: "grid",
    alignSelf: "center",
    width: "100%",
    maxWidth: "50rem",
    minWidth: 0,
    boxSizing: "border-box",
    containerType: "inline-size",
    p: { xs: 2, sm: compact ? 2.5 : 3.5 },
    gap: compact ? 1.5 : 2,
    borderRadius: 1,
    color: "text.primary",
    fontFamily: professional ? serif : typography.fontFamily,
    fontSize: "0.9rem",
    lineHeight: compact ? 1.4 : 1.48,
    overflowWrap: "anywhere",
    "& h3, & h4, & h5, & p, & ul": { m: 0 },
    "& .CvDraftDocument-header": {
      textAlign: "center",
      "&::before": contemporary ? {
        content: '""',
        display: "block",
        width: "2rem",
        height: "3px",
        mx: "auto",
        mb: 1,
        bgcolor: headingColor,
      } : undefined,
    },
    "& .CvDraftDocument-name": {
      color: headingColor,
      fontFamily: headlineFont,
      fontSize: compact ? "1.45rem" : "1.65rem",
      fontWeight: 700,
      lineHeight: 1.12,
    },
    "& .CvDraftDocument-titles": { mt: 0.5, fontWeight: 650 },
    "& .CvDraftDocument-contact": { mt: 0.25, fontSize: "0.84rem", color: "text.secondary" },
    "& .CvDraftDocument-sectionTitle": {
      mb: compact ? 0.5 : 0.65,
      color: headingColor,
      fontFamily: headlineFont,
      fontSize: professional || compact ? "0.91rem" : "1rem",
      lineHeight: 1.22,
      fontWeight: 700,
      textTransform: professional ? "uppercase" : "none",
      letterSpacing: professional ? "0.045em" : undefined,
      ...(contemporary
        ? { borderInlineStart: `3px solid ${headingColor}`, paddingInlineStart: spacing(1) }
        : !compact && { pb: 0.35, borderBottom: `1px solid ${alpha(headingColor, professional ? 0.7 : 0.48)}` }),
    },
    "& .CvDraftDocument-entry + .CvDraftDocument-entry": { mt: compact ? 0.65 : 1 },
    "& h5": { fontWeight: 700, fontSize: "inherit", minWidth: 0 },
    "& .CvDraftDocument-entryHeader": {
      display: "flex",
      flexDirection: "column",
      rowGap: spacing(0.1),
    },
    "& .CvDraftDocument-period": {
      color: "text.secondary",
      fontVariantNumeric: "tabular-nums",
      fontSize: "0.84rem",
    },
    "& .CvDraftDocument-detail": { whiteSpace: "pre-line" },
    "& .CvDraftDocument-bullets": { paddingInlineStart: "1.15em" },
    "@container (min-width: 29rem)": {
      "& .CvDraftDocument-name": { fontSize: compact ? "1.75rem" : "2rem" },
      "& .CvDraftDocument-entryHeader": {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        alignItems: "baseline",
        columnGap: spacing(1.5),
      },
    },
  } as const;
};
