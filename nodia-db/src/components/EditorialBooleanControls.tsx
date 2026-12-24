import Switch from "@mui/material/Switch";
import { alpha, styled } from "@mui/material/styles";
import type { ComponentPropsWithRef, ReactNode } from "react";

const ControlLabel = styled("label")(({ theme }) => ({
  ...theme.typography.body2,
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignItems: "center",
  alignSelf: "stretch",
  gap: theme.spacing(1),
  minBlockSize: 44,
  minInlineSize: 0,
  padding: theme.spacing(0.75, 1.25),
  border: `1px solid ${alpha(theme.palette.text.primary, 0.43)}`,
  borderRadius: "0.15rem",
  backgroundColor: theme.palette.background.paper,
  color: theme.palette.text.primary,
  fontWeight: 600,
  overflowWrap: "anywhere",
  cursor: "pointer",
  "&[data-control='switch']": { gridTemplateColumns: "minmax(0, 1fr) auto" },
  "&:has(input:checked)": {
    borderColor: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
  },
  "&:has(input:disabled)": {
    borderColor: theme.palette.divider,
    backgroundColor: theme.palette.action.disabledBackground,
    color: theme.palette.text.secondary,
    cursor: "default",
  },
  "@media (hover: hover)": {
    "&:hover:has(input:enabled)": { borderColor: theme.palette.primary.main },
  },
  "&:has(input:focus-visible)": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
    "& input": { outline: "none" },
  },
  "&&[data-display='list']": {
    border: 0,
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
    borderRadius: 0,
    backgroundColor: "transparent",
    fontWeight: 400,
    "&:last-child": { borderBlockEnd: 0 },
    "&:has(input:focus-visible)": { outlineOffset: -2 },
    "@media (hover: hover)": { "&:hover:has(input:enabled)": { backgroundColor: theme.palette.action.hover } },
  },
  "@media (forced-colors: active)": {
    "&:has(input:checked:enabled)": { borderColor: "Highlight" },
    "&:has(input:disabled)": { borderColor: "GrayText", color: "GrayText" },
    "&:has(input:focus-visible)": { outlineColor: "Highlight" },
  },
}));

const NativeCheckbox = styled("input")(({ theme }) => ({
  inlineSize: 16,
  blockSize: 16,
  margin: 0,
  accentColor: theme.palette.primary.main,
  cursor: "inherit",
}));

const Toggle = styled(Switch)(({ theme }) => ({
  width: 36,
  height: 20,
  padding: 0,
  "& .MuiSwitch-track": {
    boxSizing: "border-box",
    border: `1px solid ${alpha(theme.palette.text.primary, 0.6)}`,
    borderRadius: 9999,
    backgroundColor: theme.palette.action.hover,
    opacity: 1,
  },
  "& .MuiSwitch-thumb": { width: 14, height: 14, boxShadow: "none" },
  "& .MuiSwitch-switchBase": {
    padding: 3,
    color: theme.palette.text.secondary,
    "&.Mui-checked": {
      transform: "translateX(16px)",
      color: theme.palette.primary.contrastText,
      "& + .MuiSwitch-track": {
        borderColor: theme.palette.primary.main,
        backgroundColor: theme.palette.primary.main,
        opacity: 1,
      },
    },
    "&.Mui-disabled": {
      color: theme.palette.text.disabled,
      "& + .MuiSwitch-track": {
        borderColor: theme.palette.divider,
        backgroundColor: theme.palette.action.disabledBackground,
        opacity: 1,
      },
    },
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .MuiSwitch-switchBase, & .MuiSwitch-track": { transition: "none" },
  },
  "@media (forced-colors: active)": {
    "& .MuiSwitch-track, & .MuiSwitch-thumb": {
      forcedColorAdjust: "none",
      borderColor: "ButtonText",
      backgroundColor: "Canvas",
    },
    "& .MuiSwitch-thumb": { backgroundColor: "ButtonText" },
    "& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled) + .MuiSwitch-track": {
      borderColor: "Highlight", backgroundColor: "Highlight",
    },
    "& .MuiSwitch-switchBase.Mui-checked:not(.Mui-disabled) .MuiSwitch-thumb": { backgroundColor: "HighlightText" },
    "& .MuiSwitch-switchBase.Mui-disabled .MuiSwitch-thumb": { backgroundColor: "GrayText" },
    "& .MuiSwitch-switchBase.Mui-disabled + .MuiSwitch-track": { borderColor: "GrayText", backgroundColor: "Canvas" },
  },
}));

interface BooleanControlProps {
  label: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function EditorialCheckbox({ label, onChange, list, ...input }: BooleanControlProps
  & Pick<ComponentPropsWithRef<"input">, "name" | "onBlur" | "ref"> & { list?: boolean }) {
  return (
    <ControlLabel data-display={list ? "list" : undefined}>
      <NativeCheckbox {...input} type="checkbox" onChange={(event) => onChange(event.currentTarget.checked)} />
      <span>{label}</span>
    </ControlLabel>
  );
}

export function EditorialSwitch({ label, onChange, ...props }: BooleanControlProps) {
  return (
    <ControlLabel data-control="switch">
      <span>{label}</span>
      <Toggle {...props} disableRipple slotProps={{ input: { role: "switch" } }}
        onChange={(_, checked) => onChange(checked)} />
    </ControlLabel>
  );
}
