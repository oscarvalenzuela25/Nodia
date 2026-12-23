import { alpha, styled } from "@mui/material/styles";
import PanelTitle from "../../../../components/PanelTitle";

export const StatusFrame = styled("div")(({ theme }) => ({
  flex: 1,
  display: "grid",
  placeItems: "center",
  paddingBlock: theme.spacing(3),
}));

export const StatusCard = styled("section")(({ theme }) => ({
  display: "grid",
  justifyItems: "start",
  gap: theme.spacing(1.5),
  minInlineSize: 0,
  inlineSize: "min(100%, 32rem)",
  padding: theme.spacing(3),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(4) },
}));

export const StatusHeading = styled(PanelTitle)({
  fontSize: "clamp(1.85rem, 1.35rem + 1.7vw, 2.5rem)",
  textWrap: "balance",
});

export const StatusActions = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  minBlockSize: `calc(45px + ${theme.spacing(1.5)})`,
  inlineSize: "100%",
  paddingBlockStart: theme.spacing(1.5),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& .MuiButton-root": { minBlockSize: 44 },
  [theme.breakpoints.down("sm")]: {
    "& .MuiButton-root": { inlineSize: "100%" },
  },
}));

export const StatusIcon = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  inlineSize: 48,
  blockSize: 48,
  borderRadius: "0.15rem",
  color: theme.palette.primary.main,
  backgroundColor: alpha(theme.palette.primary.main, 0.12),
}));
