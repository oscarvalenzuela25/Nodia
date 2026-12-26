import { Box, IconButton, Typography } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";
import { Link } from "react-router";
import { clientEditorialTypography } from "../../../theme/editorialTypography";

export const MOBILE_NAV_RESERVED_HEIGHT = "calc(156px + env(safe-area-inset-bottom, 0px))";
export const NavRoot = styled(Box)(({ theme }) => ({
  position: "fixed", left: 0, right: 0, bottom: 0, zIndex: theme.zIndex.appBar, paddingTop: 60,
  pointerEvents: "none", "& a, & button": { pointerEvents: "auto" },
  [theme.breakpoints.up("sm")]: { display: "none" },
}));
export const Dock = styled("nav")(({ theme }) => ({
  pointerEvents: "auto", display: "grid", gridTemplateColumns: "1fr 1fr 80px 1fr 1fr", alignItems: "start",
  paddingBlock: `12px calc(14px + env(safe-area-inset-bottom, 0px))`,
  paddingLeft: "max(4px, env(safe-area-inset-left, 0px))",
  paddingRight: "max(4px, env(safe-area-inset-right, 0px))",
  background: theme.palette.background.paper, borderTop: `1px solid ${theme.palette.divider}`,
  borderRadius: `${theme.spacing(3)} ${theme.spacing(3)} 0 0`, boxShadow: `0 -5px 22px ${alpha(theme.palette.common.black, theme.palette.mode === "dark" ? .35 : .08)}`,
  ...(theme.editorial && {
    ...clientEditorialTypography,
    borderRadius: editorialBorderRadius,
    boxShadow: "none",
  }),
  "@media (max-width: 359.95px)": { gridTemplateColumns: "1fr 1fr 68px 1fr 1fr" },
}));
export const Slot = styled(Box)({ display: "grid", justifyItems: "center", gap: 5, minWidth: 0 });
export const SlotLabel = styled(Typography)(({ theme }) => ({
  ...theme.typography.caption, fontSize: 11, maxWidth: "100%", paddingInline: 2,
  overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", color: theme.palette.text.secondary,
}));
export const DockStatus = styled(Typography)(({ theme }) => ({
  position: "absolute",
  top: 18,
  left: 16,
  maxWidth: "calc(100% - 80px)",
  backgroundColor: theme.palette.background.default,
  borderRadius: theme.shape.borderRadius,
  paddingInline: theme.spacing(0.5),
  ...(theme.editorial && {
    ...clientEditorialTypography,
    top: "auto",
    bottom: "calc(100% - 32px)",
    borderRadius: editorialBorderRadius,
  }),
}));
const roundStyles = ({ theme }: { theme: Theme }) => ({
  width: 44, height: 44, borderRadius: "50%", border: `1px solid ${theme.palette.divider}`, color: theme.palette.text.secondary,
  background: theme.palette.background.default, "& svg": { fontSize: 22 },
  "&[data-configured=true]": { color: theme.palette.primary.main, background: alpha(theme.palette.primary.main, .12), borderColor: "transparent" },
  "&[data-empty=true]": { borderStyle: "dashed", background: theme.palette.background.paper },
  "&[aria-current=page]": { boxShadow: `inset 0 0 0 1px ${theme.palette.primary.main}` },
  ...(theme.editorial && {
    "&[aria-current=page], &[data-current=true]": {
      boxShadow: `inset 0 0 0 2px ${theme.palette.primary.main}`,
      "@media (forced-colors: active)": { borderColor: "Highlight" },
    },
  }),
});
export const RoundButton = styled(IconButton)(roundStyles);
export const RoundLink = styled(Link)(roundStyles, ({ theme }) => ({
  display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", boxSizing: "border-box",
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 3 },
}));
export const HomeLink = styled(RoundLink)(({ theme }) => ({
  width: 72, height: 72, marginTop: -34, color: theme.palette.primary.contrastText,
  backgroundColor: theme.palette.primary.main,
  borderColor: alpha(theme.palette.primary.main, .8),
  boxShadow: `0 0 0 6px ${theme.palette.background.default}, 0 9px 18px ${alpha(theme.palette.primary.main, .32)}, inset 0 2px 0 ${alpha(theme.palette.common.white, .2)}`,
  "& svg": { fontSize: 30 },
  "&:hover": { borderColor: theme.palette.primary.contrastText },
  "&[aria-current=page]": { boxShadow: `0 0 0 6px ${theme.palette.background.default}, 0 9px 18px ${alpha(theme.palette.primary.main, .32)}, inset 0 2px 0 ${alpha(theme.palette.common.white, .2)}` },
  ...(theme.editorial && {
    boxShadow: `0 0 0 4px ${theme.palette.background.default}`,
    "&[aria-current=page]": { boxShadow: `0 0 0 4px ${theme.palette.background.default}` },
  }),
  "@media (max-width: 359.95px)": { width: 64, height: 64, marginTop: -26 },
}));
export const LockButton = styled(RoundButton)(({ theme }) => ({
  position: "absolute", top: 8, right: "max(16px, env(safe-area-inset-right, 0px))", background: theme.palette.background.paper, color: theme.palette.primary.main,
  boxShadow: theme.shadows[2], "& svg": { fontSize: 20 },
  ...(theme.editorial && { boxShadow: "none" }),
  "&[aria-pressed=true]": { background: theme.palette.background.paper },
}));
export const EditBadge = styled("span")(({ theme }) => ({
  position: "absolute", right: -1, bottom: -1, width: 16, height: 16, display: "grid", placeItems: "center",
  borderRadius: "50%", background: theme.palette.primary.main, color: theme.palette.primary.contrastText,
  border: `1px solid ${theme.palette.background.paper}`, "& svg": { fontSize: 10 },
}));
