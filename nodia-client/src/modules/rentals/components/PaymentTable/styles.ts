import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
export const DetailFields = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  overflowWrap: "anywhere",
}));
