import IconButton from "@mui/material/IconButton";
import { styled } from "@mui/material/styles";
import { iconActionStyle } from "./styles";

const ActionIconButton = styled(IconButton)(({ theme }) => ({
  ...iconActionStyle(theme),
  minInlineSize: 44,
  minBlockSize: 44,
  flexShrink: 0,
}));

export default ActionIconButton;
