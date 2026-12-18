import { alpha, styled } from "@mui/material/styles";
import { Box } from "@mui/material";
import BaseModal from "../../../../components/BaseModal";

export const LinkedInModal = styled(BaseModal)(({ theme }) => ({
  "& .MuiDialog-paper.MuiDialog-paper": {
    [theme.breakpoints.up("md")]: {
      maxWidth: "min(70rem, calc(100vw - 64px))",
      height: "min(52rem, calc(100dvh - 64px))",
    },
    [theme.breakpoints.down("md")]: {
      width: "100%",
      height: "100%",
      maxWidth: "none",
      maxHeight: "100%",
      borderRadius: 0,
      margin: 0,
    },
  },
  "& .MuiDialogContent-root.MuiDialogContent-root": {
    minHeight: 0,
    padding: 0,
    gap: 0,
    overflow: "hidden",
  },
  "& .MuiDialogActions-root": {
    paddingBottom: "max(16px, env(safe-area-inset-bottom))",
  },
}));

export const EditorGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  minHeight: 0,
  flex: 1,
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
  },
}));

export const EditorPane = styled("section")(({ theme }) => {
  const thumb = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  const thumbColor = alpha(thumb, 0.2);
  return {
    padding: theme.spacing(2, 2),
    [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5, 3) },
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto",
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
    scrollbarColor: thumbColor + " transparent",
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-thumb": { backgroundColor: thumbColor, borderRadius: 9999, border: 0 },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(thumb, 0.35) },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
  };
});
