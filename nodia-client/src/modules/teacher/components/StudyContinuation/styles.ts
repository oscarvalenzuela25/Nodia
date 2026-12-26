import { Box, LinearProgress, Stack, styled } from "@mui/material";

export const ContinuationPanel = styled("section")(({ theme }) => ({
  minWidth: 0, display: "flex", flexDirection: "column", gap: theme.spacing(2),
  padding: theme.spacing(2, 0), borderBlock: `1px solid ${theme.palette.divider}`,
  overflowWrap: "anywhere",
}));
export const Context = styled(Stack)(({ theme }) => ({ minWidth: 0, gap: theme.spacing(.75) }));
export const LessonTitle = styled("p")(({ theme }) => ({
  ...theme.typography.subtitle1, margin: 0, fontWeight: 600,
}));
export const PreparationProgress = styled(LinearProgress)(({ theme }) => ({
  width: "100%", maxWidth: "58rem", height: 6, borderRadius: theme.shape.borderRadius,
}));
export const Actions = styled(Box)(({ theme }) => ({
  minWidth: 0, display: "flex",
  "& > button": { minHeight: 44, whiteSpace: "normal", [theme.breakpoints.down("sm")]: { width: "100%" } },
}));
