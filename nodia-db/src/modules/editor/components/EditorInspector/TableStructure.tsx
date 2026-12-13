import AddOutlined from "@mui/icons-material/AddOutlined";
import DragIndicatorOutlined from "@mui/icons-material/DragIndicatorOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import MyLocationOutlined from "@mui/icons-material/MyLocationOutlined";
import { Box, Button, IconButton, Menu, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramDocument, DiagramField, DiagramTable, DiagramUniqueConstraint } from "../../../library/domain/document";
import { entityKey } from "../../application/entityKeys";
import type { FieldChanges } from "../../domain/commands";
import { canIncrement, getDialect } from "../../domain/dialects";
import InlineValue from "./InlineValue";
import { EntityDetails, FieldRow, ScreenReaderStatus } from "./styles";
import type { StructureActions } from "./types";
import { usePointerReorder } from "./usePointerReorder";

interface FieldStructureProps {
  table: DiagramTable;
  field: DiagramField;
  index: number;
  types: readonly string[];
  database: string;
  actions: StructureActions;
  reorder: Pick<ReturnType<typeof usePointerReorder>, "handle" | "row" | "move">;
}

function FieldStructure({ field, table, index, types, database, actions, reorder }: FieldStructureProps) {
  const { t } = useTranslation("editor");
  const buttonId = useId();
  const menuId = useId();
  const [menu, setMenu] = useState<HTMLButtonElement | null>(null);
  const { readOnly, commit, open, confirmRemove } = actions;

  function update(changes: FieldChanges) {
    return commit({ type: "field.patch", tableId: table.id, fieldId: field.id, changes });
  }

  function move(toIndex: number) {
    setMenu(null);
    reorder.move(field, toIndex, menu ?? undefined);
  }

  return (
    <FieldRow {...reorder.row(field.id)}>
      <InlineValue name={t("structure.field_name", { name: field.name })} value={field.name} readOnly={readOnly}
        commit={(name) => update({ name })} />
      <TextField select fullWidth size="small" value={field.type} disabled={readOnly}
        slotProps={{ select: { SelectDisplayProps: { "aria-label": t("structure.field_type", { name: field.name }) } } }}
        onChange={(event) => update({ type: event.target.value, increment: canIncrement(database, event.target.value) && field.increment })}
        sx={{ "& .MuiSelect-select": { textOverflow: "ellipsis" } }}>
        {(types.includes(field.type) ? types : [field.type, ...types]).map((type) => (
          <MenuItem value={type} key={type}>{type}</MenuItem>
        ))}
      </TextField>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
        {(["primary", "notNull"] as const).map((flag) => {
          const label = t(flag === "primary" ? "primary" : "not_null");
          return (
            <Tooltip key={flag} title={label}>
              <Button size="small" variant={field[flag] ? "contained" : "text"} color={field[flag] ? "primary" : "inherit"}
                aria-label={label} aria-pressed={field[flag]} disabled={readOnly}
                onClick={() => update({ [flag]: !field[flag] })}
                sx={{ minInlineSize: 30, px: 0.5, "@media (pointer: coarse)": { minInlineSize: 44 } }}>
                {flag === "primary" ? "PK" : "NN"}
              </Button>
            </Tooltip>
          );
        })}
        <Tooltip title={t(table.fields.length > 1 ? "structure.field_drag_hint" : "structure.field_actions", { name: field.name })}>
          <IconButton id={buttonId} size="small" aria-label={t("structure.field_actions", { name: field.name })}
            aria-haspopup="menu" aria-expanded={Boolean(menu)} aria-controls={menu ? menuId : undefined}
            disabled={readOnly} {...reorder.handle(field, (event) => setMenu(event.currentTarget))}>
            {table.fields.length > 1 ? <DragIndicatorOutlined fontSize="small" /> : <MoreHoriz fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Box>
      <Menu id={menuId} anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}
        slotProps={{ list: { "aria-labelledby": buttonId } }}>
        <MenuItem onClick={() => { setMenu(null); open({ kind: "field", tableId: table.id, id: field.id }); }}>{t("field_edit")}</MenuItem>
        <MenuItem disabled={index === 0} onClick={() => move(index - 1)}>{t("move_named_up", { name: field.name })}</MenuItem>
        <MenuItem disabled={index === table.fields.length - 1} onClick={() => move(index + 1)}>{t("move_named_down", { name: field.name })}</MenuItem>
        <MenuItem onClick={() => {
          setMenu(null);
          confirmRemove([{ type: "field.remove", tableId: table.id, fieldId: field.id }], field.name);
        }}>{t("remove_field")}</MenuItem>
      </Menu>
    </FieldRow>
  );
}

function ConstraintSummary({ title, entries }: { title: string; entries: readonly DiagramUniqueConstraint[] }) {
  if (!entries.length) return null;
  return (
    <Box component="details">
      <Box component="summary" sx={{ cursor: "pointer", minBlockSize: 36, alignContent: "center", fontSize: "0.8125rem", fontWeight: 600 }}>
        {title} ({entries.length})
      </Box>
      <Box component="ul" sx={{ listStyle: "none", pl: 1, my: 0 }}>
        {entries.map(({ id, name, fields }, index) => (
          <Typography component="li" variant="body2" key={id === undefined ? index : entityKey(id)} color="text.secondary" sx={{ pb: 0.5 }}>
            {name && <><bdi>{name}</bdi> · </>}<bdi>{fields.join(", ")}</bdi>
          </Typography>
        ))}
      </Box>
    </Box>
  );
}

interface TableStructureProps {
  document: DiagramDocument;
  table: DiagramTable;
  customTypes: readonly string[];
  actions: StructureActions;
}

export default function TableStructure({ document, table, customTypes, actions }: TableStructureProps) {
  const { t } = useTranslation("editor");
  const { enums, types } = document.content;
  const dialect = getDialect(document.database);
  const fieldTypes = useMemo(() => [...new Set([
    ...dialect.types, ...enums.map(({ name }) => name), ...types.map(({ name }) => name), ...customTypes,
  ])], [dialect, enums, types, customTypes]);
  const { readOnly, open, commit, locate, duplicate, remove } = actions;
  const entity = { kind: "table", id: table.id } as const;
  const { list, handle, row, move, announcement } = usePointerReorder(table.fields, !readOnly && table.fields.length > 1,
    (fieldId, toIndex) => commit({ type: "field.reorder", tableId: table.id, fieldId, toIndex }));

  return (
    <EntityDetails>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
        <InlineValue name={t("name")} label={t("name")} value={table.name} readOnly={readOnly}
          commit={(name) => commit({ type: "table.patch", id: table.id, changes: { name } })} />
        <Tooltip title={t("structure.locate_named", { name: table.name })}>
          <span>
            <IconButton aria-label={t("structure.locate_named", { name: table.name })} disabled={table.hidden === true}
              onClick={() => locate(entity)}><MyLocationOutlined fontSize="small" /></IconButton>
          </span>
        </Tooltip>
      </Stack>
      {table.comment && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{table.comment}</Typography>}
      {Boolean(table.inherits?.length) && (
        <Typography variant="body2">{t("inherits")} · <bdi>{table.inherits?.join(", ")}</bdi></Typography>
      )}
      <Typography component="h3" variant="subtitle2">{t("columns")}</Typography>
      {table.fields.length ? (
        <Box component="ul" ref={list} sx={{ m: 0, p: 0, listStyle: "none" }}>
          {table.fields.map((field, index) => (
            <FieldStructure key={entityKey(field.id)} field={field} table={table} index={index}
              database={document.database} types={fieldTypes} actions={actions} reorder={{ handle, row, move }} />
          ))}
        </Box>
      ) : <Typography variant="body2" color="text.secondary">{t("fields_empty")}</Typography>}
      <Button variant="outlined" size="small" startIcon={<AddOutlined />} disabled={readOnly}
        onClick={() => open({ kind: "field", tableId: table.id })}>{t("field_add")}</Button>
      <ScreenReaderStatus role="status" aria-live="polite">{announcement}</ScreenReaderStatus>
      <ConstraintSummary title={t("structure.indexes")} entries={table.indices} />
      <ConstraintSummary title={t("structure.unique_constraints")} entries={table.uniqueConstraints ?? []} />
      <Stack direction="row" spacing={0.25} useFlexGap sx={{ flexWrap: "wrap" }}>
        <Button size="small" disabled={readOnly} onClick={() => open({ kind: "table", id: table.id })}>{t("table_edit")}</Button>
        <Button size="small" disabled={readOnly} onClick={() => open({ kind: "constraints", tableId: table.id })}>{t("constraints")}</Button>
        <Button size="small" disabled={readOnly} onClick={() => duplicate(entity)}>{t("duplicate")}</Button>
        <Button size="small" color="error" disabled={readOnly} onClick={() => remove(entity)}>{t("remove")}</Button>
      </Stack>
    </EntityDetails>
  );
}
