import { Card, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import BaseModal from "../../../../components/BaseModal";

export const SettingsTitle = styled(Typography)(({ theme }) => ({
  ...theme.typography.h5,
  fontWeight: 650,
}));

export const Panel = styled(Card)(({ theme }) => ({
  padding: theme.spacing(2),
  minWidth: 0,
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(3) },
}));

export const ReferenceModal = styled(BaseModal)(({ theme }) => ({
  "& .MuiDialog-paper": {
    height: "min(820px, calc(100dvh - 64px))",
    [theme.breakpoints.down("sm")]: {
      height: "100%",
      maxHeight: "100%",
      maxWidth: "100%",
      margin: 0,
      borderRadius: 0,
    },
  },
  "& .MuiDialogContent-root": {
    minHeight: 0,
    overflow: "hidden",
    padding: 0,
    gap: 0,
    "& > iframe": { flex: 1, minHeight: 0 },
  },
}));
