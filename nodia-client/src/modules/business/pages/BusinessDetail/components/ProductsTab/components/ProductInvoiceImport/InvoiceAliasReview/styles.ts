import { styled } from "@mui/material/styles";

export const Content = styled("form")(({ theme }) => ({
  display: "flex", flexDirection: "column", gap: theme.spacing(1.5), minWidth: 0,
}));
