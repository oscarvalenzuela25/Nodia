import CheckOutlined from "@mui/icons-material/CheckOutlined";
import DesktopWindowsOutlined from "@mui/icons-material/DesktopWindowsOutlined";
import PresentToAllOutlined from "@mui/icons-material/PresentToAllOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import ViewSidebarOutlined from "@mui/icons-material/ViewSidebarOutlined";
import WebAssetOutlined from "@mui/icons-material/WebAssetOutlined";
import Button from "@mui/material/Button";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  getSurfaceVisibility,
  isPresenting,
  setPresentation,
  toggleSurfaceVisibility,
  type WorkspaceSurface,
} from "../../../../routes/workspacePresentation";
import { CommandItem } from "../../../editor/components/EditorWorkbench/styles";
import { CommandTooltip } from "../../../editor/components/EditorWorkbench/WorkbenchMenu";

const surfaceCommands = {
  header: { label: "view_header", Icon: WebAssetOutlined },
  sidebar: { label: "view_sidebar", Icon: ViewSidebarOutlined },
  toolbar: { label: "view_toolbar", Icon: DesktopWindowsOutlined },
} satisfies Record<WorkspaceSurface, { label: string; Icon: typeof TuneOutlined }>;
const surfaces = ["header", "sidebar", "toolbar"] as const;

export default function PresentationMenu({ canPresent = false, floating = false }: { canPresent?: boolean; floating?: boolean }) {
  const { t } = useTranslation("workspace");
  const [search] = useSearchParams();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const id = useId();
  const theme = useTheme();
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const fullscreenForPresentation = useRef(false);
  const control = useRef<HTMLButtonElement>(null);
  const restoreControlFocus = useRef(false);
  const presenting = isPresenting(search);
  const menuItems = surfaces.filter((surface) => getSurfaceVisibility(search, surface) !== "forced");

  function updateQuery(params: URLSearchParams) {
    void navigate({ pathname, search: params.toString(), hash }, { replace: true, preventScrollReset: true });
  }

  useLayoutEffect(() => {
    if (!restoreControlFocus.current) return;
    restoreControlFocus.current = false;
    control.current?.focus({ preventScroll: true });
  }, [presenting]);

  function changePresentation(active: boolean) {
    restoreControlFocus.current = true;
    updateQuery(setPresentation(search, active));
  }

  const exitOnEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape" && !event.defaultPrevented && !anchor && !fullscreenForPresentation.current) {
      changePresentation(false);
    }
  });

  const exitOnFullscreenChange = useEffectEvent(() => {
    if (fullscreenForPresentation.current && !document.fullscreenElement) {
      fullscreenForPresentation.current = false;
      changePresentation(false);
    }
  });

  useEffect(() => {
    if (!presenting) return;
    document.addEventListener("fullscreenchange", exitOnFullscreenChange);
    window.addEventListener("keydown", exitOnEscape);
    return () => {
      document.removeEventListener("fullscreenchange", exitOnFullscreenChange);
      window.removeEventListener("keydown", exitOnEscape);
    };
  }, [presenting]);

  function startPresentation() {
    setAnchor(null);
    changePresentation(true);
    if (!document.fullscreenEnabled || document.fullscreenElement) return;
    fullscreenForPresentation.current = true;
    void document.documentElement.requestFullscreen().catch(() => { fullscreenForPresentation.current = false; });
  }

  if (presenting) return (
    <Button ref={control} variant="outlined" sx={{ minHeight: 44, bgcolor: "background.paper" }} onClick={() => {
      changePresentation(false);
      if (fullscreenForPresentation.current && document.fullscreenElement) {
        fullscreenForPresentation.current = false;
        void document.exitFullscreen().catch(() => undefined);
      }
    }}>{t("presentation_exit")}</Button>
  );
  if (!canPresent && !menuItems.length) return null;

  const edge = theme.direction === "rtl" ? "left" : "right";
  const open = Boolean(anchor);
  const label = t("view_options");

  return (
    <>
      <CommandTooltip description={t("view_help")} placement={floating ? "top" : "bottom"}>
        <Button
          id={`${id}-trigger`}
          ref={control}
          variant={floating ? "text" : "outlined"}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ minHeight: 44, gap: 0.75, px: 1, color: "text.primary", bgcolor: "background.paper" }}
        >
          <TuneOutlined fontSize="small" aria-hidden />
          <span data-editor-command-label={floating ? "" : undefined}>{label}</span>
        </Button>
      </CommandTooltip>
      <Menu
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: floating ? "top" : "bottom", horizontal: edge }}
        transformOrigin={{ vertical: floating ? "bottom" : "top", horizontal: edge }}
        transitionDuration={reduceMotion ? 0 : "auto"}
        slotProps={{ list: { id, "aria-labelledby": `${id}-trigger` } }}
      >
        {canPresent && (
          <CommandItem onClick={startPresentation}>
            <ListItemIcon aria-hidden><PresentToAllOutlined fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("presentation_enter")} />
          </CommandItem>
        )}
        {menuItems.map((surface) => {
          const visible = getSurfaceVisibility(search, surface) === "visible";
          const { label: labelKey, Icon } = surfaceCommands[surface];
          return (
            <CommandItem
              role="menuitemcheckbox"
              aria-checked={visible}
              key={surface}
              onClick={() => {
                updateQuery(toggleSurfaceVisibility(search, surface));
                setAnchor(null);
              }}
            >
              <ListItemIcon aria-hidden><Icon fontSize="small" /></ListItemIcon>
              <ListItemText primary={t(labelKey)} />
              {visible && <CheckOutlined aria-hidden fontSize="small" color="primary" sx={{ ml: 1 }} />}
            </CommandItem>
          );
        })}
      </Menu>
    </>
  );
}
