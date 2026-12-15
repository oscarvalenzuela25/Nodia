import { alpha, styled } from "@mui/material/styles";

export const dotPattern = "radial-gradient(circle at center, var(--diagram-grid-color) 1px, transparent 1.4px)";

export const WorkspaceGrid = styled("div")(({ theme }) => ({
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  "--diagram-grid-color": alpha(theme.palette.text.primary, theme.palette.mode === "dark" ? 0.18 : 0.22),
  "&[data-welcome=true]": {
    backgroundImage: dotPattern,
    backgroundSize: "24px 24px",
  },
  "@media (forced-colors: active)": { display: "none" },
}));

export const WorkspaceGridDots = styled("div")({
  position: "absolute",
  inset: 0,
  backgroundImage: dotPattern,
});
