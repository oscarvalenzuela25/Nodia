import { styled } from "@mui/material/styles";
import { Link } from "react-router";

export const Frame = styled("div")(({ theme }) => ({
  backgroundColor: theme.palette.background.default,
  display: "flex",
  flexDirection: "column",
  minBlockSize: "100vh",
  "@supports (min-height: 100dvh)": { minBlockSize: "100dvh" },
}));

export const Header = styled("header")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  minBlockSize: theme.spacing(7),
  padding: theme.spacing(0.5, 2),
  paddingBlockStart: `max(${theme.spacing(0.5)}, env(safe-area-inset-top, 0px))`,
  backgroundColor: theme.palette.background.paper,
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.up("sm")]: {
    minBlockSize: theme.spacing(8),
    paddingInline: theme.spacing(3),
  },
  [theme.breakpoints.up("md")]: { paddingInline: theme.spacing(4) },
}));

export const Brand = styled(Link)(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  minBlockSize: 44,
  gap: theme.spacing(1),
  color: theme.palette.text.primary,
  textDecoration: "none",
  fontSize: theme.typography.pxToRem(18),
  fontWeight: 700,
  "& svg": { color: theme.palette.primary.main },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 3 },
}));

export const Content = styled("main")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minInlineSize: 0,
  padding: theme.spacing(2),
  paddingBlockEnd: `max(${theme.spacing(2)}, env(safe-area-inset-bottom, 0px))`,
  [theme.breakpoints.up("sm")]: { paddingInline: theme.spacing(3) },
  [theme.breakpoints.up("md")]: { paddingInline: theme.spacing(4) },
}));

export const SkipLink = styled("a")(({ theme }) => ({
  position: "absolute",
  zIndex: theme.zIndex.tooltip,
  insetBlockStart: theme.spacing(1),
  insetInlineStart: theme.spacing(1),
  padding: theme.spacing(1, 2),
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.primary,
  "&:not(:focus)": { clipPath: "inset(50%)" },
}));
