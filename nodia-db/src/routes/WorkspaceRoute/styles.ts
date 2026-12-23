import { styled } from "@mui/material/styles";

export const LoadMessage = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.5),
  minInlineSize: 0,
  minBlockSize: theme.spacing(10),
  "& > h1": {
    display: "grid",
    alignContent: "center",
    minBlockSize: "2lh",
  },
  "& .MuiCircularProgress-root": { flexShrink: 0 },
  "@media (prefers-reduced-motion: reduce)": {
    "& .MuiCircularProgress-root, & .MuiCircularProgress-circle": { animation: "none" },
  },
}));
