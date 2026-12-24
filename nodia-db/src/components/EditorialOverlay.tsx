import Menu, { type MenuProps } from "@mui/material/Menu";
import Popover, { type PopoverActions, type PopoverProps } from "@mui/material/Popover";
import { styled } from "@mui/material/styles";
import { useEffect, useRef } from "react";
import { overlayOption, overlayPaper, overlayScrollbar } from "./editorialOverlayStyles";
import { observeOverlayAnchor } from "./observeOverlayAnchor";

const MenuLayer = styled(Menu)(({ theme }) => ({
  "& .MuiMenu-paper": {
    ...overlayPaper(theme),
    ...overlayScrollbar(theme),
    // Let Popover measure the same width before and after moving the paper.
    inlineSize: "max-content",
    maxInlineSize: "min(26rem, calc(100vw - 32px))",
    maxBlockSize: "min(32rem, calc(100dvh - 32px))",
  },
  "& .MuiMenu-list": { padding: theme.spacing(0.5) },
  "& .MuiMenuItem-root": {
    ...overlayOption(theme),
    "& .MuiListItemIcon-root": {
      minInlineSize: theme.spacing(3.75),
      color: theme.palette.text.secondary,
      alignSelf: "center",
    },
    "&.MuiMenuItem-divider": { borderBlockEnd: `1px solid ${theme.palette.divider}` },
    '&[aria-checked="true"]': { backgroundColor: theme.palette.action.selected, fontWeight: 600 },
    '&[data-destructive]:not(.Mui-disabled), &[data-destructive]:not(.Mui-disabled) .MuiListItemIcon-root': {
      color: theme.palette.mode === "dark" ? theme.palette.error.light : theme.palette.error.dark,
    },
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .MuiMenu-paper": { transitionDuration: "0s !important" },
  },
}));

const PopoverLayer = styled(Popover)(({ theme }) => ({
  "& .MuiPopover-paper": {
    ...overlayPaper(theme),
    ...overlayScrollbar(theme),
    maxBlockSize: "calc(100dvh - 32px)",
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .MuiPopover-paper": { transitionDuration: "0s !important" },
  },
}));

type AnchoredProps<Props> = Omit<Props, "anchorEl" | "action"> & { anchorEl?: HTMLElement | null };

function useOverlayPosition(anchor: HTMLElement | null | undefined) {
  const action = useRef<PopoverActions>(null);
  useEffect(() => {
    if (anchor) return observeOverlayAnchor(anchor, () => action.current?.updatePosition());
  }, [anchor]);
  return action;
}

export function EditorialMenu({ anchorEl, open, ...props }: AnchoredProps<MenuProps>) {
  const action = useOverlayPosition(open ? anchorEl : null);
  return <MenuLayer {...props} open={open} anchorEl={anchorEl} action={action} />;
}

export function EditorialPopover({ anchorEl, open, ...props }: AnchoredProps<PopoverProps>) {
  const action = useOverlayPosition(open ? anchorEl : null);
  return <PopoverLayer {...props} open={open} anchorEl={anchorEl} action={action} />;
}
