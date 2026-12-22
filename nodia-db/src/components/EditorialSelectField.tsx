import KeyboardArrowDownOutlined from "@mui/icons-material/KeyboardArrowDownOutlined";
import MenuItem from "@mui/material/MenuItem";
import type { PopoverActions } from "@mui/material/Popover";
import { alpha, type Theme } from "@mui/material/styles";
import type { OutlinedTextFieldProps } from "@mui/material/TextField";
import { Children, useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import EditorialTextField from "./EditorialTextField";

const menuPaper = (theme: Theme) => {
  const scrollColor = theme.palette.mode === "dark" ? "#fff" : "#000";
  const thumb = alpha(scrollColor, 0.2);
  return {
    maxWidth: "min(34rem, calc(100% - 32px))",
    maxBlockSize: "min(22rem, calc(100dvh - 32px))",
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: "0.15rem",
    backgroundColor: theme.palette.background.paper,
    backgroundImage: "none",
    overscrollBehavior: "contain",
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { borderRadius: 9999, backgroundColor: thumb },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(scrollColor, 0.35) },
    "& .MuiMenu-list": { paddingBlock: theme.spacing(0.5), paddingInline: theme.spacing(0.5) },
    "& .MuiMenuItem-root": {
      position: "relative",
      display: "grid",
      gridTemplateColumns: "minmax(0, 1fr)",
      alignItems: "center",
      minBlockSize: 36,
      padding: theme.spacing(1, 4, 1, 1),
      borderRadius: "0.15rem",
      whiteSpace: "normal",
      overflowWrap: "anywhere",
      lineHeight: 1.35,
      "&.Mui-selected": { fontWeight: 600 },
      '&[aria-selected="true"]::after': {
        content: '""',
        position: "absolute",
        insetInlineEnd: theme.spacing(1.5),
        insetBlockStart: "50%",
        width: 7,
        height: 13,
        border: "solid currentColor",
        borderWidth: "0 2px 2px 0",
        transform: "translateY(-60%) rotate(45deg)",
      },
      "&.Mui-focusVisible": {
        outline: `2px solid ${theme.palette.primary.main}`,
        outlineOffset: -2,
      },
      "@media (pointer: coarse)": { minBlockSize: 44 },
    },
  } as const;
};

type SelectFieldProps = Omit<OutlinedTextFieldProps, "variant" | "select">;

function trackAnchorScroll(trigger: HTMLElement, update: () => void) {
  const owner = trigger.ownerDocument;
  const view = owner.defaultView;
  if (!view) return;

  let frame = 0;
  const onScroll = (event: Event) => {
    if (frame || !(event.target instanceof Node) || !event.target.contains(trigger)) return;
    frame = view.requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  owner.addEventListener("scroll", onScroll, { capture: true, passive: true });
  return () => {
    owner.removeEventListener("scroll", onScroll, true);
    if (frame) view.cancelAnimationFrame(frame);
  };
}

export default function EditorialSelectField({ children, slotProps, ...props }: SelectFieldProps) {
  const { t } = useTranslation("workspace");
  const menu = useRef<PopoverActions>(null);
  const stopTracking = useRef<(() => void) | undefined>(undefined);
  const emptyId = useId();
  const empty = Children.count(children) === 0;

  useEffect(() => () => stopTracking.current?.(), []);

  return (
    <EditorialTextField {...props} select slotProps={{
      ...slotProps,
      select: (ownerState) => {
        const select = typeof slotProps?.select === "function" ? slotProps.select(ownerState) : slotProps?.select;
        return {
          ...(select?.multiple ? { renderValue: (selection: unknown) => Array.isArray(selection) && selection.join(" · ") } : {}),
          ...select,
          IconComponent: KeyboardArrowDownOutlined,
          onOpen: (event) => {
            stopTracking.current?.();
            stopTracking.current = event.currentTarget instanceof HTMLElement
              ? trackAnchorScroll(event.currentTarget, () => menu.current?.updatePosition())
              : undefined;
            select?.onOpen?.(event);
          },
          onClose: (event) => {
            stopTracking.current?.();
            stopTracking.current = undefined;
            select?.onClose?.(event);
          },
          MenuProps: {
            anchorOrigin: { vertical: "bottom", horizontal: "left" },
            transformOrigin: { vertical: "top", horizontal: "left" },
            ...select?.MenuProps,
            action: menu,
            slotProps: {
              list: {
                "aria-label": select?.SelectDisplayProps?.["aria-label"],
                "aria-describedby": empty ? emptyId : undefined,
              },
              paper: { sx: menuPaper },
              ...select?.MenuProps?.slotProps,
            },
          },
        };
      },
    }}>
      {empty ? (
        <MenuItem disabled id={emptyId} sx={{ "&.Mui-disabled": { opacity: 1, color: "text.secondary" } }}>
          {t("select_empty")}
        </MenuItem>
      ) : children}
    </EditorialTextField>
  );
}
