import { alpha, styled } from "@mui/material/styles";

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
  border: `1px dashed ${alpha(theme.palette.primary.main, 0.55)}`,
  borderRadius: theme.spacing(1.5),
  backgroundColor: alpha(theme.palette.primary.main, 0.045),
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
    borderRadius: theme.spacing(1.25),
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.13),
  },
}));

export const ReviewCard = styled("div")(({ theme }) => ({
  minInlineSize: 0,
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.25),
  backgroundColor: theme.palette.background.paper,
  overflowWrap: "anywhere",
}));

export const FormatScroll = styled("div")(({ theme }) => {
  const color = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  return {
    maxBlockSize: "min(40dvh, 24rem)",
    overflow: "auto",
    padding: theme.spacing(1.5),
    border: "1px solid " + theme.palette.divider,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.background.default,
    scrollbarWidth: "thin",
    scrollbarColor: alpha(color, 0.2) + " transparent",
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { background: alpha(color, 0.2), borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { background: alpha(color, 0.35) },
    "&:focus-visible": { outline: "2px solid " + theme.palette.primary.main, outlineOffset: 2 },
  };
});
