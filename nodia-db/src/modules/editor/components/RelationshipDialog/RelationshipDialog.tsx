import { zodResolver } from "@hookform/resolvers/zod";
import ArrowUpwardOutlined from "@mui/icons-material/ArrowUpwardOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import { Button, MenuItem, Stack } from "@mui/material";
import { useMemo } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import { colorDraft } from "../EditorDialog/formSchema";
import type { DiagramDocument, DiagramRelationship, DiagramTable, RelationshipFields } from "../../../library/domain/document";
import { byKey, entityKey, unusedName } from "../../application/entityKeys";
import { createRelationship, type EditorCommand } from "../../domain/commands";
import { getDialect } from "../../domain/dialects";
import EditorDialog, { FormColor, FormInput } from "../EditorDialog";
import { AddEntityFormRow, EntityFormRow, EntityFormRows, RemoveEntityFormRow } from "../EditorDialog/EntityFormRows";
import { FormColumns } from "../EditorDialog/styles";

const cardinalities = ["one_to_one", "one_to_many", "many_to_one", "many_to_many"] as const;
const linkForm = z.object({
  name: z.string().trim().min(1).max(120),
  source: z.string().min(1), destination: z.string().min(1),
  cardinality: z.string().min(1), updateAction: z.string().min(1), deleteAction: z.string().min(1),
  pairs: z.array(z.object({ from: z.string().min(1), to: z.string().min(1) })).min(1),
});

interface RelationshipDialogProps {
  document: DiagramDocument;
  relationship?: DiagramRelationship;
  onClose(): void;
  commit(command: EditorCommand): boolean;
  error?: string;
}

export default function RelationshipDialog({ document, relationship, onClose, commit, error }: RelationshipDialogProps) {
  const { t } = useTranslation("editor");
  const { tables, relationships } = document.content;
  const dialect = getDialect(document.database);
  const initialSource = relationship ? tables.find((table) => table.id === relationship.startTableId) : tables[0];
  const initialDestination = relationship ? tables.find((table) => table.id === relationship.endTableId) : tables[1] ?? tables[0];
  const color = typeof relationship?.color === "string" ? relationship.color : "";
  const { control, handleSubmit, setValue, setError, setFocus } = useForm({
    mode: "onTouched", resolver: zodResolver(linkForm.extend({ color: colorDraft(color) })),
    defaultValues: {
      name: relationship?.name || unusedName("fk", relationships), color,
      source: initialSource ? entityKey(initialSource.id) : "",
      destination: initialDestination ? entityKey(initialDestination.id) : "",
      cardinality: relationship?.cardinality || "many_to_one",
      updateAction: relationship?.updateConstraint || "No action",
      deleteAction: relationship?.deleteConstraint || "No action",
      pairs: relationship?.fields.map((pair) => ({ from: entityKey(pair.startFieldId), to: entityKey(pair.endFieldId) }))
        ?? [{ from: "", to: "" }],
    },
  });
  const { fields, append, remove, move } = useFieldArray({ control, name: "pairs" });
  const [sourceKey, destinationKey] = useWatch({ control, name: ["source", "destination"] });
  const source = byKey(tables, sourceKey);
  const destination = byKey(tables, destinationKey);
  const fieldOptions = (table: DiagramTable | undefined) => table?.fields.length ? [
    <MenuItem key="placeholder" value=""><em>{t("select_field")}</em></MenuItem>,
    ...table.fields.map((item) => <MenuItem key={entityKey(item.id)} value={entityKey(item.id)}>{item.name}</MenuItem>),
  ] : [];
  const tableOptions = useMemo(() => tables.map((table) => (
    <MenuItem key={entityKey(table.id)} value={entityKey(table.id)}>{table.name}</MenuItem>
  )), [tables]);
  const sourceOptions = fieldOptions(source);
  const destinationOptions = fieldOptions(destination);

  function clearEndpoint(side: "from" | "to") {
    for (const index of fields.keys()) setValue(`pairs.${index}.${side}`, "");
  }

  return (
    <EditorDialog title={t(relationship ? "relationship_edit" : "relationship_add")} icon={<LinkOutlined />}
      onClose={onClose} error={error} wide onSubmit={(event) => { void handleSubmit((values) => {
        if (!source || !destination) return;
        const pairs: RelationshipFields[] = [];
        for (const [index, { from, to }] of values.pairs.entries()) {
          const left = byKey(source.fields, from);
          const right = byKey(destination.fields, to);
          if (!left || !right) {
            setError(`pairs.${index}.${left ? "to" : "from"}`, { type: "validate" }, { shouldFocus: true });
            return;
          }
          const existing = relationship?.fields.find(({ startFieldId, endFieldId }) =>
            startFieldId === left.id && endFieldId === right.id);
          pairs.push({ ...existing, startFieldId: left.id, endFieldId: right.id });
        }
        const [first, ...rest] = pairs;
        if (!first) return;
        const data = relationship ?? createRelationship(crypto.randomUUID(), source.id, destination.id, [first, ...rest]);
        if (commit({ type: "relationship.save", relationship: {
          ...data, name: values.name, color: values.color,
          startTableId: source.id, endTableId: destination.id, fields: [first, ...rest], cardinality: values.cardinality,
          updateConstraint: values.updateAction, deleteConstraint: values.deleteAction,
        } })) onClose();
      })(event); }}>
      <DialogSection title={t("relationship_tables")}>
        <FormInput control={control} name="name" label={t("name")} required />
        <FormColumns>
          <FormInput control={control} name="source" select label={t("source_table")}
            onValueChange={() => clearEndpoint("from")}>
            {tableOptions}
          </FormInput>
          <FormInput control={control} name="destination" select label={t("destination_table")}
            onValueChange={() => clearEndpoint("to")}>
            {tableOptions}
          </FormInput>
        </FormColumns>
      </DialogSection>
      <DialogSection title={t("field_pairs")}>
        <EntityFormRows>
          {fields.map((field, index) => (
            <EntityFormRow key={field.id} label={t("pair_number", { number: index + 1 })}>
              <FormColumns>
                <FormInput control={control} name={`pairs.${index}.from`} select label={t("source_field", { number: index + 1 })}>
                  {sourceOptions}
                </FormInput>
                <FormInput control={control} name={`pairs.${index}.to`} select label={t("destination_field", { number: index + 1 })}>
                  {destinationOptions}
                </FormInput>
              </FormColumns>
              {fields.length > 1 && <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
                <Button type="button" startIcon={<ArrowUpwardOutlined />} disabled={index === 0} onClick={() => {
                  setFocus(`pairs.${index}.from`);
                  move(index, index - 1);
                }}>{t("move_up")}</Button>
                <RemoveEntityFormRow label={t("remove_pair")} onRemove={() => remove(index)} />
              </Stack>}
            </EntityFormRow>
          ))}
          <AddEntityFormRow label={t("add_pair")} onAdd={() => append({ from: "", to: "" })} />
        </EntityFormRows>
      </DialogSection>
      <DialogSection title={t("relationship_rules")}>
        <FormColumns>
          <FormInput control={control} name="cardinality" select label={t("cardinality")}>
            {[...new Set([...cardinalities, ...(relationship?.cardinality ? [relationship.cardinality] : [])])].map((value) => (
              <MenuItem key={value} value={value}>{t(`cardinalities.${value}`, { defaultValue: value })}</MenuItem>
            ))}
          </FormInput>
          <FormInput control={control} name="updateAction" select label={t("on_update")}>
            {[...new Set([...dialect.updateActions, ...(relationship?.updateConstraint ? [relationship.updateConstraint] : [])])].map((value) => (
              <MenuItem key={value} value={value}>{t(`reference_actions.${value}`, { defaultValue: value })}</MenuItem>
            ))}
          </FormInput>
          <FormInput control={control} name="deleteAction" select label={t("on_delete")}>
            {[...new Set([...dialect.actions, ...(relationship?.deleteConstraint ? [relationship.deleteConstraint] : [])])].map((value) => (
              <MenuItem key={value} value={value}>{t(`reference_actions.${value}`, { defaultValue: value })}</MenuItem>
            ))}
          </FormInput>
        </FormColumns>
        <FormColor control={control} name="color" label={t("color")} />
      </DialogSection>
    </EditorDialog>
  );
}
