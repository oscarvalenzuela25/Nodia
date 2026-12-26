import { styled } from "@mui/material/styles";
export const Content = styled("div")(({ theme }) => ({ display: "flex", flexDirection: "column", gap: theme.spacing(2), minWidth: 0, overflowWrap: "anywhere" }));
export const FlowMetadata = styled("div")(({ theme }) => ({
  display: "flex", flexDirection: "column", gap: theme.spacing(0.5), minWidth: 0,
  borderBottom: `1px solid ${theme.palette.divider}`, paddingBottom: theme.spacing(1.5),
  "& h3": { fontWeight: 700 },
}));
export const Actions = styled("div")(({ theme }) => ({ display: "flex", flexWrap: "wrap", gap: theme.spacing(1), width: "100%", justifyContent: "flex-end", "& > *": { minHeight: 44, [theme.breakpoints.down("sm")]: { width: "100%" } } }));
export const Form = styled("form")(({ theme }) => ({ display: "flex", flexDirection: "column", gap: theme.spacing(2), minWidth: 0 }));
