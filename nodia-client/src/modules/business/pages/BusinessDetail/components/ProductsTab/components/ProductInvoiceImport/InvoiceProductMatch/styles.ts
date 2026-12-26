import { Box, styled } from "@mui/material";

export const Comparison = styled(Box)(({ theme }) => ({
  minWidth: 0,
  marginTop: theme.spacing(1),
  borderBottom: `1px solid ${theme.palette.divider}`,
  "& .field": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: theme.spacing(0.5, 2),
    paddingBlock: theme.spacing(1),
    borderTop: `1px solid ${theme.palette.divider}`,
    minWidth: 0,
  },
  "& .values": {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: theme.spacing(1),
    alignItems: "start",
    overflowWrap: "anywhere",
    fontVariantNumeric: "tabular-nums",
    "& > [aria-hidden]": { display: "none" },
  },
  "& .MuiFormControlLabel-root": { margin: 0, minHeight: 44, minWidth: 0, overflowWrap: "anywhere" },
  [theme.breakpoints.up("sm")]: {
    "& .field": { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 2fr)", alignItems: "start" },
    "& .values": {
      gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
      "& > [aria-hidden]": { display: "block" },
    },
  },
}));
