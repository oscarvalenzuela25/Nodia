import { styled } from "@mui/material/styles";

export const LoadFrame = styled("section")(({ theme }) => ({
  flex: 1,
  display: "grid",
  alignContent: "center",
  justifyItems: "center",
  gap: theme.spacing(2),
  minBlockSize: "20rem",
  padding: theme.spacing(2),
  textAlign: "center",
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
}));
