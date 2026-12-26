import { IconButton } from "@mui/material";
import { styled } from "@mui/material/styles";

export const HandleButton = styled(IconButton)(({ theme }) => ({
  width: 44,
  height: 44,
  flexShrink: 0,
  touchAction: "none",
  userSelect: "none",
  WebkitUserSelect: "none",
  cursor: "grab",
  color: theme.palette.text.secondary,
  ...(theme.editorial && {
    border: "1px solid " + theme.palette.divider,
    "&:is(:hover, :focus-visible)": { backgroundColor: theme.palette.action.hover },
    "&:focus-visible": { outline: "2px solid " + theme.palette.text.primary, outlineOffset: -2 },
  }),
  "&:active, &[data-dragging='true']": {
    cursor: "grabbing",
    color: theme.palette.primary.main,
  },
  "&.Mui-disabled": { cursor: "default" },
}));
