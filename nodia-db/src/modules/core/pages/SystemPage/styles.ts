import { alpha, styled } from "@mui/material/styles";

export const StatusFrame = styled("div")(({ theme }) => ({
  flex: 1,
  display: "grid",
  placeItems: "center",
  paddingBlock: theme.spacing(3),
}));

export const StatusCard = styled("section")(({ theme }) => ({
  display: "grid",
  justifyItems: "start",
  gap: theme.spacing(2),
  inlineSize: "min(100%, 32rem)",
  padding: theme.spacing(3),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(4) },
}));

export const StatusIcon = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  inlineSize: 48,
  blockSize: 48,
  borderRadius: theme.shape.borderRadius,
  color: theme.palette.text.primary,
  backgroundColor: alpha(theme.palette.primary.main, 0.12),
}));
