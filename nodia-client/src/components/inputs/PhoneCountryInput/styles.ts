import { styled } from "@mui/material/styles";
export const Wrapper = styled("div")({ minWidth: 0 });

export const CountryFlag = styled("img")({
  width: "1.125rem",
  height: "1.125rem",
  borderRadius: "50%",
  objectFit: "cover",
  flexShrink: 0,
});

export const CountryFlagFallback = styled("span")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  width: "1.125rem",
  height: "1.125rem",
  borderRadius: "50%",
  flexShrink: 0,
  backgroundColor: theme.palette.action.selected,
  fontSize: "0.625rem",
  lineHeight: 1,
}));
