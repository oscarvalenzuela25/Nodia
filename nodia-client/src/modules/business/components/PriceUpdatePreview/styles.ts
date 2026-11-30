import { Stack, styled } from "@mui/material";

export const PreviewPanel = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  overflowWrap: "anywhere",
}));
