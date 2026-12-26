import { Box, TableContainer } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export const ReportWrapper = styled(Box)(({ theme }) => ({
  minWidth: 0, width: "100%", maxWidth: "100%", display: "flex", flexDirection: "column", gap: theme.spacing(2), overflowWrap: "anywhere",
  "& > div, & [data-boneyard-content]": { minWidth: 0, width: "100%", maxWidth: "100%" },
  "& button": { minHeight: 44, alignSelf: "flex-start", [theme.breakpoints.down("sm")]: { width: "100%" } },
  [theme.breakpoints.down("sm")]: {
    "& .MuiAlert-root:has(.MuiAlert-action)": { display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)" },
    "& .MuiAlert-action": { gridColumn: "1 / -1", margin: 0, padding: 0 },
  },
}));
export const ReportHeading = styled("h4")(({ theme }) => ({
  ...theme.typography.subtitle1, margin: 0, fontWeight: 700,
  ...(theme.editorial && { fontFamily: `var(--nodia-editorial-display, ${theme.typography.fontFamily})`, fontSize: "1.35rem" }),
}));
export const SourceBlock = styled("section")(({ theme }) => ({
  minWidth: 0, width: "100%", maxWidth: "100%",
  ...(theme.editorial
    ? { borderTop: `1px solid ${theme.palette.divider}`, paddingTop: theme.spacing(1.5) }
    : { borderLeft: `3px solid ${theme.palette.divider}`, paddingLeft: theme.spacing(1.5) }),
  display: "flex", flexDirection: "column", gap: theme.spacing(1),
  "& > div": { minWidth: 0, maxWidth: "100%" },
}));
export const SourceMetadata = styled("div")(({ theme }) => ({
  display: "grid", gap: theme.spacing(0.5),
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 12rem), 1fr))",
}));
export const ReportDetails = styled("div")(({ theme }) => ({
  display: "flex", flexDirection: "column", gap: theme.spacing(2),
}));
export const ReportTableContainer = styled(TableContainer)(({ theme }) => {
  const thumb = alpha(theme.palette.mode === "dark" ? "#ffffff" : "#000000", 0.2);
  return {
    minWidth: 0, maxWidth: "100%", overflowX: "auto", scrollbarWidth: "thin", scrollbarColor: `${thumb} transparent`,
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
    "& td, & th": { fontVariantNumeric: "tabular-nums" },
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { background: thumb, borderRadius: 9999, border: "none", "&:hover": { background: alpha(theme.palette.mode === "dark" ? "#ffffff" : "#000000", 0.35) } },
  };
});
