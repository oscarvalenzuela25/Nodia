import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import { Alert, Button, Checkbox, FormControlLabel } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialTextField from "../../../../components/EditorialTextField";
import type { DiagramField } from "../../../library/domain/document";
import { canIncrement, getDialect } from "../../domain/dialects";
import type { FieldChanges } from "../../domain/commands";
import { EditorPopoverActions, EditorPopoverFlags, EditorPopoverForm } from "./styles";

export default function FieldProperties({ field, database, update, edit, remove }: {
  field: DiagramField;
  database: string;
  update: (value: FieldChanges) => boolean;
  edit: () => void;
  remove: () => void;
}) {
  const { t } = useTranslation("editor");
  const [base] = useState(field);
  const [defaultValue, setDefaultValue] = useState(String(base.default));
  const [check, setCheck] = useState(base.check);
  const [comment, setComment] = useState(base.comment);
  const [unique, setUnique] = useState(base.unique);
  const [increment, setIncrement] = useState(base.increment);
  const [array, setArray] = useState(base.isArray === true);
  const [error, setError] = useState("");
  const incrementAvailable = canIncrement(database, field.type);
  const arraysAvailable = getDialect(database).hasArrays;
  const changed = defaultValue !== String(base.default) || check !== base.check || comment !== base.comment
    || unique !== base.unique || increment !== base.increment || array !== (base.isArray === true);
  const stale = field !== base;

  return (
    <EditorPopoverForm onSubmit={(event) => {
      event.preventDefault();
      if (!changed || stale) return;
      if (!update({
        ...(defaultValue !== String(base.default) ? { default: defaultValue } : {}),
        ...(check !== base.check ? { check } : {}),
        ...(comment !== base.comment ? { comment } : {}),
        ...(unique !== base.unique ? { unique } : {}),
        ...(increment !== base.increment ? { increment } : {}),
        ...(array !== (base.isArray === true) ? { isArray: array } : {}),
      })) setError(t("errors.general"));
    }}>
      <EditorialTextField size="small" label={t("default_value")} value={defaultValue} name="defaultValue"
        slotProps={{ htmlInput: { maxLength: 4_096 } }}
        onChange={(event) => setDefaultValue(event.target.value)} />
      <EditorialTextField size="small" label={t("check")} value={check} name="check"
        helperText={t("structure.check_hint")} slotProps={{ htmlInput: { maxLength: 4_096 } }}
        onChange={(event) => setCheck(event.target.value)} />
      <EditorPopoverFlags>
        <FormControlLabel label={t("unique")} control={
          <Checkbox checked={unique} name="unique" onChange={(_, checked) => setUnique(checked)} size="small" />
        } />
        {(incrementAvailable || base.increment) && (
          <FormControlLabel label={t("increment")} control={
            <Checkbox checked={increment} name="increment" onChange={(_, checked) => setIncrement(checked)} size="small" />
          } />
        )}
        {arraysAvailable && (
          <FormControlLabel label={t("array")} control={
            <Checkbox checked={array} name="array" onChange={(_, checked) => setArray(checked)} size="small" />
          } />
        )}
      </EditorPopoverFlags>
      <EditorialTextField size="small" label={t("comment")} name="comment" value={comment} multiline minRows={2} maxRows={6}
        slotProps={{ htmlInput: { maxLength: 20_000 } }}
        onChange={(event) => setComment(event.target.value)} />
      {(stale || error) && <Alert severity="error">{stale ? t("errors.stale") : error}</Alert>}
      <EditorPopoverActions>
        <Button type="button" onClick={edit} startIcon={<EditOutlined aria-hidden />}>{t("field_edit")}</Button>
        <Button type="submit" variant="contained" disabled={!changed || stale}>{t("apply")}</Button>
      </EditorPopoverActions>
      <EditorPopoverActions data-secondary="">
        <Button type="button" color="error" onClick={remove} startIcon={<DeleteOutlined aria-hidden />}>{t("remove_field")}</Button>
      </EditorPopoverActions>
    </EditorPopoverForm>
  );
}
