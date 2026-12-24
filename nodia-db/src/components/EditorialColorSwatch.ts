import { alpha, styled } from "@mui/material/styles";

const sampleEdge = {
  border: "1px solid rgb(0 0 0 / 50%)",
  borderRadius: "inherit",
  boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 75%)",
};

export default styled("input")(({ theme }) => ({
  boxSizing: "border-box",
  flex: "0 0 auto",
  inlineSize: "var(--color-swatch-size, 44px)",
  blockSize: "var(--color-swatch-size, 44px)",
  padding: theme.spacing(0.5),
  border: `1px solid ${alpha(theme.palette.text.primary, 0.43)}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  cursor: "pointer",
  "&:not(:disabled):hover": { borderColor: theme.palette.text.primary },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
  "&:disabled": { cursor: "default", opacity: theme.palette.action.disabledOpacity },
  "&::-webkit-color-swatch-wrapper": { padding: 0 },
  "&::-webkit-color-swatch": sampleEdge,
  "&::-moz-color-swatch": sampleEdge,
  "@media (forced-colors: active)": {
    borderColor: "ButtonText",
    "&:focus-visible": { outlineColor: "Highlight" },
    "&:disabled": { borderColor: "GrayText", opacity: 1 },
    "&::-webkit-color-swatch": { forcedColorAdjust: "none" },
    "&::-moz-color-swatch": { forcedColorAdjust: "none" },
  },
}));
