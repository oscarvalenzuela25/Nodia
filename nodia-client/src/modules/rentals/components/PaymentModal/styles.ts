import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
export const FormContainer = styled("form")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  minWidth: 0,
}));
export const LedgerIntent = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  alignItems: "baseline",
  margin: theme.spacing(0, 0, 2),
  paddingBlock: theme.spacing(1.5),
  borderBlock: `1px solid ${theme.palette.divider}`,
  gap: theme.spacing(1, 2),
  overflowWrap: "anywhere",
  "& dt": { fontWeight: 600 },
  "& dd": { margin: 0, textAlign: "end", fontWeight: 700, fontVariantNumeric: "tabular-nums" },
}));
export const ModalActions = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  gap: theme.spacing(2),
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    "& button": { width: "100%", minHeight: 44 },
  },
}));
