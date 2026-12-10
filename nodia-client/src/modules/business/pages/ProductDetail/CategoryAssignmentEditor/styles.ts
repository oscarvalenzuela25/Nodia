import { styled } from "@mui/material/styles";

export const Comparison = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  minWidth: 0,
  overflowWrap: "anywhere",
}));
