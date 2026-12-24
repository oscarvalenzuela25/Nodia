import { EditorialMenu } from "../../../../components/EditorialOverlay";
import AddOutlined from "@mui/icons-material/AddOutlined";
import DragIndicatorOutlined from "@mui/icons-material/DragIndicatorOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import VisibilityOffOutlined from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { Button, IconButton, InputAdornment, MenuItem, Stack, Tab, Tabs, Tooltip, Typography } from "@mui/material";
import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import EditorialTextField from "../../../../components/EditorialTextField";
import type { DiagramDocument, DiagramTable, DiagramType } from "../../../library/domain/document";
import { entityKey } from "../../application/entityKeys";
import { getDialect } from "../../domain/dialects";
import type { CanvasEntity } from "../DiagramCanvas";
import { safeCanvasColor } from "../DiagramCanvas/geometry";
import RelationshipStructure from "./RelationshipStructure";
import TableStructure from "./TableStructure";
import {
  EntityDetails, EntityList, EntityRow, EntitySummary, EntityVisibility, InspectorBody, OutlineAction, PanelActions,
  ScreenReaderStatus, StructurePanel, TableDragHandle,
} from "./styles";
import type { StructureActions, StructureKind, StructureState } from "./types";
import { usePointerReorder } from "./usePointerReorder";

interface EditorInspectorProps extends StructureActions {
  document: DiagramDocument;
  customTypes: readonly string[];
  selection: readonly CanvasEntity[];
  filterRef?: RefObject<HTMLInputElement | null>;
  state: StructureState;
  onStateChange(state: StructureState): void;
  add(kind: StructureKind, trigger?: HTMLElement): void;
  toggleVisibility(entity: CanvasEntity): void;
}

type StructureEntry =
  | { entity: CanvasEntity; name: string; terms?: readonly string[]; hidden?: boolean; tableColor?: string }
  | { kind: "enum" | "type"; name: string };

type StructureGroup = { kind: StructureKind; items: readonly StructureEntry[]; canAdd?: boolean };
const noMatches = { px: 2, py: 1.5 };

function groupsFor(content: DiagramDocument["content"], database: string): StructureGroup[] {
  const { tables, views, relationships, areas, notes, types, enums } = content;
  const dialect = getDialect(database);
  const groups: StructureGroup[] = [
    { kind: "table", items: tables.map(({ id, name, fields, hidden, color }) => ({
      entity: { kind: "table", id }, name, hidden: hidden === true, tableColor: safeCanvasColor(color), terms: fields.map((field) => field.name),
    })) },
    { kind: "view", canAdd: tables.length > 0, items: views.map(({ id, name, hidden }) => ({
      entity: { kind: "view", id }, name, hidden: hidden === true,
    })) },
    { kind: "relationship", canAdd: tables.some(({ fields }) => fields.length > 0), items: relationships.map(({ id, name }) => ({
      entity: { kind: "relationship", id }, name,
    })) },
    { kind: "area", items: areas.map(({ id, name }) => ({ entity: { kind: "area", id }, name })) },
    { kind: "note", items: notes.map(({ id, title }) => ({ entity: { kind: "note", id }, name: title })) },
  ];
  if (dialect.hasTypes || types.length) {
    groups.push({ kind: "type", canAdd: dialect.hasTypes, items: types.map(({ name }) => ({ kind: "type", name })) });
  }
  if (dialect.hasEnums || enums.length) {
    groups.push({ kind: "enum", canAdd: dialect.hasEnums, items: enums.map(({ name }) => ({ kind: "enum", name })) });
  }
  return groups;
}

function typeMembers(type: DiagramType | undefined) {
  if (!type) return [];
  if (type.kind === "domain") return typeof type.baseType === "string" ? [type.baseType] : [];
  return type.fields.flatMap(({ name, type: dataType }) => {
    return typeof name === "string" && typeof dataType === "string" ? [`${name} · ${dataType}`] : [];
  });
}

function EditorInspector(props: EditorInspectorProps) {
  const { t } = useTranslation("editor");
  const { document, customTypes, selection, filterRef, state, onStateChange, add, toggleVisibility,
    select, locate, duplicate, remove, readOnly, open, confirmRemove, commit } = props;
  const panelId = useId();
  const reorderMenuId = useId();
  const [dragMenu, setDragMenu] = useState<{ item: Pick<DiagramTable, "id" | "name">; anchor: HTMLButtonElement }>();
  const revealRow = useRef<HTMLElement>(null);
  const { content, database } = document;
  const groups = useMemo(() => groupsFor(content, database), [content, database]);
  const group = groups.find(({ kind }) => kind === state.kind) ?? groups[0];
  const query = state.filter.trim().toLocaleLowerCase();
  const items = query ? group.items.filter((entry) => entry.name.toLocaleLowerCase().includes(query) ||
    ("entity" in entry && entry.terms?.some((term) => term.toLocaleLowerCase().includes(query)))) : group.items;
  const activeIds = new Set(selection.filter(({ kind }) => kind === group.kind).map(({ id }) => entityKey(id)));
  const canDrag = group.kind === "table" && !readOnly && !query && content.tables.length > 1;
  const { list, handle, row, move, announcement } = usePointerReorder(content.tables, canDrag,
    (id, toIndex) => commit({ type: "table.reorder", id, toIndex }));
  const menuIndex = dragMenu ? content.tables.findIndex(({ id }) => id === dragMenu.item.id) : -1;

  function moveTable(direction: -1 | 1) {
    if (!dragMenu || menuIndex < 0) return;
    move(dragMenu.item, menuIndex + direction, dragMenu.anchor);
    setDragMenu(undefined);
  }

  useEffect(() => {
    if (state.reveal && revealRow.current) {
      revealRow.current.scrollIntoView?.({ block: "nearest" });
      revealRow.current.focus({ preventScroll: true });
    }
  }, [state]);

  function details(item: StructureEntry) {
    if (!("entity" in item)) {
      const { kind, name } = item;
      const members = kind === "enum" ? (content.enums.find((enumType) => enumType.name === name)?.values ?? []) :
        typeMembers(content.types.find((type) => type.name === name));
      const supported = kind === "enum" ? getDialect(database).hasEnums : getDialect(database).hasTypes;
      return (
        <EntityDetails>
          {members.length > 0 && <Typography variant="body2"><bdi>{members.join(", ")}</bdi></Typography>}
          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
            <Button size="small" disabled={readOnly || !supported}
              onClick={(event) => open({ kind, name }, event.currentTarget)}>{t(`${kind}_edit`)}</Button>
            <Button size="small" color="error" disabled={readOnly} onClick={(event) => confirmRemove([
              kind === "enum" ? { type: "enum.remove", name } : { type: "type.remove", name },
            ], name, event.currentTarget)}>{t("remove")}</Button>
          </Stack>
        </EntityDetails>
      );
    }
    const { entity } = item;
    const { kind, id } = entity;
    if (kind === "table") {
      const table = content.tables.find((table) => table.id === id);
      return table && <TableStructure table={table} document={document} customTypes={customTypes} actions={props} />;
    }
    if (kind === "relationship") {
      const relation = content.relationships.find((link) => link.id === id);
      return relation && <RelationshipStructure relation={relation} document={document} actions={props} />;
    }
    const note = kind === "note" ? content.notes.find((note) => note.id === id) : undefined;
    return (
      <EntityDetails>
        {note && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note.content}</Typography>}
        <Stack direction="row" spacing={0.25} useFlexGap sx={{ flexWrap: "wrap" }}>
          <Button size="small" disabled={item.hidden} onClick={() => locate(entity)}>{t("structure.locate")}</Button>
          <Button size="small" disabled={readOnly}
            onClick={(event) => open({ kind, id }, event.currentTarget)}>{t(`${kind}_edit`)}</Button>
          <Button size="small" disabled={readOnly} onClick={() => duplicate(entity)}>{t("duplicate")}</Button>
          <Button size="small" color="error" disabled={readOnly} onClick={(event) => remove(entity, event.currentTarget)}>{t("remove")}</Button>
        </Stack>
      </EntityDetails>
    );
  }

  return (
    <InspectorBody>
      <Tabs value={group.kind} onChange={(_, kind: StructureKind) => onStateChange({ kind, filter: "" })}
        variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile selectionFollowsFocus
        aria-label={t("structure.categories")}>
        {groups.map(({ kind, items }) => (
          <Tab key={kind} id={`${panelId}-${kind}`} value={kind} aria-controls={group.kind === kind ? panelId : undefined}
            label={t("structure.category_count", { category: t(`entity_groups.${kind}`), count: items.length })} />
        ))}
      </Tabs>
      <StructurePanel id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${group.kind}`}>
        <PanelActions>
          <EditorialTextField size="small" type="search" fullWidth value={state.filter} label={t("filter_entities")} inputRef={filterRef}
            onChange={(event) =>
              onStateChange({ ...state, filter: event.target.value, reveal: false })}
            slotProps={{ htmlInput: { "aria-label": t("filter_entities") }, input: {
              startAdornment: <InputAdornment position="start"><SearchOutlined aria-hidden fontSize="small" /></InputAdornment>,
            } }} />
          <Tooltip title={t(`${group.kind}_add`)}>
            <span>
              <IconButton color="primary" aria-label={t(`${group.kind}_add`)} disabled={readOnly || group.canAdd === false}
                onClick={(event) => add(group.kind, event.currentTarget)}><AddOutlined /></IconButton>
            </span>
          </Tooltip>
        </PanelActions>
        {items.length ? (
          <EntityList ref={list} data-reorder-scroll data-overlay-scroll>
            {items.map((item) => {
              const entity = "entity" in item ? item.entity : undefined;
              const key = entity ? entityKey(entity.id) : item.name;
              const expanded = state.kind === group.kind && state.expanded === key;
              const selected = entity && activeIds.has(key);
              const expandedTable = expanded && entity?.kind === "table";
              const color = expandedTable && "entity" in item ? item.tableColor : undefined;
              const showVisibility = entity?.kind === "table" || entity?.kind === "view";
              const hidden = "entity" in item ? item.hidden === true : false;
              const sortable = entity?.kind === "table" && content.tables.length > 1
                ? { id: entity.id, name: item.name } : undefined;
              const dragLabel = sortable ? t("structure.reorder_named", { name: sortable.name }) : "";
              const visibilityLabel = t(hidden ? "structure.show_named" : "structure.hide_named", { name: item.name });
              return (
                <EntityRow key={key} data-selected={Boolean(selected)} data-visibility={showVisibility} data-expanded-table={expandedTable}
                  style={color ? { "--outline-table-color": color } as CSSProperties : undefined}
                  data-sortable={Boolean(sortable)} {...(sortable ? row(sortable.id) : {})}>
                  {sortable && (
                    <Tooltip describeChild disableInteractive placement="right" title={canDrag ? t("structure.drag_hint") : ""}>
                      <TableDragHandle type="button" id={`${panelId}-drag-${encodeURIComponent(key)}`} disabled={readOnly} aria-label={dragLabel}
                        aria-haspopup="menu" aria-expanded={dragMenu?.item.id === sortable.id}
                        aria-controls={dragMenu?.item.id === sortable.id ? reorderMenuId : undefined}
                        {...handle(sortable, (event) => setDragMenu({ item: sortable, anchor: event.currentTarget }))}>
                        <DragIndicatorOutlined aria-hidden fontSize="small" />
                      </TableDragHandle>
                    </Tooltip>
                  )}
                  <details open={expanded}>
                    <EntitySummary ref={expanded ? revealRow : undefined} title={item.name}
                      aria-current={selected ? "true" : undefined} onClick={(event) => {
                        event.preventDefault();
                        onStateChange({ ...state, kind: group.kind, expanded: expanded ? undefined : key, reveal: false });
                        if (!expanded && entity) select(entity);
                      }}>
                      <bdi>{item.name || t("structure.unnamed")}</bdi>
                      <ExpandMoreOutlined aria-hidden />
                    </EntitySummary>
                    {expanded && details(item)}
                  </details>
                  {showVisibility && (
                    <Tooltip title={visibilityLabel}>
                      <EntityVisibility>
                        <OutlineAction type="button" disabled={readOnly} aria-label={visibilityLabel}
                          onClick={() => toggleVisibility(entity)}>
                          {hidden ? <VisibilityOffOutlined aria-hidden fontSize="small" /> : <VisibilityOutlined aria-hidden fontSize="small" />}
                        </OutlineAction>
                      </EntityVisibility>
                    </Tooltip>
                  )}
                </EntityRow>
              );
            })}
          </EntityList>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={noMatches}>
            {t(query ? "no_results" : "structure.empty_group")}
          </Typography>
        )}
      </StructurePanel>
      <EditorialMenu anchorEl={dragMenu?.anchor} open={Boolean(dragMenu)} onClose={() => setDragMenu(undefined)}
        slotProps={{ list: { id: reorderMenuId, "aria-labelledby": dragMenu?.anchor.id } }}>
        <MenuItem disabled={menuIndex < 1} onClick={() => moveTable(-1)}>{t("move_named_up", { name: dragMenu?.item.name ?? "" })}</MenuItem>
        <MenuItem disabled={menuIndex < 0 || menuIndex >= content.tables.length - 1} onClick={() => moveTable(1)}>
          {t("move_named_down", { name: dragMenu?.item.name ?? "" })}
        </MenuItem>
      </EditorialMenu>
      <ScreenReaderStatus role="status" aria-live="polite">{announcement}</ScreenReaderStatus>
    </InspectorBody>
  );
}

export default memo(EditorInspector);
