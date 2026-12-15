import { styled } from "@mui/material/styles";

export const BrandImage = styled("img")(({ theme }) => ({
  boxSizing: "border-box",
  display: "block",
  flex: "0 0 auto",
  padding: 2,
  borderRadius: theme.spacing(0.5),
  backgroundColor: theme.palette.common.white,
  objectFit: "contain",
}));
