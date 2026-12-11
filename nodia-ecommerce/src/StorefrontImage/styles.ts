import { alpha, styled } from "@mui/material/styles";

export const Frame = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  overflow: "hidden",
  minWidth: 0,
  color: theme.palette.text.primary,
  backgroundColor: alpha(theme.palette.text.primary, 0.045),
  "& > span": {
    textAlign: "center",
    fontSize: "0.875rem",
    padding: theme.spacing(1),
  },
}));

export const Photo = styled("img")({
  display: "block",
  width: "100%",
  height: "100%",
  minHeight: 0,
  objectFit: "contain",
});
