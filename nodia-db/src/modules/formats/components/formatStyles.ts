import { alpha, styled } from "@mui/material/styles";
import { overlayScrollbar } from "../../../components/editorialOverlayStyles";

export const FormatArea = styled("div")({ minWidth: 0, containerType: "inline-size" });

export const FormatRow = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  "@container (min-width: 32rem)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
}));

export const FileDrop = styled("div")(({ theme }) => ({
  display: "grid",
  justifyItems: "center",
  gap: theme.spacing(1),
  padding: theme.spacing(2.5, 1.5),
  border: `1px dashed ${alpha(theme.palette.text.primary, 0.45)}`,
  borderRadius: "0.15rem",
  backgroundColor: alpha(theme.palette.text.primary, 0.025),
  textAlign: "center",
  overflowWrap: "anywhere",
  "&:focus-within, &[data-active='true']": {
    borderColor: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.1),
  },
  "& .drop-icon": {
    display: "grid",
    placeItems: "center",
    inlineSize: 44,
    blockSize: 44,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: "0.15rem",
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.13),
  },
}));

export const ReviewCard = styled("div")(({ theme }) => ({
  minInlineSize: 0,
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  backgroundColor: alpha(theme.palette.text.primary, 0.025),
  overflowWrap: "anywhere",
}));

export const FormatScroll = styled("div")(({ theme }) => ({
  maxBlockSize: "min(40dvh, 24rem)",
  minInlineSize: 0,
  overflow: "auto",
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.default,
  ...overlayScrollbar(theme),
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
}));
