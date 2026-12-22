import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import PlaylistAddCheckOutlined from "@mui/icons-material/PlaylistAddCheckOutlined";
import { Alert, Button, Checkbox, Chip, FormControlLabel, IconButton, MenuItem, Stack, Tooltip, Typography } from "@mui/material";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialSelectField from "../../../../components/EditorialSelectField";
import EditorialTextField from "../../../../components/EditorialTextField";
import type { DiagramIndex, DiagramTable } from "../../../library/domain/document";
import InspectorPopover from "./InspectorPopover";
import { ConstraintEntry, EditorPopoverActions, EditorPopoverForm } from "./styles";
import type { StructureActions } from "./types";

function IndexProperties({ index, names, update, remove }: {
  index: DiagramIndex;
  names: readonly string[];
  update: (value: DiagramIndex) => boolean;
  remove: () => void;
}) {
  const { t } = useTranslation("editor");
  const [base] = useState(index);
  const [name, setName] = useState(index.name);
  const [columns, setColumns] = useState([...index.fields]);
  const [unique, setUnique] = useState(index.unique);
  const [error, setError] = useState("");
  const changed = name !== base.name || unique !== base.unique || columns.length !== base.fields.length
    || columns.some((column, position) => column !== base.fields[position]);
  const stale = base !== index;

  return (
    <EditorPopoverForm onSubmit={(event) => {
      event.preventDefault();
      if (columns.length && changed && !stale && !update({ ...index, name: name.trim(), fields: columns, unique })) {
        setError(t("errors.general"));
      }
    }}>
      <EditorialTextField label={t("name")} name="name" value={name} size="small"
        slotProps={{ htmlInput: { maxLength: 120 } }} onChange={(event) => setName(event.target.value)} />
      <EditorialSelectField label={t("columns")} name="columns" value={columns} size="small"
        slotProps={{ select: { multiple: true } }} helperText={t("column_order_hint")}
        onChange={(event) => setColumns(typeof event.target.value === "string" ? event.target.value.split(",") : event.target.value)}>
        {names.map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}
      </EditorialSelectField>
      <FormControlLabel label={t("unique")} control={
        <Checkbox checked={unique} name="unique" onChange={(_, checked) => setUnique(checked)} size="small" />
      } />
      {(stale || error) && <Alert severity="error">{stale ? t("errors.stale") : error}</Alert>}
      <EditorPopoverActions>
        <Button type="button" color="error" startIcon={<DeleteOutlined aria-hidden />} disabled={stale} onClick={remove}>
          {t("remove_constraint")}
        </Button>
        <Button type="submit" variant="contained" disabled={stale || !changed || !columns.length}>{t("apply")}</Button>
      </EditorPopoverActions>
    </EditorPopoverForm>
  );
}

export default function IndexStructure({ table, index, position, actions }: {
  table: DiagramTable;
  index: DiagramIndex;
  position: number;
  actions: StructureActions;
}) {
  const { t } = useTranslation("editor");
  const popupId = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const label = index.name || index.fields.join(", ") || t("index");
  const title = t("structure.index_settings", { name: label });
  const close = () => setAnchor(null);

  return (
    <ConstraintEntry>
      <Stack spacing={0.4} sx={{ minInlineSize: 0 }}>
        {(index.name || index.unique) && (
          <Typography component="div" variant="caption" sx={{ display: "flex", gap: 0.5, alignItems: "center", fontWeight: 650 }}>
            {index.unique && <Tooltip title={t("unique")}>
              <PlaylistAddCheckOutlined aria-label={t("unique")} fontSize="small" color="primary" />
            </Tooltip>}
            {index.name && <bdi>{index.name}</bdi>}
          </Typography>
        )}
        <Stack component="ul" direction="row" spacing={0.4} useFlexGap sx={{ flexWrap: "wrap", m: 0, p: 0, listStyle: "none" }}>
          {index.fields.map((name, field) => (
            <li key={name + ":" + field}><Chip size="small" label={<bdi>{name}</bdi>} /></li>
          ))}
        </Stack>
      </Stack>
      {!actions.readOnly && (
        <>
          <Tooltip title={title}>
            <IconButton type="button" size="small" aria-label={title}
              aria-haspopup="dialog" aria-expanded={Boolean(anchor)} aria-controls={anchor ? popupId : undefined}
              onClick={(event) => setAnchor(event.currentTarget)}>
              <MoreHoriz aria-hidden fontSize="small" />
            </IconButton>
          </Tooltip>
          {anchor && (
            <InspectorPopover id={popupId} anchor={anchor} title={title} close={close}>
              <IndexProperties index={index} names={table.fields.map(({ name }) => name)}
                update={(next) => {
                  const indices = table.indices.map((item, itemPosition) => itemPosition === position ? next : item);
                  const saved = actions.commit({ type: "table.patch", id: table.id, changes: { indices } });
                  if (saved) close();
                  return saved;
                }}
                remove={() => {
                  close();
                  actions.confirmRemove([{
                    type: "table.patch", id: table.id,
                    changes: { indices: table.indices.filter((_, itemPosition) => itemPosition !== position) },
                  }], label);
                }} />
            </InspectorPopover>
          )}
        </>
      )}
    </ConstraintEntry>
  );
}
