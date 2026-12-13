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
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1.25),
  padding: theme.spacing(2),
  border: "1px dashed " + theme.palette.divider,
  borderRadius: theme.shape.borderRadius,
  "&:focus-within, &[data-active='true']": { borderColor: theme.palette.primary.main },
  "& input[type='file']": { position: "absolute", inlineSize: 1, blockSize: 1, overflow: "hidden", clipPath: "inset(50%)" },
  "& label:has(:focus-visible)": { outline: "2px solid " + theme.palette.primary.main, outlineOffset: 2 },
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
