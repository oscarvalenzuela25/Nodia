import { Drawer } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../../../theme/editorialTypography";

export const HistoryDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiDrawer-paper": {
    width: "min(100%, 540px)",
    overflow: "hidden",
    backgroundImage: "none",
    ...(theme.editorial && {
      ...clientEditorialTypography,
      borderInlineStart: `1px solid ${theme.palette.divider}`,
      boxSizing: "border-box",
    }),
    [theme.breakpoints.down("sm")]: { width: "100%" },
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .MuiDrawer-paper, & .MuiBackdrop-root": { transition: "none !important" },
  },
}));

export const HistoryHeader = styled("header")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  alignItems: "start",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2.5, 3),
  paddingTop: `max(${theme.spacing(2.5)}, env(safe-area-inset-top))`,
  borderBottom: `1px solid ${theme.palette.divider}`,
  flexShrink: 0,
  ...(theme.editorial && {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    "& h2": {
      fontFamily: "var(--nodia-editorial-display)",
      fontWeight: 600,
      fontSize: "clamp(1.75rem, 3vw, 2rem)",
      lineHeight: 1.05,
    },
  }),
  [theme.breakpoints.down("sm")]: { paddingInline: theme.spacing(2), columnGap: theme.spacing(1) },
}));

export const HistoryEmblem = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  width: 44,
  height: 44,
  border: `1px solid ${alpha(theme.palette.primary.main, 0.24)}`,
  borderRadius: theme.shape.borderRadius,
  backgroundColor: alpha(theme.palette.primary.main, 0.09),
  color: theme.palette.mode === "dark" ? theme.palette.primary.light : theme.palette.primary.dark,
}));

export const HistoryBody = styled("div")(({ theme }) => {
  const ink = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  return {
    backgroundColor: theme.editorial ? theme.palette.background.paper : theme.palette.background.default,
    flex: 1,
    minHeight: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    padding: theme.spacing(2.5, 3),
    paddingBottom: `max(${theme.spacing(2.5)}, env(safe-area-inset-bottom))`,
    scrollbarWidth: "thin",
    scrollbarColor: `${alpha(ink, 0.2)} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { background: alpha(ink, 0.2), borderRadius: 9999, border: 0 },
    "&::-webkit-scrollbar-thumb:hover": { background: alpha(ink, 0.35) },
    [theme.breakpoints.down("sm")]: { paddingInline: theme.spacing(2) },
  };
});

export const HistoryFooter = styled("footer")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
  gap: theme.spacing(1),
  flexShrink: 0,
  borderTop: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(1.5, 3),
  paddingBottom: `max(${theme.spacing(1.5)}, env(safe-area-inset-bottom))`,
  "& > .MuiAlert-root": { alignSelf: "stretch" },
  [theme.breakpoints.down("sm")]: { paddingInline: theme.spacing(2), alignItems: "stretch" },
}));

export const DayHeading = styled("h3")(({ theme }) => ({
  ...theme.typography.subtitle2,
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  margin: theme.spacing(0, 0, 1.25),
  fontWeight: 700,
  ...(theme.editorial && {
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "1.125rem",
    fontWeight: 600,
  }),
  "&::after": { content: '""', flex: 1, height: 1, backgroundColor: theme.palette.divider },
}));

export const EventList = styled("ol")(({ theme }) => ({
  position: "relative",
  display: "grid",
  gap: theme.spacing(1.5),
  padding: 0,
  margin: 0,
  listStyle: "none",
  "&::before": {
    content: '""',
    position: "absolute",
    insetBlock: theme.spacing(3, 0),
    insetInlineStart: 14,
    width: 1,
    backgroundColor: theme.palette.divider,
  },
  ...(theme.editorial && { gap: 0, "&::before": { display: "none" } }),
}));

export const EventRow = styled("li")(({ theme }) => ({
  position: "relative",
  display: "grid",
  alignItems: "start",
  gridTemplateColumns: "30px minmax(0, 1fr)",
  columnGap: theme.spacing(1.25),
  [theme.breakpoints.down("sm")]: { columnGap: theme.spacing(1) },
  ...(theme.editorial && { gridTemplateColumns: "24px minmax(0, 1fr)" }),
}));

export const EventGlyph = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  width: 30,
  height: 30,
  marginTop: theme.spacing(1.25),
  borderRadius: "50%",
  border: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.secondary,
  backgroundColor: theme.palette.background.paper,
  ...(theme.editorial && {
    width: 24,
    height: 24,
    border: 0,
    borderRadius: 0,
    backgroundColor: "transparent",
  }),
}));

export const EventCard = styled("article")(({ theme }) => ({
  minWidth: 0,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.75),
  padding: theme.spacing(1.5),
  backgroundColor: theme.palette.background.paper,
  overflowWrap: "anywhere",
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(1.75, 2) },
  ...(theme.editorial && {
    border: 0,
    borderBottom: `1px solid ${theme.palette.divider}`,
    borderRadius: 0,
    backgroundColor: "transparent",
    paddingInline: 0,
    [theme.breakpoints.up("sm")]: { padding: theme.spacing(1.75, 0) },
  }),
}));

export const ChangeList = styled("dl")(({ theme }) => ({
  display: "grid",
  margin: theme.spacing(1.25, 0, 0),
  "& > div": { borderTop: `1px solid ${theme.palette.divider}`, paddingBlock: theme.spacing(0.9) },
  "& > div:last-child": { paddingBottom: 0 },
  "& dt, & dd": { margin: 0 },
}));

export const ValueComparison = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
  alignItems: "start",
  gap: theme.spacing(0.8),
  marginTop: theme.spacing(0.75),
  fontVariantNumeric: "tabular-nums",
  "& > svg": { alignSelf: "center", color: theme.palette.text.secondary },
}));

export const ValueCell = styled("div")(({ theme }) => ({
  padding: theme.spacing(0.65, 0.9),
  minWidth: 0,
  backgroundColor: theme.palette.action.hover,
  borderRadius: theme.spacing(0.85),
  "&:last-child": { backgroundColor: alpha(theme.palette.primary.main, 0.09) },
  ...(theme.editorial && {
    padding: theme.spacing(0.5, 0),
    borderRadius: 0,
    backgroundColor: "transparent",
    "&:last-child": { backgroundColor: "transparent" },
  }),
}));
