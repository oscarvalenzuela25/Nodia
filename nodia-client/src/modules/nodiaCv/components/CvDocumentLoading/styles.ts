import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
import { contentPanel } from "../../../../theme/contentPanel";

export const DocumentPlaceholder = styled(Box, {
  shouldForwardProp: prop => prop !== "framed",
})<{ framed: boolean }>(({ theme, framed }) => ({
  display: "grid",
  alignContent: "start",
  gap: theme.spacing(0.5),
  ...(framed && { ...contentPanel(theme), padding: theme.spacing(2) }),
}));
