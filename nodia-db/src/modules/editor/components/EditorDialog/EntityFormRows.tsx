import AddOutlined from "@mui/icons-material/AddOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";
import type { ReactNode } from "react";
import { editorialActionStyle } from "../../../../components/editorialActionStyle";

const Rows = styled("div")(({ theme }) => ({
  display: "grid",
  minInlineSize: 0,
  gap: theme.spacing(1.5),
  "& > button": { ...editorialActionStyle, minBlockSize: 44, justifySelf: "start" },
}));

const Row = styled("div")(({ theme }) => ({
  display: "grid",
  minInlineSize: 0,
  gap: theme.spacing(1.25),
  "[data-entity-form-row] + &": {
    paddingBlockStart: theme.spacing(1.5),
    borderBlockStart: `1px solid ${theme.palette.divider}`,
  },
  "& .MuiButton-root": { ...editorialActionStyle, minBlockSize: 44, justifySelf: "start" },
}));

const Caption = styled("span")(({ theme }) => ({
  fontFamily: editorialTypographyScope["--nodia-editorial-display"],
  fontSize: theme.typography.pxToRem(18),
  fontWeight: 600,
  lineHeight: 1.15,
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
}));

const editable = "[role='combobox']:not([aria-disabled='true']), input:not([type='hidden'], [aria-hidden='true'], :disabled), textarea:not(:disabled)";

export function EntityFormRows({ children }: { children: ReactNode }) {
  return <Rows data-entity-form-rows="">{children}</Rows>;
}

export function EntityFormRow({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <Row data-entity-form-row="" role={label ? "group" : undefined} aria-label={label}>
      {label && <Caption aria-hidden="true">{label}</Caption>}
      {children}
    </Row>
  );
}

export function AddEntityFormRow({ label, onAdd, disabled }: { label: string; onAdd(): void; disabled?: boolean }) {
  return (
    <Button type="button" variant="outlined" startIcon={<AddOutlined />} data-add-entity-form-row=""
      disabled={disabled} onClick={onAdd}>{label}</Button>
  );
}

export function RemoveEntityFormRow({ label, onRemove }: { label: string; onRemove(): void }) {
  return (
    <Button type="button" color="error" startIcon={<DeleteOutlined />} onClick={(event) => {
      const row = event.currentTarget.closest("[data-entity-form-row]");
      const next = row?.nextElementSibling?.matches("[data-entity-form-row]") ? row.nextElementSibling : undefined;
      const previous = row?.previousElementSibling;
      const focus = (next ?? previous)?.querySelector<HTMLElement>(editable)
        ?? row?.parentElement?.querySelector<HTMLElement>("[data-add-entity-form-row]:not(:disabled)");
      focus?.focus();
      onRemove();
    }}>{label}</Button>
  );
}
