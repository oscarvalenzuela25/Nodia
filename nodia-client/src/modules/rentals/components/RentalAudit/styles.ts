import { styled } from "@mui/material/styles";

export const AuditChanges = styled("dl")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  margin: 0,
  overflowWrap: "anywhere",
  "& > div": { paddingBlockStart: theme.spacing(1), borderBlockStart: `1px solid ${theme.palette.divider}` },
  "& dt": { color: theme.palette.text.secondary },
  "& dd": { margin: 0, fontVariantNumeric: "tabular-nums" },
}));
