import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import DeleteOutline from "@mui/icons-material/DeleteOutlined";
import { Box, Button, Divider, IconButton, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramDocument } from "../../../library/domain/document";
import { entityKey, unusedName } from "../../application/entityKeys";
import type { EditorOverlay } from "../../application/editorOverlay";
import type { EditorCommand } from "../../domain/commands";
import type { CanvasEntity } from "../DiagramCanvas";
import { FieldRow, InspectorBody } from "./styles";

interface EditorInspectorProps {
  document: DiagramDocument;
  selection: readonly CanvasEntity[];
  readOnly: boolean;
  select(entity: CanvasEntity): void;
  open(overlay: EditorOverlay): void;
  commit(command: EditorCommand): boolean;
  duplicate(): void;
  confirmRemove(commands: readonly EditorCommand[], name: string): void;
}

export default function EditorInspector({ document, selection, readOnly, select, open, commit, duplicate, confirmRemove }: EditorInspectorProps) {
  const { t } = useTranslation("editor");
  const content = document.content;
  const active = selection.length === 1 ? selection[0] : undefined;
  const table = active?.kind === "table" ? content.tables.find(({ id }) => id === active.id) : undefined;
  const relation = active?.kind === "relationship" ? content.relationships.find(({ id }) => id === active.id) : undefined;
  const note = active?.kind === "note" ? content.notes.find(({ id }) => id === active.id) : undefined;
  const area = active?.kind === "area" ? content.areas.find(({ id }) => id === active.id) : undefined;
  const view = active?.kind === "view" ? content.views.find(({ id }) => id === active.id) : undefined;
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const groups = [
    { kind: "table", items: content.tables.map(({ id, name }) => ({ id, name })) },
    { kind: "relationship", items: content.relationships.map(({ id, name }) => ({ id, name })) },
    { kind: "view", items: content.views.map(({ id, name }) => ({ id, name })) },
    { kind: "area", items: content.areas.map(({ id, name }) => ({ id, name })) },
    { kind: "note", items: content.notes.map(({ id, title }) => ({ id, name: title })) },
  ] as const;
  const tableNames = relation ? [relation.startTableId, relation.endTableId].map(
    (id) => content.tables.find((item) => item.id === id)?.name ?? ""
  ) : [];
  const namedEntity = view ?? area ?? note;

  return (
    <InspectorBody>
      {table && (
        <>
          <Typography component="h3" variant="h6"><bdi>{table.name}</bdi></Typography>
          {table.comment && <Typography variant="body2" color="text.secondary"><bdi>{table.comment}</bdi></Typography>}
          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
            <Button disabled={readOnly} onClick={() => open({ kind: "table", id: table.id })}>{t("table_edit")}</Button>
            <Button disabled={readOnly} onClick={() => open({ kind: "field", tableId: table.id })}>{t("field_add")}</Button>
            <Button disabled={readOnly} onClick={() => open({ kind: "constraints", tableId: table.id })}>{t("constraints")}</Button>
            <Button disabled={readOnly} onClick={() => commit({ type: "table.duplicate", id: table.id, newId: crypto.randomUUID(),
              name: unusedName(table.name + "_copy", content.tables) })}>{t("duplicate")}</Button>
          </Stack>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {table.fields.map((field, index) => (
              <FieldRow key={entityKey(field.id)}>
                <Button color="inherit" disabled={readOnly} aria-label={t("edit_named", { name: field.name })}
                  onClick={() => open({ kind: "field", tableId: table.id, id: field.id })}
                  sx={{ justifyContent: "flex-start", minWidth: 0, textAlign: "start" }}>
                  <Stack sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }} variant="body2"><bdi>{field.name}</bdi></Typography>
                    <Typography variant="caption" color="text.secondary"><bdi>{field.type}{field.primary ? " · PK" : ""}</bdi></Typography>
                  </Stack>
                </Button>
                <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
                  <IconButton size="small" disabled={readOnly || index === 0} aria-label={t("move_named_up", { name: field.name })}
                    onClick={() => commit({ type: "field.reorder", tableId: table.id, fieldId: field.id, toIndex: index - 1 })}>
                    <ArrowUpward fontSize="small" />
                  </IconButton>
                  <IconButton size="small" disabled={readOnly || index === table.fields.length - 1} aria-label={t("move_named_down", { name: field.name })}
                    onClick={() => commit({ type: "field.reorder", tableId: table.id, fieldId: field.id, toIndex: index + 1 })}>
                    <ArrowDownward fontSize="small" />
                  </IconButton>
                  <IconButton size="small" color="error" disabled={readOnly} aria-label={t("remove_named", { name: field.name })}
                    onClick={() => confirmRemove([{ type: "field.remove", tableId: table.id, fieldId: field.id }], field.name)}>
                    <DeleteOutline fontSize="small" />
                  </IconButton>
                </Box>
              </FieldRow>
            ))}
          </Box>
          {table.fields.length === 0 && <Typography variant="body2" color="text.secondary">{t("fields_empty")}</Typography>}
        </>
      )}
      {relation && (
        <>
          <Typography component="h3" variant="h6"><bdi>{relation.name}</bdi></Typography>
          <Typography variant="body2"><bdi>{tableNames.join(" → ")}</bdi></Typography>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button disabled={readOnly} onClick={() => open({ kind: "relationship", id: relation.id })}>{t("relationship_edit")}</Button>
            <Button disabled={readOnly} onClick={() => commit({ type: "relationship.flip", id: relation.id })}>{t("flip")}</Button>
            <Button disabled={readOnly} color="error" onClick={() => confirmRemove([{ type: "relationship.remove", id: relation.id }], relation.name)}>{t("remove")}</Button>
          </Stack>
        </>
      )}
      {namedEntity && active && (active.kind === "note" || active.kind === "area" || active.kind === "view") && (
        <>
          <Typography component="h3" variant="h6"><bdi>{note?.title ?? area?.name ?? view?.name}</bdi></Typography>
          {note && <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note.content}</Typography>}
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button disabled={readOnly} onClick={() => open({ kind: active.kind, id: active.id })}>{t(`${active.kind}_edit`)}</Button>
            <Button disabled={readOnly} onClick={duplicate}>{t("duplicate")}</Button>
          </Stack>
        </>
      )}
      {!active && <Typography variant="body2" color="text.secondary">{t(selection.length ? "multi_inspector" : "inspector_empty")}</Typography>}
      <Divider />
      <Box component="details" onToggle={(event) => setNavigatorOpen(event.currentTarget.open)}>
        <summary>{t("entities")}</summary>
        {navigatorOpen && (
          <Stack spacing={1.25} sx={{ minWidth: 0, maxBlockSize: "min(45dvh, 25rem)", overflowY: "auto", pb: 1 }}>
            <TextField label={t("filter_entities")} value={filter} onChange={(event) => setFilter(event.target.value)} size="small" />
            {groups.map(({ kind, items }) => {
              const results = items.filter(({ name }) => name.toLowerCase().includes(query));
              return results.length > 0 && (
                <Stack key={kind} component="section" spacing={0.25}>
                  <Typography variant="overline">{t(`entity_groups.${kind}`)}</Typography>
                  {results.map(({ id, name }) => (
                    <Button key={entityKey(id)} aria-pressed={selection.some((item) => item.id === id && item.kind === kind)}
                      onClick={() => select({ id, kind })} color="inherit"
                      sx={{ justifyContent: "flex-start", textAlign: "start", px: 1, width: "100%" }}>
                      <bdi>{name}</bdi>
                    </Button>
                  ))}
                </Stack>
              );
            })}
          </Stack>
        )}
      </Box>
      {(content.enums.length > 0 || content.types.length > 0) && (
        <>
          <Divider />
          {(["enum", "type"] as const).map((kind) => (
            <Stack key={kind} spacing={0.5}>
              {(kind === "enum" ? content.enums : content.types).map((item) => (
                <Stack key={item.name} direction="row" sx={{ justifyContent: "space-between", minWidth: 0 }}>
                  <Button disabled={readOnly} sx={{ minWidth: 0 }} onClick={() => open({ kind, name: item.name })}><bdi>{item.name}</bdi></Button>
                  <IconButton color="error" disabled={readOnly} aria-label={t("remove_named", { name: item.name })}
                    onClick={() => confirmRemove([kind === "enum" ? { type: "enum.remove", name: item.name } : { type: "type.remove", name: item.name }], item.name)}>
                    <DeleteOutline fontSize="small" />
                  </IconButton>
                </Stack>
              ))}
            </Stack>
          ))}
        </>
      )}
    </InspectorBody>
  );
}
