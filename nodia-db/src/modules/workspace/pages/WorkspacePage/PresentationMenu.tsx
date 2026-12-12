import CheckOutlined from "@mui/icons-material/CheckOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import Button from "@mui/material/Button";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  getSurfaceVisibility,
  toggleSurfaceVisibility,
  type WorkspaceSurface,
} from "../../../../routes/workspacePresentation";

const labels: Record<WorkspaceSurface, string> = {
  header: "view_header",
  sidebar: "view_sidebar",
  toolbar: "view_toolbar",
};
const surfaces = ["header", "sidebar", "toolbar"] as const;

export default function PresentationMenu() {
  const { t } = useTranslation("workspace");
  const [search] = useSearchParams();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const id = useId();
  const theme = useTheme();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const menuItems = surfaces.filter((surface) => getSurfaceVisibility(search, surface) !== "forced");
  if (menuItems.length === 0) return null;

  const edge = theme.direction === "rtl" ? "left" : "right";
  const open = Boolean(anchor);

  return (
    <>
      <Button
        id={`${id}-trigger`}
        variant="outlined"
        startIcon={<TuneOutlined aria-hidden />}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ minHeight: 44, bgcolor: "background.paper" }}
      >
        {t("view_options")}
      </Button>
      <Menu
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: edge }}
        transformOrigin={{ vertical: "top", horizontal: edge }}
        transitionDuration={reduceMotion ? 0 : "auto"}
        slotProps={{ list: { id, "aria-labelledby": `${id}-trigger` } }}
      >
        {menuItems.map((surface) => {
          const visible = getSurfaceVisibility(search, surface) === "visible";
          return (
            <MenuItem
              role="menuitemcheckbox"
              aria-checked={visible}
              key={surface}
              onClick={() => {
                const next = toggleSurfaceVisibility(search, surface);
                void navigate(
                  { pathname, search: next.toString(), hash },
                  { replace: true, preventScrollReset: true },
                );
                setAnchor(null);
              }}
              sx={{ minHeight: 44 }}
            >
              <ListItemIcon>{visible && <CheckOutlined aria-hidden />}</ListItemIcon>
              {t(labels[surface])}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}
