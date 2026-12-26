import { Box, Button, Card, Drawer, FormControlLabel, Link, Stack, Typography } from "@mui/material";
import { alpha, styled, type Theme } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";

export const calendarChipColors = {
  violet: "primary", green: "success", blue: "info", amber: "warning",
} as const;

export const CalendarSection = styled(Stack)(({ theme }) => ({
  ...(theme.editorial && clientEditorialTypography),
  containerName: "teacher-calendar",
  containerType: "inline-size",
  minWidth: 0,
}));

export const CalendarHeading = styled(Typography)(({ theme }) => ({
  fontWeight: 700,
  overflowWrap: "anywhere",
  ...(theme.editorial && { fontFamily: "var(--nodia-editorial-display)", lineHeight: 1.15 }),
})) as typeof Typography;

export const CalendarWorkspace = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3, 2),
  minWidth: 0,
  alignItems: "start",
  gridTemplateColumns: "minmax(0, 1fr)",
  "@container teacher-calendar (min-width: 48rem)": {
    gridTemplateColumns: "minmax(208px, 282px) minmax(0, 1fr)",
  },
}));

export const CalendarPanel = styled(Card)(({ theme }) => ({
  borderRadius: theme.editorial ? 0 : theme.spacing(2),
  padding: theme.spacing(2),
  minWidth: 0,
  overflowWrap: "anywhere",
  backgroundImage: "none",
}));

export const CalendarActions = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  minWidth: 0,
  "& > .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { width: "100%", "& > .MuiButton-root": { width: "100%" } },
}));

export const CalendarBoardHeader = styled(Stack)(({ theme }) => ({
  flexDirection: "column",
  gap: theme.spacing(1),
  alignItems: "flex-start",
  justifyContent: "space-between",
  minWidth: 0,
  "@container teacher-calendar (min-width: 56rem)": { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
}));

function calendarScrollbar(theme: Theme) {
  const thumb = alpha(theme.palette.mode === "dark" ? "#ffffff" : "#000000", 0.2);
  const thumbHover = alpha(theme.palette.mode === "dark" ? "#ffffff" : "#000000", 0.35);
  return {
    scrollbarWidth: "thin" as const,
    scrollbarColor: thumb + " transparent",
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-thumb": { background: thumb, borderRadius: 9999, border: 0 },
    "&::-webkit-scrollbar-thumb:hover": { background: thumbHover },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
  };
}

export const CalendarGridFrame = styled(Stack)(({ theme }) => ({
  ...calendarScrollbar(theme),
  minWidth: 0,
  "&[data-view='grid']": {
    overflowX: "auto",
    overscrollBehaviorInline: "contain",
    "&:focus-visible": { outline: `2px solid ${theme.palette.text.primary}`, outlineOffset: 2 },
  },
}));

export const CalendarDayGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(44px, 1fr))",
  gap: theme.spacing(0.5),
  minWidth: 0,
}));

export const CalendarDayButton = styled(Button)(({ theme }) => ({
  minWidth: 0,
  minHeight: 44,
  padding: theme.spacing(0.5),
  fontVariantNumeric: "tabular-nums",
  justifyContent: "center",
  "&[data-done='true']:not(.Mui-disabled)": {
    backgroundColor: alpha(theme.palette.success.main, theme.palette.mode === "dark" ? 0.22 : 0.1),
    color: theme.palette.mode === "dark" ? theme.palette.success.light : theme.palette.success.dark,
    borderColor: alpha(theme.palette.success.main, 0.45),
  },
  "&[data-next='true']:not(.Mui-disabled)": {
    borderColor: theme.palette.primary.main,
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
  },
}));

export const CalendarDayListButton = styled(CalendarDayButton)(({ theme }) => ({
  width: "100%",
  justifyContent: "space-between",
  padding: theme.spacing(0.75, 1),
  gap: theme.spacing(1),
  textAlign: "start",
  textTransform: "none",
  "& .MuiTypography-root": { overflowWrap: "anywhere" },
  ...(theme.editorial && {
    border: 0,
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
    borderInlineStart: "2px solid transparent",
  }),
  "@container teacher-calendar (max-width: 28rem)": {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: theme.spacing(0.25),
  },
}));

export const StudyCalendarDrawer = styled(Drawer)(({ theme }) => ({
  "& .MuiDrawer-paper": {
    ...(theme.editorial && clientEditorialTypography),
    width: "min(100%, 520px)",
    maxWidth: "100%",
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    backgroundImage: "none",
    borderInlineStart: "1px solid " + theme.palette.divider,
  },
}));

export const CalendarDrawerBody = styled(Box)(({ theme }) => ({
  ...calendarScrollbar(theme),
  minHeight: 0,
  flex: 1,
  overflowY: "auto",
  overscrollBehaviorY: "contain",
  padding: theme.spacing(2),
  paddingBottom: `max(${theme.spacing(2)}, env(safe-area-inset-bottom))`,
  overflowWrap: "anywhere",
}));

export const CalendarDrawerFooter = styled("footer")(({ theme }) => ({
  flexShrink: 0,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(1.5, 2, 2),
  paddingBottom: `max(${theme.spacing(2)}, env(safe-area-inset-bottom))`,
}));

export const CalendarDrawerHeader = styled(Box)(({ theme }) => ({
  flexShrink: 0,
  padding: theme.spacing(1.5, 2),
  borderBottom: "1px solid " + theme.palette.divider,
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(1),
  overflowWrap: "anywhere",
}));

const activityControlSize = 44;

export const CalendarActivityCard = styled("li")(({ theme }) => ({
  minWidth: 0,
  border: "1px solid " + theme.palette.divider,
  borderRadius: theme.editorial ? 0 : theme.spacing(1.25),
  padding: theme.spacing(1),
  "&[data-done='true']": {
    backgroundColor: alpha(theme.palette.success.main, theme.palette.mode === "dark" ? 0.11 : 0.055),
  },
}));

export const CalendarActivitySummary = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: `${activityControlSize}px minmax(0, 1fr) auto`,
  gridTemplateAreas: '"activity activity edit" ". source source"',
  columnGap: theme.spacing(1),
  alignItems: "start",
}));

export const CalendarActivityToggle = styled(FormControlLabel)(({ theme }) => ({
  gridArea: "activity",
  display: "grid",
  gridTemplateColumns: `${activityControlSize}px minmax(0, 1fr)`,
  columnGap: theme.spacing(1),
  alignItems: "start",
  margin: 0,
  minWidth: 0,
  "& .MuiCheckbox-root": {
    width: activityControlSize,
    minHeight: activityControlSize,
    padding: 0,
  },
  "& .MuiFormControlLabel-label": {
    // Center the first line against the checkbox even when the title wraps.
    paddingBlock: `max(0px, calc((${activityControlSize}px - 1lh) / 2))`,
    fontWeight: theme.typography.fontWeightMedium,
    overflowWrap: "anywhere",
  },
}));

export const CalendarActivitySource = styled(Link)(({ theme }) => ({
  gridArea: "source",
  display: "inline-flex",
  alignItems: "flex-start",
  gap: theme.spacing(0.5),
  justifySelf: "start",
  maxWidth: "100%",
  minHeight: activityControlSize,
  paddingBlock: `max(0px, calc((${activityControlSize}px - 1lh) / 2))`,
  overflowWrap: "anywhere",
  "& > span": { minWidth: 0 },
  "& .MuiSvgIcon-root": {
    fontSize: "1em",
    flexShrink: 0,
    marginBlockStart: "max(0px, calc((1lh - 1em) / 2))",
  },
}));

export const CalendarActivityFields = styled(Stack)(({ theme }) => ({
  marginBlockStart: theme.spacing(1),
  paddingBlockStart: theme.spacing(1.5),
  borderBlockStart: "1px solid " + theme.palette.divider,
}));
