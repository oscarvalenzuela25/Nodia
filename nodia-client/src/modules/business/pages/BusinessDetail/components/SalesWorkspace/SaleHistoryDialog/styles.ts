import { Box, styled } from "@mui/material";

export const DetailGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3),
  alignItems: "start",
  minWidth: 0,
  [theme.breakpoints.up("sm")]: { gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)" },
}));

export const Facts = styled("dl")(({ theme }) => ({
  margin: 0,
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
  "& > div": {
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    paddingBlock: theme.spacing(1.25),
  },
  "& dt": { color: theme.palette.text.secondary, fontSize: theme.typography.body2.fontSize },
  "& dd": { margin: 0, fontWeight: 600 },
}));

export const DetailActions = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "end",
  gap: theme.spacing(1),
  width: "100%",
  "& > button": { minHeight: 44, minWidth: 0 },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
  },
}));
