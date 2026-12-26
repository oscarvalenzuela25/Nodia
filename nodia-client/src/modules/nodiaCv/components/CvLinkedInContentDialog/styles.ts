import { alpha, styled } from "@mui/material/styles";
import { Box } from "@mui/material";
import BaseModal from "../../../../components/BaseModal";

export const LinkedInModal = styled(BaseModal)(({ theme }) => ({
  "& .MuiDialog-paper.MuiDialog-paper": {
    [theme.breakpoints.up("md")]: {
      maxWidth: "min(71.25rem, calc(100vw - 48px))",
      height: "min(45.625rem, calc(100dvh - 64px))",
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
    paddingBlock: "10px max(10px, env(safe-area-inset-bottom))",
  },
}));

export const EditorGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  flex: 1,
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 1.13fr) minmax(0, 1fr)",
  },
}));

export const EditorPane = styled("section")(({ theme }) => ({
  padding: theme.spacing(2),
  minWidth: 0,
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5, 3) },
}));

export const PreviewPane = styled(EditorPane)(({ theme }) => ({
  ...(!theme.editorial && {
    backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.065 : 0.035),
  }),
  [theme.breakpoints.up("md")]: {
    borderInlineStart: `1px solid ${theme.palette.divider}`,
  },
}));

export const EditorScroll = styled(Box)(({ theme }) => {
  const thumb = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  const thumbColor = alpha(thumb, 0.2);
  return {
    display: "flex",
    flexDirection: "column",
    flex: 1,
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
