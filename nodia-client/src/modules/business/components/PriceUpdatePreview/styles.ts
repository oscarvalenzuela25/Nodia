import { Box, Stack, styled } from "@mui/material";

export const PreviewPanel = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : theme.spacing(2),
  overflowWrap: "anywhere",
}));

export const PreviewRow = styled(Box)(({ theme }) => ({
  ...(theme.editorial && {
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    paddingBlockStart: theme.spacing(1),
    fontVariantNumeric: "tabular-nums",
  }),
}));

export const PreviewComparison = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(2),
  margin: theme.spacing(0.5, 0),
  "& dt": { color: theme.palette.text.secondary, fontSize: "0.75rem" },
  "& dd": { margin: 0, fontWeight: 600 },
  "& > :last-child dd": { color: theme.palette.primary.main, fontWeight: 700 },
}));
