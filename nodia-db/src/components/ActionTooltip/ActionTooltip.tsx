import Tooltip, { type TooltipProps } from "@mui/material/Tooltip";
import type { PopperProps } from "@mui/material/Popper";
import { cloneElement, useEffect, useRef, useState, type MouseEventHandler, type KeyboardEventHandler, type ReactElement } from "react";
import { tooltipSurface } from "./styles";

type ActionTooltipProps = Pick<TooltipProps, "title" | "placement" | "describeChild" | "disableInteractive"> & {
  popperModifiers?: PopperProps["modifiers"];
  children: ReactElement<{
    disabled?: boolean;
    onClick?: MouseEventHandler<HTMLElement>;
    onKeyDown?: KeyboardEventHandler<HTMLElement>;
  }>;
};

const viewportModifiers = [
  { name: "preventOverflow", options: { padding: 8 } },
  { name: "flip", options: { padding: 8 } },
] satisfies NonNullable<PopperProps["modifiers"]>;

export default function ActionTooltip({ children, title, placement = "top", describeChild, disableInteractive, popperModifiers }: ActionTooltipProps) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<Element | null>(null);
  const visible = open && !children.props.disabled && Boolean(title);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!visible || !dialog) return;

    function dismissHint(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.isComposing || !(event.target instanceof Node) || !dialog?.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }

    // A focused form field can receive Escape while a nearby icon is hovered.
    const { ownerDocument } = dialog;
    ownerDocument.addEventListener("keydown", dismissHint, true);
    return () => ownerDocument.removeEventListener("keydown", dismissHint, true);
  }, [visible]);

  return (
    <Tooltip title={title} describeChild={describeChild} disableInteractive={disableInteractive} placement={placement}
      open={visible} onOpen={(event) => {
        dialogRef.current = event.target instanceof Element ? event.target.closest('[role="dialog"]') : null;
        setOpen(true);
      }} onClose={() => setOpen(false)}
      disableHoverListener={children.props.disabled}
      enterDelay={200} enterNextDelay={200} leaveDelay={120} disableTouchListener
      slotProps={{
        popper: { modifiers: popperModifiers ? [...viewportModifiers, ...popperModifiers] : viewportModifiers },
        tooltip: { sx: tooltipSurface },
      }}>
      {cloneElement(children, {
        onClick: (event) => {
          setOpen(false);
          children.props.onClick?.(event);
        },
        onKeyDown: (event) => {
          if (visible && event.key === "Escape" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            return;
          }
          children.props.onKeyDown?.(event);
        },
      })}
    </Tooltip>
  );
}
