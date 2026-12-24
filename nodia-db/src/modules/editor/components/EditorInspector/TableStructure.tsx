import { EditorialMenu } from "../../../../components/EditorialOverlay";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import CommentOutlined from "@mui/icons-material/CommentOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DragIndicatorOutlined from "@mui/icons-material/DragIndicatorOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import ListAltOutlined from "@mui/icons-material/ListAltOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import MyLocationOutlined from "@mui/icons-material/MyLocationOutlined";
import QuestionMarkOutlined from "@mui/icons-material/QuestionMarkOutlined";
import VpnKeyOutlined from "@mui/icons-material/VpnKeyOutlined";
import { Box, Button, Chip, IconButton, ListItemIcon, MenuItem, Stack, Tooltip, Typography } from "@mui/material";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialSelectField from "../../../../components/EditorialSelectField";
import type { DiagramDocument, DiagramField, DiagramTable, DiagramUniqueConstraint } from "../../../library/domain/document";
import { entityKey } from "../../application/entityKeys";
import type { EditorOverlay } from "../../application/editorOverlay";
import type { FieldChanges } from "../../domain/commands";
import { canIncrement, getDialect } from "../../domain/dialects";
import FieldProperties from "./FieldProperties";
import IndexStructure from "./IndexStructure";
import InlineValue from "./InlineValue";
import InspectorPopover from "./InspectorPopover";
import TableColorPicker from "./TableColorPicker";
import {
  ConstraintDisclosure, ConstraintEntry, ConstraintList, FieldRow, ScreenReaderStatus, TableActions, TableAddActions, TableEditor,
} from "./styles";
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
  const popupId = useId();
  const [menu, setMenu] = useState<HTMLButtonElement | null>(null);
  const [properties, setProperties] = useState<HTMLButtonElement | null>(null);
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

  function remove() {
    setProperties(null);
    confirmRemove([{ type: "field.remove", tableId: table.id, fieldId: field.id }], field.name, properties);
  }

  return (
    <FieldRow {...reorder.row(field.id)}>
      {canReorder ? (
        <Tooltip describeChild disableInteractive placement="right" title={t("structure.field_drag_hint", { name: field.name })}>
          <IconButton id={dragButtonId} data-field-grip="" size="small"
            aria-label={t("structure.reorder_named", { name: field.name })}
            aria-haspopup="menu" aria-expanded={menu?.id === dragButtonId}
            aria-controls={menu?.id === dragButtonId ? menuId : undefined}
            {...reorder.handle(field, (event) => setMenu(event.currentTarget))}>
            <DragIndicatorOutlined aria-hidden fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : (
        <IconButton data-field-grip="" size="small" disabled aria-label={t("structure.reorder_named", { name: field.name })}>
          <DragIndicatorOutlined aria-hidden fontSize="small" />
        </IconButton>
      )}
      <InlineValue name={t("structure.field_name", { name: field.name })} value={field.name} readOnly={readOnly}
        commit={(name) => update({ name })} />
      <EditorialSelectField fullWidth size="small" value={field.type} disabled={readOnly}
        slotProps={{ select: {
          SelectDisplayProps: { "aria-label": t("structure.field_type", { name: field.name }), title: field.type },
        } }}
        onChange={(event) => update({ type: event.target.value, increment: canIncrement(database, event.target.value) && field.increment })}>
        {(types.includes(field.type) ? types : [field.type, ...types]).map((type) => (
          <MenuItem value={type} key={type}>{type}</MenuItem>
        ))}
      </EditorialSelectField>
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
            aria-haspopup="dialog" aria-expanded={Boolean(properties)}
            aria-controls={properties ? popupId : undefined}
            onClick={(event) => setProperties(event.currentTarget)}>
            <MoreHoriz aria-hidden fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      {properties && (
        <InspectorPopover id={popupId} anchor={properties} title={actionsLabel} close={() => setProperties(null)}>
          <FieldProperties field={field} database={database}
            update={(changes) => {
              const committed = update(changes);
              if (committed) setProperties(null);
              return committed;
            }}
            edit={() => {
              setProperties(null);
              open({ kind: "field", tableId: table.id, id: field.id }, properties);
            }}
            remove={remove} />
        </InspectorPopover>
      )}
      {menu && <EditorialMenu anchorEl={menu} open onClose={() => setMenu(null)}
        slotProps={{ list: { id: menuId, "aria-labelledby": menu?.id } }}>
        <MenuItem disabled={index === 0} onClick={() => move(index - 1)}>
          <ListItemIcon><ArrowUpward fontSize="small" /></ListItemIcon>{t("move_named_up", { name: field.name })}
        </MenuItem>
        <MenuItem disabled={index === table.fields.length - 1} onClick={() => move(index + 1)}>
          <ListItemIcon><ArrowDownward fontSize="small" /></ListItemIcon>{t("move_named_down", { name: field.name })}
        </MenuItem>
      </EditorialMenu>}
    </FieldRow>
  );
}

function ConstraintSummary({ title, entries }: { title: string; entries: readonly DiagramUniqueConstraint[] }) {
  return (
    <Box component="details">
      <ConstraintDisclosure>{title}<ExpandMoreOutlined aria-hidden /></ConstraintDisclosure>
      <ConstraintList>
        {entries.map(({ id, name, fields }, index) => (
          <ConstraintEntry key={id === undefined ? index : entityKey(id)}>
            <Stack spacing={0.4} sx={{ minInlineSize: 0 }}>
              {name && <Typography variant="caption" sx={{ fontWeight: 650 }}><bdi>{name}</bdi></Typography>}
              <Stack direction="row" spacing={0.4} useFlexGap sx={{ flexWrap: "wrap" }}>
                {fields.map((field, position) => <Chip key={field + ":" + position} size="small" label={<bdi>{field}</bdi>} />)}
              </Stack>
            </Stack>
          </ConstraintEntry>
        ))}
      </ConstraintList>
    </Box>
  );
}

const tableMenuOrigin = { vertical: "bottom", horizontal: "center" } as const;
const tableMenuTarget = { vertical: "top", horizontal: "center" } as const;

interface TableStructureProps {
  document: DiagramDocument;
  table: DiagramTable;
  customTypes: readonly string[];
  actions: StructureActions;
}

export default function TableStructure({ document, table, customTypes, actions }: TableStructureProps) {
  const { t } = useTranslation("editor");
  const tableNameId = useId();
  const addMenuId = useId();
  const addMenuTrigger = useId();
  const [addMenu, setAddMenu] = useState<HTMLButtonElement | null>(null);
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

  function runTableAction(overlay: EditorOverlay) {
    setAddMenu(null);
    open(overlay, addMenu);
  }

  return (
    <TableEditor>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", mb: 1 }}>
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
      {table.indices.length > 0 && (
        <Box component="details">
          <ConstraintDisclosure>
            <ListAltOutlined aria-hidden />
            <span>{t("structure.category_count", { category: t("structure.indexes"), count: table.indices.length })}</span>
            <ExpandMoreOutlined aria-hidden />
          </ConstraintDisclosure>
          <ConstraintList sx={{ p: 0.75 }}>
            {table.indices.map((index, position) => (
              <IndexStructure key={index.id === undefined ? position : entityKey(index.id)}
                table={table} index={index} position={position} actions={actions} />
            ))}
          </ConstraintList>
          {!readOnly && <Button size="small" sx={{ m: 0.5 }}
            onClick={(event) => open({ kind: "constraints", tableId: table.id }, event.currentTarget)}>
            {t("constraints")}
          </Button>}
        </Box>
      )}
      {uniqueConstraints.length > 0 && <ConstraintSummary
        title={t("structure.category_count", { category: t("structure.unique_constraints"), count: uniqueConstraints.length })}
        entries={uniqueConstraints} />}
      <TableActions>
        <TableColorPicker color={table.color} disabled={readOnly}
          commit={(color) => commit({ type: "table.patch", id: table.id, changes: { color } })} />
        <TableAddActions data-table-add-actions="">
          <Tooltip title={t("structure.table_add_actions")}>
            <IconButton type="button" id={addMenuTrigger} size="small" disabled={readOnly} color="primary"
              aria-label={t("structure.table_add_actions")} aria-haspopup="menu" aria-expanded={Boolean(addMenu)}
              aria-controls={addMenu ? addMenuId : undefined} onClick={(event) => setAddMenu(event.currentTarget)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowDown" || addMenu) return;
                event.preventDefault();
                setAddMenu(event.currentTarget);
              }}>
              <AddOutlined aria-hidden fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button size="small" variant="outlined" disabled={readOnly}
            onClick={(event) => open({ kind: "field", tableId: table.id }, event.currentTarget)}>{t("field_add")}</Button>
        </TableAddActions>
        <Tooltip title={t("duplicate")}>
          <IconButton size="small" disabled={readOnly} aria-label={t("duplicate")}
            onClick={() => duplicate(entity)}><ContentCopyOutlined aria-hidden fontSize="small" /></IconButton>
        </Tooltip>
        <Tooltip title={t("remove")}>
          <IconButton size="small" color="error" disabled={readOnly} aria-label={t("remove")}
            onClick={(event) => remove(entity, event.currentTarget)}><DeleteOutlined aria-hidden fontSize="small" /></IconButton>
        </Tooltip>
      </TableActions>
      <EditorialMenu anchorEl={addMenu} open={Boolean(addMenu)} onClose={() => setAddMenu(null)}
        anchorOrigin={tableMenuOrigin} transformOrigin={tableMenuTarget}
        slotProps={{ list: { id: addMenuId, "aria-labelledby": addMenuTrigger } }}>
        <MenuItem onClick={() => runTableAction({ kind: "table-comment", tableId: table.id })}>
          <ListItemIcon><CommentOutlined fontSize="small" /></ListItemIcon>
          {t(table.comment ? "table_comment_edit" : "table_comment_add")}
        </MenuItem>
        <MenuItem disabled={!table.fields.length} onClick={() => runTableAction({ kind: "constraints", tableId: table.id, add: "unique_constraint" })}>
          <ListItemIcon><VpnKeyOutlined fontSize="small" /></ListItemIcon>
          {t("unique_constraint_add")}
        </MenuItem>
        <MenuItem disabled={!table.fields.length} onClick={() => runTableAction({ kind: "constraints", tableId: table.id, add: "index" })}>
          <ListItemIcon><ListAltOutlined fontSize="small" /></ListItemIcon>
          {t("index_add")}
        </MenuItem>
        {!table.indices.length && uniqueConstraints.length > 0 && (
          <MenuItem onClick={() => runTableAction({ kind: "constraints", tableId: table.id })}>
            <ListItemIcon><ListAltOutlined fontSize="small" /></ListItemIcon>
            {t("constraints")}
          </MenuItem>
        )}
        <MenuItem onClick={() => runTableAction({ kind: "table", id: table.id })}>
          <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
          {t("table_edit")}
        </MenuItem>
      </EditorialMenu>
    </TableEditor>
  );
}
