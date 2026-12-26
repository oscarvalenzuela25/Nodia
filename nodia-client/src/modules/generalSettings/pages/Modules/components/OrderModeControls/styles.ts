import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ModeButton = styled(Button)(({ theme }) => ({
  minHeight: 44,
  [theme.breakpoints.down("sm")]: { width: "100%" },
}));

export const ModeHelp = styled("div")(({ theme }) => ({
  borderBlock: "1px solid " + theme.palette.divider,
  color: theme.palette.text.secondary,
  fontSize: theme.typography.pxToRem(14),
  lineHeight: 1.5,
  marginBlockEnd: theme.spacing(2.5),
  paddingBlock: theme.spacing(1.5),
  "& p": { margin: 0 },
  "& p + p": { marginBlockStart: theme.spacing(0.5) },
}));
