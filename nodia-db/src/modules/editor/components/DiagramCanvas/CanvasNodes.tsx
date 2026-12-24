import { EditorialMenu, EditorialPopover } from "../../../../components/EditorialOverlay";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import ChatBubbleOutlined from "@mui/icons-material/ChatBubbleOutlined";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import GridViewOutlined from "@mui/icons-material/GridViewOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import LockOpenOutlined from "@mui/icons-material/LockOpenOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import OpenInFullOutlined from "@mui/icons-material/OpenInFullOutlined";
import StickyNote2Outlined from "@mui/icons-material/StickyNote2Outlined";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import { MenuItem, Tooltip, Typography } from "@mui/material";
import type { TooltipProps } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useId, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import ActionTooltip from "../../../../components/ActionTooltip";
import type { DiagramField } from "../../../library/domain/document";
import { directions, fieldHeight, fieldKey, nodeKey, safeCanvasColor } from "./geometry";
import type { Bounds, CanvasNode, Point } from "./geometry";
import {
  DiagramNode, FieldContents, FieldGrip, FieldLink, FieldOverview, FieldRow, FieldRows, NodeAction, NodeControl, NodeCoordinates, fieldGripSize,
  NodeHeader, NodeTitle, NoteBody, VisuallyHidden,
} from "./styles";
import type { CanvasEntity, CanvasField, CanvasOptions } from "./types";

const icons = {
  table: TableChartOutlined,
  note: StickyNote2Outlined,
  area: GridViewOutlined,
  view: ArticleOutlined,
};

type CanvasNodesProps = {
  node: CanvasNode;
  bounds: Bounds;
  selected: boolean;
  overview: boolean;
  tool: NonNullable<CanvasOptions["tool"]>;
  presenting: boolean;
  options?: CanvasOptions;
  moveHintId?: string;
  linkedField?: CanvasField | null;
  showLinkTargets: boolean;
  linkDragging: boolean;
  foreignKeys: ReadonlyMap<string, readonly string[]>;
  onSelect(entity: CanvasEntity, event: MouseEvent<Element>): void;
  onBeginMove(event: PointerEvent<HTMLButtonElement>, node: CanvasNode): void;
  onBeginResize(event: PointerEvent<HTMLButtonElement>, node: CanvasNode): void;
  onBeginLink(event: PointerEvent<HTMLButtonElement>, field: CanvasField, side?: -1 | 1): void;
  onLinkClick(event: MouseEvent<HTMLButtonElement>, field: CanvasField): void;
  onMove(node: CanvasNode, direction: Point, accelerated: boolean): void;
  onResize(node: CanvasNode, direction: Point, accelerated: boolean): void;
  onOpen?(entity: CanvasEntity): void;
  onToggleLock?(entity: CanvasEntity): void;
  onToggleCollapse?(entity: CanvasEntity): void;
  onDuplicate?(entity: CanvasEntity): void;
  onRemove?(entity: CanvasEntity): void;
};

function fieldType(field: DiagramField) {
  return field.size === undefined || field.size === "" ? field.type : `${field.type}(${field.size})`;
}

function arrow(
  event: KeyboardEvent<HTMLButtonElement>,
  operation: (direction: Point, accelerated: boolean) => void,
) {
  const delta = directions.find(({ shortcut }) => shortcut === event.key);
  if (!delta || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  event.stopPropagation();
  operation(delta, event.shiftKey);
}

function DiagramFieldContents({ field, foreign, showDataTypes, showComments }: {
  field: DiagramField;
  foreign: boolean;
  showDataTypes: boolean;
  showComments: boolean;
}) {
  const { t } = useTranslation("canvas");
  return (
    <FieldContents>
      {field.primary && <KeyOutlined data-field-key="primary" aria-hidden />}
      {!field.primary && foreign && <LinkOutlined data-field-key="foreign" aria-hidden />}
      {field.primary && <VisuallyHidden>{t("primary_key")}</VisuallyHidden>}
      {foreign && <VisuallyHidden>{t("foreign_key")}</VisuallyHidden>}
      <bdi data-field-name>{field.name}</bdi>
      {showDataTypes && <bdi data-field-type>{fieldType(field)}</bdi>}
      {showComments && field.comment && <ChatBubbleOutlined data-field-comment aria-hidden />}
    </FieldContents>
  );
}

function FieldSummary({ field, references }: { field: DiagramField; references: readonly string[] | undefined }) {
  const { t } = useTranslation("canvas");
  const constraints = [
    field.primary && t("primary_key"),
    references && t("foreign_key"),
    field.unique && t("unique"),
    field.notNull && t("not_null"),
    field.increment && t("auto_increment"),
  ].filter(Boolean);
  return (
    <span>
      <strong><bdi>{field.name}</bdi></strong> · <bdi>{fieldType(field)}</bdi><br />
      {constraints.length > 0 && <>{constraints.join(" · ")}<br /></>}
      {references?.length ? <>{t("references")}: <bdi>{references.join(", ")}</bdi><br /></> : null}
      {t("default_summary", { value: field.default === "" ? t("not_set") : String(field.default) })}
      {field.comment && <><br /><bdi>{field.comment}</bdi></>}
    </span>
  );
}

function NodeComment({ name, comment }: { name: string; comment: string }) {
  const { t } = useTranslation("canvas");
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const label = t("comment_for", { name });
  return (
    <>
      <NodeControl
        type="button"
        aria-label={label}
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? id : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ cursor: "pointer", touchAction: "manipulation", "&:active": { cursor: "pointer" } }}
      >
        <ChatBubbleOutlined fontSize="small" aria-hidden />
      </NodeControl>
      <EditorialPopover
        id={id} open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} disableScrollLock
        anchorOrigin={{ horizontal: "center", vertical: "bottom" }}
        transformOrigin={{ horizontal: "center", vertical: "top" }}
        slotProps={{ paper: { role: "region", "aria-label": label, sx: { maxWidth: "min(24rem, calc(100vw - 2rem))", p: 1.5 } } }}
      >
        <Typography variant="body2" sx={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}><bdi>{comment}</bdi></Typography>
      </EditorialPopover>
    </>
  );
}

const gripSides = [{ side: -1, message: "link_from_left" }, { side: 1, message: "link_from_right" }] as const;

const fieldTooltipSlots: TooltipProps["slotProps"] = {
  popper: {
    modifiers: [
      { name: "flip", options: { fallbackPlacements: ["left", "top", "bottom"], padding: 8 } },
      { name: "preventOverflow", options: { padding: 8 } },
      {
        name: "offset",
        options: {
          offset: ({ reference }: { reference: { height: number } }): [number, number] => {
            const scale = reference.height / fieldHeight;
            return [0, fieldGripSize * scale / 2 + 4];
          },
        },
      },
    ],
  },
  tooltip: { sx: { overflowWrap: "anywhere", whiteSpace: "pre-wrap" } },
};

export function CanvasNodes({
  node, bounds, selected, overview, tool, presenting, options, moveHintId, linkedField, showLinkTargets, linkDragging, foreignKeys,
  onSelect, onBeginMove, onBeginResize, onBeginLink,
  onLinkClick, onMove, onResize, onOpen, onToggleLock, onToggleCollapse, onDuplicate, onRemove,
}: CanvasNodesProps) {
  const { t } = useTranslation("canvas");
  const theme = useTheme();
  const [actionsAnchor, setActionsAnchor] = useState<HTMLButtonElement | null>(null);
  const actionsId = useId();
  const name = node.kind === "note" ? node.record.title || t("untitled_note") : node.record.name;
  const Icon = icons[node.kind];
  const style = {
    left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height,
    "--diagram-node-color": safeCanvasColor(node.color) ?? theme.palette.primary.main,
  } as CSSProperties;
  const canMove = !node.locked && tool !== "link";
  const canResize = !presenting && canMove && node.kind !== "view";
  const canMoveWithKeys = !presenting && canMove && Boolean(moveHintId);
  const showDataTypes = options?.showDataTypes ?? true;
  const showFieldSummary = options?.showFieldSummary ?? true;
  const showComments = options?.showComments ?? false;
  const table = node.kind === "table" ? node : undefined;
  const showTableActions = selected && table && tool === "select";
  const lockedLabel = t(node.locked ? "unlock_table" : "lock_table", { name });
  const columnsLabel = t(table?.record.collapsed ? "expand_fields" : "collapse_fields", { name });
  const actionsLabel = t("node_actions", { name });
  const comment = (node.kind === "table" || node.kind === "view") && typeof node.record.comment === "string"
    ? node.record.comment
    : "";
  return (
    <DiagramNode
      data-kind={node.kind} data-locked={node.locked} data-selected={selected}
      data-canvas-table={table ? nodeKey(node) : undefined}
      aria-label={t("named_entity", { kind: t(`kind.${node.kind}`), name })}
      style={style}
    >
      {options?.showDebugCoordinates && (
        <NodeCoordinates dir="ltr">{t("coordinates", { x: bounds.x.toFixed(2), y: bounds.y.toFixed(2) })}</NodeCoordinates>
      )}
      <NodeHeader>
        <NodeTitle
          type="button" data-diagram-entity={nodeKey(node)} aria-pressed={selected}
          aria-label={t("select", { name })} title={name} data-movable={canMove}
          aria-describedby={canMoveWithKeys ? moveHintId : undefined}
          aria-keyshortcuts={canMoveWithKeys ? "ArrowLeft ArrowUp ArrowDown ArrowRight" : undefined}
          onKeyDown={canMoveWithKeys ? (event) => arrow(event, (direction, fast) => onMove(node, direction, fast)) : undefined}
          onPointerDown={(event) => {
            if (canMove && !event.shiftKey && !event.ctrlKey && !event.metaKey) onBeginMove(event, node);
          }}
          onClick={(event) => onSelect(node, event)}
          onDoubleClick={onOpen ? () => onOpen(node) : undefined}
        >
          <Icon data-node-icon aria-hidden />
          <bdi>{name}</bdi>
          {node.locked && !showTableActions && (
            <LockOutlined sx={{ fontSize: 14, color: "text.secondary", flexShrink: 0 }} aria-label={t("locked")} />
          )}
        </NodeTitle>
        {showComments && comment && <NodeComment name={name} comment={comment} />}
        {showTableActions && onToggleLock && <ActionTooltip title={lockedLabel}>
          <NodeAction type="button" aria-label={lockedLabel} onClick={() => onToggleLock(node)}>
            {node.locked ? <LockOutlined aria-hidden /> : <LockOpenOutlined aria-hidden />}
          </NodeAction>
        </ActionTooltip>}
        {showTableActions && onToggleCollapse && table.record.fields.length > 0 && <ActionTooltip title={columnsLabel}>
          <NodeAction type="button" aria-label={columnsLabel} onClick={() => onToggleCollapse(node)}>
            {table.record.collapsed === true ? <ExpandMore aria-hidden /> : <ExpandLess aria-hidden />}
          </NodeAction>
        </ActionTooltip>}
        {showTableActions && (onOpen || onDuplicate || onRemove) && (
          <>
            <ActionTooltip title={actionsLabel}>
              <NodeAction type="button" aria-label={actionsLabel} aria-haspopup="menu" aria-expanded={Boolean(actionsAnchor)}
                aria-controls={actionsAnchor ? actionsId : undefined} onClick={(event) => setActionsAnchor(event.currentTarget)}>
                <MoreHoriz aria-hidden />
              </NodeAction>
            </ActionTooltip>
            <EditorialMenu anchorEl={actionsAnchor} open={Boolean(actionsAnchor)} onClose={() => setActionsAnchor(null)}
              slotProps={{ list: { id: actionsId, "aria-label": actionsLabel } }}>
              {onOpen && <MenuItem onClick={() => { setActionsAnchor(null); onOpen(node); }}>{t("edit_entity", { name })}</MenuItem>}
              {onDuplicate && <MenuItem divider={Boolean(onRemove)} onClick={() => { setActionsAnchor(null); onDuplicate(node); }}>{t("duplicate_table")}</MenuItem>}
              {onRemove && <MenuItem data-destructive onClick={() => { setActionsAnchor(null); onRemove(node); }}>{t("remove_table")}</MenuItem>}
            </EditorialMenu>
          </>
        )}
      </NodeHeader>
      {table && (overview ? (
        <FieldOverview
          aria-hidden
          style={{ height: fieldHeight * Math.max(table.record.collapsed === true ? 0 : 1, table.visibleFields.length) }}
          data-selectable={tool === "select"}
          onClick={tool === "select" ? (event) => onSelect(node, event) : undefined}
        />
      ) : (
        <FieldRows aria-label={t("columns")} data-with-types={showDataTypes} data-with-comments={showComments}>
          {table.record.collapsed !== true && !table.record.fields.length && (
            <FieldRow><FieldContents><span data-field-empty>{t("no_columns")}</span></FieldContents></FieldRow>
          )}
          {table.visibleFields.map((field) => {
            const reference = { tableId: table.id, fieldId: field.id };
            const key = fieldKey(reference);
            const references = foreignKeys.get(key);
            const contents = <DiagramFieldContents field={field} foreign={Boolean(references)} showDataTypes={showDataTypes} showComments={showComments} />;
            const hasDetails = tool !== "link" && (showFieldSummary || (showComments && Boolean(field.comment)));
            const source = Boolean(linkedField && fieldKey(linkedField) === key);
            const row = (
              <FieldRow key={key} tabIndex={tool === "link" ? undefined : hasDetails ? 0 : -1}
                data-diagram-field={tool === "link" ? undefined : key}
                data-diagram-link={tool === "select" ? key : undefined}
                data-link-visible={showLinkTargets || source}
                onClick={tool === "select" ? (event) => onSelect(node, event) : undefined}>
                {tool === "link" ? (
                  <FieldLink
                    type="button" data-diagram-link={key} data-diagram-field={key}
                    aria-pressed={source}
                    aria-label={t("link_field", { table: node.record.name, field: field.name })}
                    onPointerDown={(event) => onBeginLink(event, reference)}
                    onClick={(event) => onLinkClick(event, reference)}
                  >
                    {contents}
                    <LinkOutlined sx={{ fontSize: 16, flexShrink: 0 }} aria-hidden />
                  </FieldLink>
                ) : contents}
                {tool === "select" && gripSides.map(({ side, message }) => (
                  <FieldGrip key={side} type="button" data-side={side} tabIndex={selected ? 0 : -1}
                    aria-label={t(message, { table: name, field: field.name })} aria-pressed={source}
                    onPointerDown={(event) => onBeginLink(event, reference, side)}
                    onClick={(event) => { event.stopPropagation(); onLinkClick(event, reference); }} />
                ))}
              </FieldRow>
            );
            if (!hasDetails) return row;
            return (
              <Tooltip
                key={key} describeChild placement="right" leaveDelay={200} leaveTouchDelay={5500}
                title={linkDragging ? "" : showFieldSummary
                  ? <FieldSummary field={field} references={references} />
                  : <bdi>{field.comment}</bdi>}
                slotProps={fieldTooltipSlots}
              >
                {row}
              </Tooltip>
            );
          })}
        </FieldRows>
      ))}
      {node.kind === "note" && <NoteBody data-canvas-note tabIndex={node.record.content ? 0 : undefined}><bdi>{node.record.content}</bdi></NoteBody>}
      {node.kind === "view" && (
        <NoteBody>{t("view_summary", { columns: node.record.columns.length, joins: node.record.joins.length })}</NoteBody>
      )}
      {canResize && (node.kind !== "table" || selected) && (
        <NodeControl
          type="button" data-resize="true" style={node.kind === "table" ? { right: -16, bottom: -17 } : { right: 0 }}
          onPointerDown={(event) => onBeginResize(event, node)}
          onKeyDown={(event) => arrow(event, (direction, fast) => onResize(node, direction, fast))}
          aria-label={t("resize_handle", { name })}
        >
          <OpenInFullOutlined sx={{ fontSize: 16 }} aria-hidden />
        </NodeControl>
      )}
    </DiagramNode>
  );
}
