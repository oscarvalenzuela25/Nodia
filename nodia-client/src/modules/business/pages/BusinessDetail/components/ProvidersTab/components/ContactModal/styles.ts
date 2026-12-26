import { Accordion, Box } from "@mui/material";
import { styled } from "@mui/material/styles";
export {
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
} from "../ProviderModal/styles";
export const ContactFormContainer = styled("form")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  [theme.breakpoints.down("sm")]: {
    "& .MuiButton-root": { minHeight: 44 },
    "& .MuiIconButton-root": { width: 44, height: 44 },
  },
}));
export const PhoneRow = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(145px, 1fr) minmax(0, 2fr) auto",
  gap: theme.spacing(1),
  alignItems: "start",
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
    "& > :first-child": { gridColumn: "1 / -1" },
  },
}));
export const ContactFormSection = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  paddingBlockStart: theme.spacing(1.5),
  minWidth: 0,
}));
export const ContactFormHeading = styled("h3")({
  margin: 0,
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "1.25rem",
  fontWeight: 600,
  lineHeight: 1.2,
});
export const ScheduleDisclosure = styled(Accordion)(({ theme }) => ({
  background: "transparent",
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  borderRadius: 0,
  "&:before": { display: "none" },
  "& .MuiAccordionSummary-root": { paddingInline: 0, minHeight: 44 },
  "& .MuiAccordionDetails-root": { padding: 0 },
}));
export const DayRow = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  gap: theme.spacing(2),
  padding: theme.spacing(2, 0),
  borderBottom: `1px solid ${theme.palette.divider}`,
  "& > :first-child, & > :last-child": { gridColumn: "1 / -1" },
  "& > .MuiFormControlLabel-root": {
    gridColumn: "1 / -1",
    minHeight: 44,
    margin: 0,
    justifySelf: "start",
  },
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 1fr) repeat(2, minmax(0, 1fr))",
    alignItems: "start",
    "& > :first-child": { gridColumn: 1, gridRow: 1 },
    "& > .MuiFormControlLabel-root": { gridColumn: 1, gridRow: 2 },
    "& > :nth-child(3):not(:last-child)": { gridColumn: 2, gridRow: "1 / span 2" },
    "& > :nth-child(4):not(:last-child)": { gridColumn: 3, gridRow: "1 / span 2" },
  },
}));
export const ContactActions = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  width: "100%",
  gap: theme.spacing(2),
  [theme.breakpoints.down("sm")]: { flexDirection: "column-reverse", "& > button": { width: "100%", minHeight: 44 } },
}));
