import { alpha, styled } from "@mui/material/styles";
import { Box, Card, Typography } from "@mui/material";
import { Link } from "react-router";

export const PageTitle = styled(Typography)(({ theme }) => ({
  ...theme.typography.h4,
  fontSize: "1.5rem",
  [theme.breakpoints.up("sm")]: {
    fontSize: "1.875rem",
  },
  [theme.breakpoints.up("md")]: {
    fontSize: "2.125rem",
  },
  color: theme.palette.text.primary,
  fontWeight: 700,
  overflowWrap: "anywhere",
}));

export const CardsGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3),
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  },
}));

export const BusinessCard = styled(Card)(({ theme }) => ({
  position: "relative",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  padding: theme.spacing(2.5),
  minWidth: 0,
  [theme.breakpoints.down("sm")]: { padding: theme.spacing(1.5), "& button": { minHeight: 44 }, "& .MuiIconButton-root": { minWidth: 44 } },
  borderRadius: 12,
  border: `1px solid ${theme.palette.divider}`,
  backgroundColor: theme.palette.background.paper,
  backgroundImage: `linear-gradient(${alpha(theme.palette.primary.main, 0.04)}, transparent 90px)`,
  boxShadow: "none",
  transition: theme.transitions.create(["border-color", "box-shadow"], {
    duration: theme.transitions.duration.shorter,
  }),
  "&:hover, &:focus-within": {
    boxShadow: `0 6px 16px ${alpha(theme.palette.common.black, 0.10)}`,
    borderColor: alpha(theme.palette.primary.main, 0.6),
  },
  "@media (hover: hover) and (prefers-reduced-motion: no-preference)": {
    transition: theme.transitions.create(["border-color", "box-shadow", "transform"], {
      duration: theme.transitions.duration.shorter,
    }),
    "&:hover": { transform: "translateY(-2px)" },
  },
}));

export const CardHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: theme.spacing(1),
  marginBottom: theme.spacing(1.5),
}));

export const BusinessName = styled(Link)(({ theme }) => ({
  ...theme.typography.h6,
  fontWeight: 600,
  color: theme.palette.text.primary,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  textDecoration: "none",
  "&:hover, &:focus-visible": { textDecoration: "underline" },
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 2 },
  [theme.breakpoints.down("sm")]: {
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
}));

export const DescriptionLine = styled(Typography)(({ theme }) => ({
  ...theme.typography.body2,
  color: theme.palette.text.secondary,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  marginBottom: theme.spacing(2),
  cursor: "default",
  [theme.breakpoints.down("sm")]: {
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
}));

export const CardFooter = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  paddingTop: theme.spacing(1.5),
  borderTop: `1px solid ${theme.palette.divider}`,
  marginTop: "auto",
  [theme.breakpoints.down("sm")]: { flexDirection: "column", alignItems: "stretch", gap: theme.spacing(1.5), "& button": { width: "100%", minHeight: 44 } },
}));
