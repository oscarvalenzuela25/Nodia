import { styled } from "@mui/material/styles";
export const ReviewList = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
}));
export const ReviewRow = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1),
  paddingBlockStart: theme.spacing(2),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& > button": { minHeight: 44, justifySelf: "start" },
  [theme.breakpoints.down("sm")]: { "& > button": { width: "100%" } },
}));
