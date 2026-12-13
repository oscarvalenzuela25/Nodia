import { alpha, styled, TableContainer } from "@mui/material";

export const OrderTableContainer = styled(TableContainer)(({ theme }) => {
  const thumb = alpha(theme.palette.text.primary, 0.2);
  const hover = alpha(theme.palette.text.primary, 0.35);
  return {
    minWidth: 0,
    maxWidth: "100%",
    border: "1px solid " + theme.palette.divider,
    borderRadius: theme.shape.borderRadius,
    scrollbarWidth: "thin",
    scrollbarColor: thumb + " transparent",
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { backgroundColor: thumb, borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: hover },
    "&:focus-visible": { outline: "2px solid " + theme.palette.primary.main, outlineOffset: 2 },
  };
});
