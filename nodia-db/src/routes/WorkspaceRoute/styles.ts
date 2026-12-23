import { styled } from "@mui/material/styles";

export const LoadMessage = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1.5),
  minInlineSize: 0,
  minBlockSize: theme.spacing(10),
  "& .MuiCircularProgress-root": { flexShrink: 0 },
  "@media (prefers-reduced-motion: reduce)": {
    "& .MuiCircularProgress-root, & .MuiCircularProgress-circle": { animation: "none" },
  },
}));
