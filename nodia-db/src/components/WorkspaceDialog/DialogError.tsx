import { Alert } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

const Message = styled(Alert)(({ theme }) => ({
  flexBasis: "100%",
  minInlineSize: 0,
  borderRadius: "0.15rem",
  border: `1px solid ${alpha(theme.palette.error.main, 0.35)}`,
  borderInlineStart: `3px solid ${theme.palette.error.main}`,
  backgroundColor: alpha(theme.palette.error.main, 0.08),
  color: theme.palette.text.primary,
  "& .MuiAlert-message": { minInlineSize: 0, overflowWrap: "anywhere" },
}));

export default function DialogError({ message }: { message?: string }) {
  return message ? <Message severity="error">{message}</Message> : null;
}
