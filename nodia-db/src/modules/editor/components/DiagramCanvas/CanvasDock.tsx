import Add from "@mui/icons-material/Add";
import AltRouteOutlined from "@mui/icons-material/AltRouteOutlined";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import FitScreenOutlined from "@mui/icons-material/FitScreenOutlined";
import OpenWithOutlined from "@mui/icons-material/OpenWithOutlined";
import PanToolOutlined from "@mui/icons-material/PanToolOutlined";
import Remove from "@mui/icons-material/Remove";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import { useId, useState } from "react";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { directions, type Point } from "./geometry";
import { CanvasActions, CanvasButtonGroup, CanvasToolsSlot } from "./styles";

const directionIcons = [ArrowBack, ArrowUpward, ArrowDownward, ArrowForward] as const;
const directionKeys = ["←", "↑", "↓", "→"] as const;

type CanvasDockProps = {
  ref?: Ref<HTMLDivElement>;
  editorTools?: ReactNode;
  showNavigation: boolean;
  compact: boolean;
  shortcutsEnabled: boolean;
  zoom: number;
  connector: "curved" | "orthogonal";
  onPan(direction: Point): void;
  onMoveSelection?(direction: Point): void;
  onZoom(step: number): void;
  onFit(): void;
  onReset(): void;
  onSearch?(): void;
  onToggleConnector?(): void;
};

export function CanvasDock({
  ref, editorTools, showNavigation, compact, shortcutsEnabled, zoom, connector,
  onPan, onMoveSelection, onZoom, onFit, onReset, onSearch, onToggleConnector,
}: CanvasDockProps) {
  const { t } = useTranslation("canvas");
  const menuId = useId();
  const [menu, setMenu] = useState<{ anchor: HTMLButtonElement; kind: "pan" | "move" }>();
  const panLabel = t("pan_group");
  const moveLabel = t("move_group");
  const connectorLabel = t(connector === "curved" ? "use_orthogonal_connectors" : "use_curved_connectors");
  const menuOpen = Boolean(showNavigation && menu && (menu.kind === "pan" ? compact : onMoveSelection && !compact));

  function chooseDirection(kind: "pan" | "move", direction: Point) {
    setMenu(undefined);
    if (kind === "pan") onPan(direction);
    else onMoveSelection?.(direction);
  }

  return (
    <CanvasActions ref={ref} data-canvas-dock="" data-with-navigation={showNavigation} data-with-tools={Boolean(editorTools)}>
      {showNavigation && (
        <CanvasButtonGroup data-dock-area="pan" role="group" dir="ltr" aria-label={panLabel}>
          {compact ? (
            <Tooltip describeChild title={shortcutsEnabled ? t("pan_keys") : panLabel}>
              <IconButton aria-label={panLabel} aria-haspopup="menu" aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                onClick={(event) => setMenu({ anchor: event.currentTarget, kind: "pan" })}>
                <PanToolOutlined fontSize="small" aria-hidden />
              </IconButton>
            </Tooltip>
          ) : directions.map((direction, index) => {
            const Icon = directionIcons[index];
            const label = t(`pan_${direction.label}`);
            return (
              <Tooltip key={direction.shortcut} describeChild
                title={shortcutsEnabled ? t("pan_shortcut", { action: label, key: directionKeys[index] }) : label}>
                <IconButton aria-label={label} aria-keyshortcuts={shortcutsEnabled ? direction.shortcut : undefined}
                  onClick={() => onPan(direction)}>
                  <Icon fontSize="small" aria-hidden />
                </IconButton>
              </Tooltip>
            );
          })}
          {!compact && onMoveSelection && (
            <Tooltip title={moveLabel}>
              <IconButton aria-label={moveLabel} aria-haspopup="menu" aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                onClick={(event) => setMenu({ anchor: event.currentTarget, kind: "move" })}>
                <OpenWithOutlined fontSize="small" aria-hidden />
              </IconButton>
            </Tooltip>
          )}
        </CanvasButtonGroup>
      )}

      {editorTools && <CanvasToolsSlot>{editorTools}</CanvasToolsSlot>}

      {showNavigation && (
        <CanvasButtonGroup data-dock-area="viewport" role="group" aria-label={t("viewport_group")}>
          <Tooltip title={t("zoom_out")}>
            <IconButton aria-label={t("zoom_out")} onClick={() => onZoom(-1)}><Remove fontSize="small" aria-hidden /></IconButton>
          </Tooltip>
          <Tooltip title={t("zoom_in")}>
            <IconButton aria-label={t("zoom_in")} onClick={() => onZoom(1)}><Add fontSize="small" aria-hidden /></IconButton>
          </Tooltip>
          {!editorTools && (
            <Tooltip title={t("fit_view")}>
              <IconButton aria-label={t("fit_view")} onClick={onFit}><FitScreenOutlined fontSize="small" aria-hidden /></IconButton>
            </Tooltip>
          )}
          <Tooltip title={t("reset_view")}>
            <Button data-zoom-readout="" aria-label={t("reset_view")} onClick={onReset}>
              {t("zoom_percentage", { percent: Math.round(zoom * 100) })}
            </Button>
          </Tooltip>
          {onSearch && (
            <Tooltip title={t("search_diagram")}>
              <IconButton aria-label={t("search_diagram")} onClick={onSearch}><SearchOutlined fontSize="small" aria-hidden /></IconButton>
            </Tooltip>
          )}
          {onToggleConnector && (
            <Tooltip title={connectorLabel}>
              <IconButton aria-label={connectorLabel} onClick={onToggleConnector}><AltRouteOutlined fontSize="small" aria-hidden /></IconButton>
            </Tooltip>
          )}
        </CanvasButtonGroup>
      )}

      <Menu open={menuOpen} anchorEl={menu?.anchor} onClose={() => setMenu(undefined)}
        slotProps={{ list: { id: menuId, "aria-label": menu?.kind === "move" ? moveLabel : panLabel } }}>
        {menu?.kind === "pan" && directions.map((direction) => (
          <MenuItem key={direction.shortcut} onClick={() => chooseDirection("pan", direction)}>{t(`pan_${direction.label}`)}</MenuItem>
        ))}
        {onMoveSelection && directions.map((direction) => (
          <MenuItem key={direction.label} onClick={() => chooseDirection("move", direction)}>{t(`move_${direction.label}`)}</MenuItem>
        ))}
      </Menu>
    </CanvasActions>
  );
}
