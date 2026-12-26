import { styled } from "@mui/material/styles";
import BaseModal from "../../../../components/BaseModal";

export const ProfileEditorModal = styled(BaseModal)(({ theme }) => theme.editorial ? {
  [theme.breakpoints.down("sm")]: {
    "& .MuiDialog-paper.MuiDialog-paper": {
      width: "100%",
      height: "100%",
      maxWidth: "none",
      maxHeight: "100%",
      margin: 0,
      borderRadius: 0,
    },
    "& .MuiDialogActions-root": {
      flexDirection: "column",
      gap: theme.spacing(1),
      paddingBlock: "12px max(12px, env(safe-area-inset-bottom))",
    },
  },
} : {});
