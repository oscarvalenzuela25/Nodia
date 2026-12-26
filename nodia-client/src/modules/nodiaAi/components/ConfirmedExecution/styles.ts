import { styled } from "@mui/material/styles";
export const Panel = styled("section")(({ theme }) => ({
  display: "flex", flexDirection: "column", gap: theme.spacing(1.5), minWidth: 0, overflowWrap: "anywhere",
  ...(theme.editorial && {
    borderTop: `1px solid ${theme.palette.divider}`, paddingTop: theme.spacing(1.5),
    "& > h5": { fontFamily: `var(--nodia-editorial-display, ${theme.typography.fontFamily})`, fontSize: "1.35rem", lineHeight: 1.15 },
  }),
}));
export const Steps = styled("ol")(({ theme }) => ({
  display: "grid", gap: theme.spacing(1), minWidth: 0, padding: 0, margin: theme.spacing(1, 0), listStyle: "none",
}));
export const ExecutionStep = styled("li")(({ theme }) => ({
  display: "grid", gap: theme.spacing(0.5), minWidth: 0,
  borderTop: `1px solid ${theme.palette.divider}`, paddingTop: theme.spacing(1),
  "& a": { marginTop: theme.spacing(0.5), width: "fit-content" },
}));
export const Actions = styled("div")(({ theme }) => ({ display: "flex", flexWrap: "wrap", gap: theme.spacing(1), "& > *": { minHeight: 44, [theme.breakpoints.down("sm")]: { width: "100%" } } }));
