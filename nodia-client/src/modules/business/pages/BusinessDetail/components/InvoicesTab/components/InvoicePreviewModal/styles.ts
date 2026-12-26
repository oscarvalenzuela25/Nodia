import { Box, styled } from "@mui/material";
import BaseModal from "../../../../../../../../components/BaseModal";

export const PreviewModal = styled(BaseModal)({
  "& .MuiDialog-paper": { fontFamily: "var(--nodia-editorial-body)" },
});

export const PreviewIdentity = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.5),
  borderBottom: `1px solid ${theme.palette.divider}`,
  paddingBottom: theme.spacing(1.5),
  overflowWrap: "anywhere",
  minWidth: 0,
}));

export const PreviewContent = styled(Box)(({ theme }) => ({
  minWidth: 0,
  "&:focus": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: "2px",
  },
}));

export const PreviewSurface = styled(Box)(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  width: "100%",
  position: "relative",
  minHeight: "min(10rem, 32dvh)",
  minWidth: 0,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.default,
  "& iframe": {
    display: "block",
    border: 0,
    width: "100%",
    height: "clamp(12rem, 51dvh, 31rem)",
    [theme.breakpoints.up("sm")]: { height: "clamp(17rem, 60dvh, 37rem)" },
  },
  "& img": {
    maxWidth: "100%",
    maxHeight: "min(37rem, 54dvh)",
    objectFit: "contain",
  },
}));

export const PreviewActions = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  gap: theme.spacing(1),
  width: "100%",
  "& > .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
  },
}));
