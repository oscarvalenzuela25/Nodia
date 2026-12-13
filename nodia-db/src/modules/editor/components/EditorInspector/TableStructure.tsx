import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DragIndicatorOutlined from "@mui/icons-material/DragIndicatorOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import MyLocationOutlined from "@mui/icons-material/MyLocationOutlined";
import QuestionMarkOutlined from "@mui/icons-material/QuestionMarkOutlined";
import VpnKeyOutlined from "@mui/icons-material/VpnKeyOutlined";
import { Box, Button, IconButton, ListItemIcon, Menu, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramDocument, DiagramField, DiagramTable, DiagramUniqueConstraint } from "../../../library/domain/document";
import { entityKey } from "../../application/entityKeys";
import type { FieldChanges } from "../../domain/commands";
import { canIncrement, getDialect } from "../../domain/dialects";
import InlineValue from "./InlineValue";
import { ConstraintDisclosure, FieldRow, ScreenReaderStatus, TableEditor } from "./styles";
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
  const canReorder = table.fields.length > 1 && !readOnly;
  const dragButtonId = `${buttonId}-drag`;
  const actionsLabel = t("structure.field_actions", { name: field.name });

  function update(changes: FieldChanges) {
    return commit({ type: "field.patch", tableId: table.id, fieldId: field.id, changes });
  }

  function move(toIndex: number) {
    setMenu(null);
    reorder.move(field, toIndex, menu ?? undefined);
  }

  return (
    <FieldRow {...reorder.row(field.id)}>
      {canReorder && (
        <Tooltip describeChild title={t("structure.field_drag_hint", { name: field.name })}>
          <IconButton id={dragButtonId} data-field-grip="" size="small"
            aria-label={t("structure.reorder_named", { name: field.name })}
            aria-haspopup="menu" aria-expanded={menu?.id === dragButtonId}
            aria-controls={menu?.id === dragButtonId ? menuId : undefined}
            {...reorder.handle(field, (event) => setMenu(event.currentTarget))}>
            <DragIndicatorOutlined aria-hidden fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
      <InlineValue name={t("structure.field_name", { name: field.name })} value={field.name} readOnly={readOnly}
        commit={(name) => update({ name })} />
      <TextField select fullWidth size="small" value={field.type} disabled={readOnly}
        slotProps={{ select: {
          SelectDisplayProps: { "aria-label": t("structure.field_type", { name: field.name }), title: field.type },
        } }}
        onChange={(event) => update({ type: event.target.value, increment: canIncrement(database, event.target.value) && field.increment })}
        sx={{ "& .MuiSelect-select": { textOverflow: "ellipsis" } }}>
        {(types.includes(field.type) ? types : [field.type, ...types]).map((type) => (
          <MenuItem value={type} key={type}>{type}</MenuItem>
        ))}
      </TextField>
      <Box data-field-actions="">
        <Tooltip describeChild title={t(field.notNull ? "not_null" : "structure.nullable")}>
          <IconButton size="small" aria-label={t("not_null")} aria-pressed={field.notNull} disabled={readOnly}
            onClick={() => update({ notNull: !field.notNull })}>
            {field.notNull ? <CheckOutlined aria-hidden sx={{ fontSize: 16 }} /> : <QuestionMarkOutlined aria-hidden sx={{ fontSize: 16 }} />}
          </IconButton>
        </Tooltip>
        <Tooltip title={t("primary")}>
          <IconButton size="small" aria-label={t("primary")} aria-pressed={field.primary} disabled={readOnly}
            onClick={() => update({ primary: !field.primary })}>
            <VpnKeyOutlined aria-hidden sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
        <Tooltip title={actionsLabel}>
          <IconButton id={buttonId} size="small" aria-label={actionsLabel} disabled={readOnly}
            aria-haspopup="menu" aria-expanded={menu?.id === buttonId}
            aria-controls={menu?.id === buttonId ? menuId : undefined}
            onClick={(event) => setMenu(event.currentTarget)}>
            <MoreHoriz aria-hidden fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Menu id={menuId} anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}
        slotProps={{ list: { "aria-labelledby": menu?.id } }}>
        <MenuItem onClick={() => { setMenu(null); open({ kind: "field", tableId: table.id, id: field.id }); }}>
          <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>{t("field_edit")}
        </MenuItem>
        <MenuItem disabled={index === 0} onClick={() => move(index - 1)}>
          <ListItemIcon><ArrowUpward fontSize="small" /></ListItemIcon>{t("move_named_up", { name: field.name })}
        </MenuItem>
        <MenuItem disabled={index === table.fields.length - 1} onClick={() => move(index + 1)}>
          <ListItemIcon><ArrowDownward fontSize="small" /></ListItemIcon>{t("move_named_down", { name: field.name })}
        </MenuItem>
        <MenuItem onClick={() => {
          setMenu(null);
          confirmRemove([{ type: "field.remove", tableId: table.id, fieldId: field.id }], field.name);
        }}>
          <ListItemIcon><DeleteOutlined color="error" fontSize="small" /></ListItemIcon>{t("remove_field")}
        </MenuItem>
      </Menu>
    </FieldRow>
  );
}

function ConstraintSummary({ title, entries, emptyMessage, onManage }: {
  title: string;
  entries: readonly DiagramUniqueConstraint[];
  emptyMessage?: string;
  onManage?: () => void;
}) {
  const { t } = useTranslation("editor");

  return (
    <Box component="details">
      <ConstraintDisclosure>
        {title}
        <ExpandMoreOutlined aria-hidden />
      </ConstraintDisclosure>
      <Box sx={{ px: 1, pb: 1 }}>
        {entries.length ? (
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {entries.map(({ id, name, fields }, index) => (
              <Typography component="li" variant="body2" key={id === undefined ? index : entityKey(id)}
                color="text.secondary" sx={{ pb: 0.5 }}>
                {name && <><bdi>{name}</bdi> · </>}<bdi>{fields.join(", ")}</bdi>
              </Typography>
            ))}
          </Box>
        ) : <Typography variant="body2" color="text.secondary">{emptyMessage}</Typography>}
        {onManage && <Button size="small" onClick={onManage}>{t("constraints")}</Button>}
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
  const tableNameId = useId();
  const { enums, types } = document.content;
  const dialect = getDialect(document.database);
  const fieldTypes = useMemo(() => [...new Set([
    ...dialect.types, ...enums.map(({ name }) => name), ...types.map(({ name }) => name), ...customTypes,
  ])], [dialect, enums, types, customTypes]);
  const { readOnly, open, commit, locate, duplicate, remove } = actions;
  const entity = { kind: "table", id: table.id } as const;
  const uniqueConstraints = table.uniqueConstraints ?? [];
  const { list, handle, row, move, announcement } = usePointerReorder(table.fields, !readOnly && table.fields.length > 1,
    (fieldId, toIndex) => commit({ type: "field.reorder", tableId: table.id, fieldId, toIndex }));

  return (
    <TableEditor>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
        <Typography component="label" htmlFor={tableNameId} variant="body2"
          sx={{ fontWeight: 600, flexShrink: 0, mr: 0.5 }}>{t("name")}</Typography>
        <InlineValue id={tableNameId} name={t("name")} value={table.name} readOnly={readOnly}
          commit={(name) => commit({ type: "table.patch", id: table.id, changes: { name } })} />
        <Tooltip title={t("structure.locate_named", { name: table.name })}>
          <span>
            <IconButton aria-label={t("structure.locate_named", { name: table.name })} disabled={table.hidden === true}
              onClick={() => locate(entity)}><MyLocationOutlined fontSize="small" /></IconButton>
          </span>
        </Tooltip>
      </Stack>
      {table.comment && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{table.comment}</Typography>}
      {table.fields.length ? (
        <Box component="ul" ref={list} aria-label={t("columns")} sx={{ m: 0, p: 0, listStyle: "none" }}>
          {table.fields.map((field, index) => (
            <FieldStructure key={entityKey(field.id)} field={field} table={table} index={index}
              database={document.database} types={fieldTypes} actions={actions} reorder={{ handle, row, move }} />
          ))}
        </Box>
      ) : <Typography variant="body2" color="text.secondary">{t("fields_empty")}</Typography>}
      <ScreenReaderStatus role="status" aria-live="polite">{announcement}</ScreenReaderStatus>
      {Boolean(table.inherits?.length) && (
        <Typography variant="body2" color="text.secondary">{t("inherits")} · <bdi>{table.inherits?.join(", ")}</bdi></Typography>
      )}
      <ConstraintSummary title={t("structure.category_count", { category: t("structure.indexes"), count: table.indices.length })}
        entries={table.indices} emptyMessage={t("structure.no_indexes")}
        onManage={readOnly ? undefined : () => open({ kind: "constraints", tableId: table.id })} />
      {uniqueConstraints.length > 0 && <ConstraintSummary
        title={t("structure.category_count", { category: t("structure.unique_constraints"), count: uniqueConstraints.length })}
        entries={uniqueConstraints} />}
      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
        <Button size="small" startIcon={<AddOutlined aria-hidden />} disabled={readOnly} sx={{ flex: "1 1 auto", justifyContent: "flex-start" }}
          onClick={() => open({ kind: "field", tableId: table.id })}>{t("field_add")}</Button>
        <Tooltip title={t("table_edit")}>
          <IconButton size="small" disabled={readOnly} aria-label={t("table_edit")}
            onClick={() => open({ kind: "table", id: table.id })}><EditOutlined aria-hidden fontSize="small" /></IconButton>
        </Tooltip>
        <Tooltip title={t("duplicate")}>
          <IconButton size="small" disabled={readOnly} aria-label={t("duplicate")}
            onClick={() => duplicate(entity)}><ContentCopyOutlined aria-hidden fontSize="small" /></IconButton>
        </Tooltip>
        <Tooltip title={t("remove")}>
          <IconButton size="small" color="error" disabled={readOnly} aria-label={t("remove")}
            onClick={() => remove(entity)}><DeleteOutlined aria-hidden fontSize="small" /></IconButton>
        </Tooltip>
      </Stack>
    </TableEditor>
  );
}
