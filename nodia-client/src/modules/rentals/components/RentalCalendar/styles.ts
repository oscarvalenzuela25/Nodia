import { Box, Button } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { contentPanel } from "../../../../theme/contentPanel";

export const Wrapper = styled("section")({
  minWidth: 0,
  container: "rental-agenda / inline-size",
});

export const CalendarLayout = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3, 2),
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  "@container rental-agenda (min-width: 900px)": {
    gridTemplateColumns: "minmax(0, 1fr) minmax(16rem, 27%)",
  },
}));

export const CalendarPanel = styled(Box)(({ theme }) => ({
  ...contentPanel(theme),
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  padding: theme.spacing(2),
}));

export const ContextPanel = styled(CalendarPanel)(({ theme }) => ({
  "@container rental-agenda (min-width: 900px)": {
    position: "sticky",
    top: theme.spacing(2),
  },
}));

export const CalendarTitle = styled("h2")(({ theme }) => ({
  margin: 0,
  fontFamily: theme.editorial ? "var(--nodia-editorial-display)" : theme.typography.fontFamily,
  fontSize: "clamp(1.5rem, 1.25rem + 0.65vw, 2rem)",
  lineHeight: 1.1,
  fontWeight: 600,
  overflowWrap: "anywhere",
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
  },
}));

export const Toolbar = styled(Box)(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(1, 2),
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  "& > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& > button": { width: "100%" } },
}));

export const PeriodNavigation = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "44px minmax(0, 1fr) 44px",
  alignItems: "center",
  gap: theme.spacing(0.5),
  minWidth: 0,
  "& > h2": { textAlign: "center" },
  [theme.breakpoints.down("sm")]: { width: "100%" },
}));

export const CalendarViewControls = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  flexWrap: "wrap",
  "& .MuiToggleButton-root": { minHeight: 44, lineHeight: 1.3 },
  [theme.breakpoints.down("sm")]: {
    width: "100%",
    "& > *": { width: "100%" },
    "& .MuiToggleButton-root": { flex: 1, minWidth: 0 },
  },
}));

export const CalendarGrid = styled(Box)(({ theme }) => {
  const ink = theme.palette.mode === "dark" ? "#fff" : "#000";
  return {
    minWidth: 0,
    overflowX: "auto",
    fontVariantNumeric: "tabular-nums",
    scrollbarWidth: "thin",
    scrollbarColor: `${alpha(ink, 0.2)} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { borderRadius: 9999, background: alpha(ink, 0.2) },
    "&::-webkit-scrollbar-thumb:hover": { background: alpha(ink, 0.35) },
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
    "& > *": { minWidth: "38rem" },
    "& :is([role=button], [role=link]):focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
    "& .rental-event": {
      minHeight: 28,
      borderRadius: 0,
      borderInlineStart: `3px solid var(--rental-event-accent, ${theme.palette.text.secondary})`,
    },
    "& .rental-status-confirmed, & .rental-status-completed": { "--rental-event-accent": theme.palette.success.main },
    "& .rental-status-in_progress": { "--rental-event-accent": theme.palette.primary.main },
    "& .rental-status-draft, & .rental-status-cancelled": { "--rental-event-accent": theme.palette.warning.main },
    "& .rental-event-muted": { borderInlineStartStyle: "dashed" },
    "& .rental-turnover": { "--rental-event-accent": theme.palette.info.main },
    "& .rental-selected": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  };
});

export const Agenda = styled("ul")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  margin: 0,
  padding: 0,
  listStyle: "none",
  "& > li": { minWidth: 0 },
}));

export const AgendaCard = styled(Button)(({ theme }) => ({
  ...contentPanel(theme),
  width: "100%",
  minHeight: 44,
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: theme.spacing(0.5, 2),
  textAlign: "start",
  padding: theme.spacing(1, 1.5),
  color: theme.palette.text.primary,
  textTransform: "none",
  whiteSpace: "normal",
  overflowWrap: "anywhere",
  fontVariantNumeric: "tabular-nums",
  flexWrap: "wrap",
  "&[aria-pressed=true]": { backgroundColor: alpha(theme.palette.primary.main, 0.09) },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
}));

export const Legend = styled("ul")(({ theme }) => ({
  margin: 0,
  padding: 0,
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(0.5, 2),
  listStyle: "none",
  "& > li": {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    "&::before": {
      content: '""',
      width: 9,
      height: 9,
      border: "2px solid var(--rental-legend-accent, currentColor)",
    },
  },
  '& > [data-status="confirmed"]': { "--rental-legend-accent": theme.palette.success.main },
  '& > [data-status="in_progress"]': { "--rental-legend-accent": theme.palette.primary.main },
  '& > :is([data-status="draft"], [data-status="cancelled"])': {
    "--rental-legend-accent": theme.palette.warning.main,
    "&::before": { borderStyle: "dashed" },
  },
  '& > [data-status="preparation"]': { "--rental-legend-accent": theme.palette.info.main },
}));

export const CalendarLoading = styled(Box)(({ theme }) => ({
  backgroundImage: `repeating-linear-gradient(to bottom, ${alpha(theme.palette.text.primary, 0.08)} 0 12px, transparent 12px 36px)`,
  backgroundSize: "min(100%, 24rem) 100%",
  backgroundRepeat: "no-repeat",
  "&[data-grid-layout]": {
    border: `1px solid ${theme.palette.divider}`,
    backgroundImage: `linear-gradient(to right, ${theme.palette.divider} 1px, transparent 1px), linear-gradient(${theme.palette.divider} 1px, transparent 1px)`,
    backgroundSize: "calc(100% / 7) 100%, 100% 80px",
    backgroundRepeat: "repeat",
  },
}));
