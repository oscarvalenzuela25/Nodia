import { styled } from "@mui/material/styles";

export const EditorialDropzone = styled("button")(({ theme }) => ({
  display: "block",
  width: "100%",
  minWidth: 0,
  padding: theme.spacing(3, 2),
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: 0,
  background: "transparent",
  color: theme.palette.text.primary,
  font: "inherit",
  textAlign: "center",
  overflowWrap: "anywhere",
  cursor: "pointer",
  "&:hover:not(:disabled), &[data-dragging=true]": {
    borderColor: theme.palette.primary.main,
    background: theme.palette.action.hover,
  },
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 3,
  },
  "&:disabled": { color: theme.palette.text.disabled, cursor: "default" },
}));

export const EditorialErrorDot = styled("span")(({ theme }) => ({
  width: 12,
  height: 12,
  borderRadius: "50%",
  background: theme.palette.error.main,
  flexShrink: 0,
}));
