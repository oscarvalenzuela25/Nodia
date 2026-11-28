import { Box, styled } from "@mui/material";

export const Comparison = styled(Box)(({ theme }) => ({
  display: "grid", gap: theme.spacing(1), minWidth: 0, marginTop: theme.spacing(1),
  "& .field": { display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: theme.spacing(1), padding: theme.spacing(1, 1.5), border: `1px solid ${theme.palette.divider}`, borderRadius: theme.shape.borderRadius, minWidth: 0 },
  "& .values": { display: "grid", gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)", gap: theme.spacing(1), alignItems: "start", overflowWrap: "anywhere", minWidth: 0 },
  "& .MuiFormControlLabel-root": { margin: 0, minHeight: 44, minWidth: 0, overflowWrap: "anywhere" },
  [theme.breakpoints.up("sm")]: { "& .field": { gridTemplateColumns: "minmax(156px,1fr) minmax(0,2fr)", alignItems: "start" } },
}));
