import { IconButton } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ThumbnailButton = styled(IconButton)(({ theme }) => ({
  width: 50,
  height: 50,
  padding: 0,
  flexShrink: 0,
  overflow: "hidden",
  borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
  color: theme.palette.primary.main,
  ...(theme.editorial && {
    border: `1px solid ${theme.palette.divider}`,
    "&.Mui-focusVisible": { outline: "2px solid currentColor", outlineOffset: 2 },
  }),
}));

export const Image = styled("img")({
  display: "block",
  width: 50,
  height: 50,
  objectFit: "contain",
});
