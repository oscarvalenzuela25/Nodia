import { alpha, styled } from "@mui/material/styles";
import { productBrandStyle } from "@nodia/ui-preferences/product-brand";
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
  [theme.breakpoints.up("md")]: { paddingInline: theme.spacing(4), flexWrap: "nowrap" },
}));

export const HeaderIdentity = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(0.5),
  flex: "1 1 auto",
  minInlineSize: 0,
  [theme.breakpoints.up("md")]: { flexBasis: 0, gap: theme.spacing(1.5) },
}));

export const Brand = styled(Link)(productBrandStyle, ({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  flexShrink: 0,
  minBlockSize: 44,
  [theme.breakpoints.down("sm")]: { fontSize: "clamp(17px, 6vw, 25px)" },
  textDecoration: "none",
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 3 },
}));

export const HeaderDocumentSlot = styled("div")(({ theme }) => ({
  flex: "1 1 auto",
  minInlineSize: 0,
  borderInlineStart: `1px solid ${theme.palette.divider}`,
  paddingInlineStart: theme.spacing(0.25),
  "&:empty": { display: "none" },
  [theme.breakpoints.up("md")]: { paddingInlineStart: theme.spacing(0.75) },
}));

export const HeaderActionSlot = styled("div")({
  "&:empty": { display: "none" },
});

export const Content = styled("main")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minInlineSize: 0,
  padding: theme.spacing(2),
  paddingBlockEnd: `max(${theme.spacing(2)}, env(safe-area-inset-bottom, 0px))`,
  "&:has([data-workspace-grid])": {
    backgroundColor: theme.palette.background.default,
    backgroundImage: `radial-gradient(circle at center, ${alpha(theme.palette.text.primary, 0.21)} 0.9px, transparent 1.4px), radial-gradient(ellipse at 52% 46%, ${alpha(theme.palette.primary.main, 0.12)}, transparent 72%)`,
    backgroundSize: `${theme.spacing(3)} ${theme.spacing(3)}, 100% 100%`,
  },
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
