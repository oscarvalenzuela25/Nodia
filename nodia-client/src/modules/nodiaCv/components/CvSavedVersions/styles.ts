import { TableContainer } from "@mui/material";
import { alpha, styled, type Theme } from "@mui/material/styles";
import BaseModal from "../../../../components/BaseModal";

export const versionActionPanel = {
  pt: 2,
  gap: 1,
  flexWrap: "wrap",
  borderTop: 1,
  borderColor: "divider",
};

export const versionTouchTarget = { minWidth: 44, minHeight: 44 };
export const versionPanelButton = {
  minHeight: 44,
  width: { xs: "100%", sm: "auto" },
};

export const versionRecordCard = (theme: Theme) => theme.editorial ? ({
  p: theme.spacing(2, 0), border: 0, borderBottom: `1px solid ${theme.palette.divider}`,
  borderRadius: 0, background: "transparent", boxShadow: "none",
}) : ({ mb: 1.5 });

export const scrollSurface = (theme: Theme) => {
  const color = theme.palette.mode === "dark" ? "#fff" : "#000";
  const thumb = alpha(color, 0.2);
  return {
    scrollbarWidth: "thin" as const,
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { background: thumb, border: 0, borderRadius: 9999 },
    "&::-webkit-scrollbar-thumb:hover": { background: alpha(color, 0.35) },
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  };
};

export const VersionTableScroll = styled(TableContainer)(({ theme }) => ({
  ...scrollSurface(theme),
  borderBlock: `1px solid ${theme.palette.divider}`,
  ...(theme.editorial && {
    "& .MuiTableHead-root, & .MuiTableHead-root .MuiTableCell-head": {
      backgroundColor: theme.palette.background.default, color: theme.palette.text.primary,
      borderColor: theme.palette.divider, fontWeight: 600,
    },
  }),
  "& .MuiTableBody-root > :last-child > .MuiTableCell-root": { borderBottom: 0 },
}));

export const CvVersionDetailModal = styled(BaseModal)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: {
    "&& .MuiDialog-paper": { margin: 0, maxWidth: "none", height: "100%", maxHeight: "none", borderRadius: 0 },
    "&& .MuiDialogActions-root": { paddingBottom: `max(${theme.spacing(2)}, env(safe-area-inset-bottom))` },
  },
}));
