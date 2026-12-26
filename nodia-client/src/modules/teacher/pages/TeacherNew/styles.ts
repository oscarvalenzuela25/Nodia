import { Button, Stack, styled } from "@mui/material";
import { Panel } from "../Teacher/styles";
import { Fields } from "../../components/SessionForm/styles";

const wideSetup = "@container teacherSetup (min-width: 54rem)";

export const NewPlanForm = styled(Fields)(({ theme }) => ({
  gap: theme.spacing(2.5), minWidth: 0, container: "teacherSetup / inline-size",
}));
export const SetupHeader = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(.75), paddingBlockEnd: theme.spacing(2), borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& p": { maxWidth: "60ch" },
}));
export const CreateActions = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: theme.spacing(2),
  "& > button": { minHeight: 44, [theme.breakpoints.down("sm")]: { width: "100%" } },
}));

export const StepList = styled("ol")(({ theme }) => ({
  display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: theme.spacing(2),
  listStyle: "none", margin: 0, padding: 0, minWidth: 0,
  "& li": { minWidth: 0 },
  [theme.breakpoints.down("sm")]: { gap: theme.spacing(1) },
}));
export const StepButton = styled(Button)(({ theme }) => ({
  width: "100%", minWidth: 0, minHeight: 52, height: "100%", justifyContent: "flex-start", gap: theme.spacing(1.25), textAlign: "start",
  color: theme.palette.text.secondary, border: 0, borderRadius: 0, borderBlockEnd: `2px solid ${theme.palette.divider}`,
  "&[aria-current=step]": {
    borderBlockEndColor: theme.palette.primary.main,
    color: theme.palette.text.primary,
    "& .step-number": {
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
      borderColor: theme.palette.primary.main,
    },
  },
  "&.Mui-focusVisible, &:focus-visible": {
    outline: `2px solid ${theme.palette.text.primary}`,
    outlineOffset: 2,
  },
  "& .step-number": { display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, width: 28, height: 28, borderRadius: "50%", border: "1px solid currentColor" },
  "& .step-label": { overflowWrap: "anywhere" },
  "&.Mui-disabled": { borderBlockEndColor: theme.palette.divider },
  [theme.breakpoints.down("sm")]: {
    justifyContent: "center", minHeight: 44, padding: theme.spacing(.75, .5),
    "& .step-label": { display: "none" },
  },
}));
export const SetupLayout = styled("div")(({ theme }) => ({
  display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: theme.spacing(3, 2), alignItems: "start", minWidth: 0,
  [wideSetup]: {
    gridTemplateColumns: "minmax(0, 1fr) minmax(240px, 320px)",
    "& > [data-setup-form]": { gridColumn: 1, gridRow: 1 },
    "& > [data-setup-summary]": { gridColumn: 2, gridRow: 1 },
  },
}));
export const StudyFields = styled(Panel)(({ theme }) => ({
  borderRadius: 0, boxShadow: "none", borderColor: theme.palette.divider,
}));
export const StudyNote = styled("aside")(({ theme }) => ({
  minWidth: 0, overflowWrap: "anywhere", padding: theme.spacing(2, 0), borderBlockStart: `1px solid ${theme.palette.divider}`,
}));
export const SummaryEntry = styled("div")({ minWidth: 0, overflowWrap: "anywhere", "& dd": { margin: 0, whiteSpace: "pre-wrap" } });
