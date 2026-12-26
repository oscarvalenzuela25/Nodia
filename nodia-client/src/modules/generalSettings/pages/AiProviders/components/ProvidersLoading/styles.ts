import { Box, styled } from "@mui/material";

export const LoadingPanel = styled(Box)(({ theme }) => ({
  minWidth: 0,
  paddingBlock: theme.spacing(2),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
}));
