import { useContext, useId } from "react";
import type { ElementType, MouseEvent } from "react";
import MenuItem from "@mui/material/MenuItem";
import type { MenuItemProps } from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { MenuHelpContext } from "./menuHelpContext";
import { HelpMark, helpTooltipSx, menuItemSx, sidePopperModifiers, topPopperModifiers } from "./styles";

type Props<C extends ElementType> = MenuItemProps<C> & {
  component?: C;
  help: string;
};

function isHelpMark(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("[data-menu-help]"));
}

export default function MenuItemWithHelp<C extends ElementType = "li">({
  children,
  help,
  onClick,
  sx = [],
  "aria-describedby": describedBy,
  ...menuItem
}: Props<C>) {
  const descriptionId = useId();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("md"));
  const menuHelp = useContext(MenuHelpContext);
  if (!menuHelp) throw new Error("MenuItemWithHelp requires MenuWithHelp.");

  const { activeHelp, setActiveHelp } = menuHelp;
  const open = activeHelp?.id === descriptionId;
  const showHelp = (target: EventTarget | null) => setActiveHelp({
    id: descriptionId,
    menu: target instanceof Element ? target.closest<HTMLElement>('[role="menu"]') : null,
  });

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    if (isHelpMark(event.target)) {
      event.preventDefault();
      event.stopPropagation();
      if (open) setActiveHelp(null);
      else showHelp(event.currentTarget);
      return;
    }
    setActiveHelp(null);
    onClick?.(event);
  };

  return (
    <Tooltip
      open={open}
      onOpen={(event) => {
        if (event.type === "focus" || isHelpMark(event.target)) showHelp(event.target);
      }}
      onClose={() => setActiveHelp((current) => current?.id === descriptionId ? null : current)}
      title={help}
      describeChild
      disableTouchListener
      arrow={!narrow}
      enterDelay={350}
      leaveDelay={120}
      placement={narrow ? "top" : "left-start"}
      slotProps={{
        tooltip: { sx: helpTooltipSx },
        popper: narrow
          ? { anchorEl: activeHelp?.menu ?? null, modifiers: topPopperModifiers }
          : { modifiers: sidePopperModifiers },
      }}
    >
      <MenuItem
        {...menuItem}
        aria-describedby={describedBy ? `${describedBy} ${descriptionId}` : descriptionId}
        sx={[menuItemSx, ...(Array.isArray(sx) ? sx : [sx])]}
        onClick={handleClick}
      >
        {children}
        <HelpMark data-menu-help="" aria-hidden="true" active={open}>
          <InfoOutlined fontSize="small" />
        </HelpMark>
        <span id={descriptionId} hidden>
          {help}
        </span>
      </MenuItem>
    </Tooltip>
  );
}
