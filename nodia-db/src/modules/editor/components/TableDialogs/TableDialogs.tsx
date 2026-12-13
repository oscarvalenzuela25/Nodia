import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Divider, ListItemText, MenuItem, Stack, Typography } from "@mui/material";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { DiagramDocument, DiagramField, DiagramTable } from "../../../library/domain/document";
import { entityKey, unusedName } from "../../application/entityKeys";
import { placeDiagramEntity } from "../../domain/geometry";
import { createField, createTable, type EditorCommand } from "../../domain/commands";
import { baseDataType, canIncrement, getDialect } from "../../domain/dialects";
import EditorDialog, { FormFlag, FormInput } from "../EditorDialog";
import { schemaName } from "../EditorDialog/formSchema";

type DialogActions = { onClose: () => void; commit: (command: EditorCommand) => boolean; error?: string };


const tableForm = z.object({
  name: schemaName, comment: z.string().max(20_000), color: z.string().max(64),
  collapsed: z.boolean(), locked: z.boolean(), hidden: z.boolean(),
  width: z.string().refine((value) => !value || (Number(value) >= 160 && Number(value) <= 640)),
  inherits: z.array(z.string()),
});

export function TableDialog({ document, table, onClose, commit, error }: DialogActions & {
  document: DiagramDocument; table?: DiagramTable;
}) {
  const { t } = useTranslation("editor");
  const dialect = getDialect(document.database);
  const { control, handleSubmit } = useForm<z.infer<typeof tableForm>>({
    mode: "onTouched", resolver: zodResolver(tableForm),
    defaultValues: {
      name: table?.name ?? unusedName("table", document.content.tables),
      comment: table?.comment ?? "", color: table?.color ?? "",
      collapsed: table?.collapsed === true, locked: table?.locked === true, hidden: table?.hidden === true,
      width: typeof table?.width === "number" ? String(table.width) : "",
      inherits: [...(table?.inherits ?? [])],
    },
  });
  const parents = document.content.tables.filter((item) => item.id !== table?.id);
  return (
    <EditorDialog title={t(table ? "table_edit" : "table_add")} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ width, inherits, ...values }) => {
        const changes = {
          ...values,
          ...(width ? { width: Number(width) } : table?.width !== undefined ? { width: 220 } : {}),
          ...(dialect.hasInheritance ? { inherits } : {}),
        };
        const item = table ?? createTable(crypto.randomUUID(), values.name, placeDiagramEntity(document, width ? Number(width) : undefined));
        const command: EditorCommand = table
          ? { type: "table.patch", id: table.id, changes }
          : { type: "table.add", table: { ...item, ...changes } };
        if (commit(command)) onClose();
      })(event); }}>
      <FormInput control={control} name="name" label={t("name")} required />
      <FormInput control={control} name="comment" label={t("comment")} multiline minRows={2} />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <FormInput control={control} name="color" label={t("color")} />
        <FormInput control={control} name="width" label={t("width")} type="number" helperText={t("table_width_hint")}
          slotProps={{ htmlInput: { min: 160, max: 640 } }} />
      </Stack>
      <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: "wrap" }}>
        <FormFlag control={control} name="collapsed" label={t("collapsed")} />
        <FormFlag control={control} name="locked" label={t("locked")} />
        <FormFlag control={control} name="hidden" label={t("hidden")} />
      </Stack>
      {dialect.hasInheritance && parents.length > 0 && (
        <FormInput control={control} name="inherits" select label={t("inherits")} slotProps={{ select: { multiple: true } }}>
          {parents.map((item) => <MenuItem key={entityKey(item.id)} value={item.name}>{item.name}</MenuItem>)}
        </FormInput>
      )}
    </EditorDialog>
  );
}

const fieldForm = z.object({
  name: schemaName, type: schemaName, size: z.string().max(80), defaultValue: z.string().max(4_096),
  check: z.string().max(4_096), comment: z.string().max(20_000), values: z.string().max(20_000),
  primary: z.boolean(), unique: z.boolean(), notNull: z.boolean(), increment: z.boolean(),
  array: z.boolean(), unsigned: z.boolean(),
});

export function FieldDialog({ document, table, field, customTypes, onClose, commit, error }: DialogActions & {
  document: DiagramDocument; table: DiagramTable; field?: DiagramField; customTypes: readonly string[];
}) {
  const { t } = useTranslation("editor");
  const dialect = getDialect(document.database);
  const types = [...new Set([
    ...dialect.types,
    ...document.content.enums.map(({ name }) => name),
    ...document.content.types.map(({ name }) => name),
    ...customTypes,
    ...(field ? [field.type] : []),
  ])];
  const { control, handleSubmit } = useForm<z.infer<typeof fieldForm>>({
    mode: "onTouched", resolver: zodResolver(fieldForm),
    defaultValues: {
      name: field?.name ?? unusedName(table.fields.length ? "field" : "id", table.fields),
      type: field?.type ?? dialect.defaultType,
      size: String(field?.size ?? ""), defaultValue: String(field?.default ?? ""),
      check: field?.check ?? "", comment: field?.comment ?? "", values: field?.values?.join("\n") ?? "",
      primary: field?.primary ?? false, unique: field?.unique ?? false, notNull: field?.notNull ?? false,
      increment: field?.increment ?? false, array: field?.isArray === true, unsigned: field?.unsigned === true,
    },
  });
  const type = useWatch({ control, name: "type" });
  const needsValues = ["ENUM", "SET"].includes(baseDataType(type));
  return (
    <EditorDialog title={t(field ? "field_edit" : "field_add")} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ defaultValue, array, unsigned, size, increment, values: options, ...values }) => {
        const changes = {
          ...values, default: field && String(field.default) === defaultValue ? field.default : defaultValue,
          ...(field?.size === undefined && !size ? {} : { size: field && String(field.size ?? "") === size ? field.size : size }),
          increment: canIncrement(document.database, values.type) && increment,
          ...(dialect.hasArrays ? { isArray: array } : {}),
          ...(["ENUM", "SET"].includes(baseDataType(values.type)) ? { values: options.split(/\r?\n/).filter(Boolean) } : {}),
          ...(dialect.hasUnsignedTypes ? { unsigned } : {}),
        };
        const next = field ?? createField(crypto.randomUUID(), values.name, values.type);
        const command: EditorCommand = field
          ? { type: "field.patch", tableId: table.id, fieldId: field.id, changes }
          : { type: "field.add", tableId: table.id, field: { ...next, ...changes } };
        if (commit(command)) onClose();
      })(event); }}>
      <FormInput control={control} name="name" label={t("name")} required />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
        <FormInput control={control} name="type" select label={t("data_type")}>
          {types.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
        </FormInput>
        <FormInput control={control} name="size" label={t("size")} />
      </Stack>
      <FormInput control={control} name="defaultValue" label={t("default_value")} />
      {needsValues && <FormInput control={control} name="values" label={t("enum_values")} multiline minRows={3} helperText={t("one_per_line")} />}
      <FormInput control={control} name="check" label={t("check")} />
      <FormInput control={control} name="comment" label={t("comment")} multiline minRows={2} />
      <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: "wrap" }}>
        <FormFlag control={control} name="primary" label={t("primary")} />
        <FormFlag control={control} name="notNull" label={t("not_null")} />
        <FormFlag control={control} name="unique" label={t("unique")} />
        {canIncrement(document.database, type) && <FormFlag control={control} name="increment" label={t("increment")} />}
        {dialect.hasArrays && <FormFlag control={control} name="array" label={t("array")} />}
        {dialect.hasUnsignedTypes && <FormFlag control={control} name="unsigned" label={t("unsigned")} />}
      </Stack>
    </EditorDialog>
  );
}

const keyForm = z.object({
  entries: z.array(z.object({
    name: z.union([z.literal(""), schemaName]), kind: z.enum(["index", "unique_index", "unique_constraint"]),
    columns: z.array(z.string()).min(1), old: z.number(),
  })),
});

export function ConstraintDialog({ table, onClose, commit, error }: DialogActions & { table: DiagramTable }) {
  const { t } = useTranslation("editor");
  const source = [...table.indices, ...(table.uniqueConstraints ?? [])];
  const { control, handleSubmit } = useForm<z.infer<typeof keyForm>>({
    mode: "onTouched", resolver: zodResolver(keyForm), defaultValues: {
      entries: source.map((item, old) => ({
        name: item.name, columns: [...item.fields], old,
        kind: old >= table.indices.length ? "unique_constraint" : item.unique === true ? "unique_index" : "index",
      })),
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "entries" });
  return (
    <EditorDialog title={t("constraints")} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ entries }) => {
        const indices = entries.filter(({ kind }) => kind !== "unique_constraint")
          .map(({ name, kind, columns, old }) => ({ ...source[old], name, fields: columns, unique: kind === "unique_index" }));
        const uniqueConstraints = entries.filter(({ kind }) => kind === "unique_constraint")
          .map(({ name, columns, old }) => ({ ...source[old], name, fields: columns }));
        if (commit({ type: "table.patch", id: table.id, changes: { indices, uniqueConstraints } })) onClose();
      })(event); }}>
      {fields.length === 0 && <Typography color="text.secondary">{t("constraints_empty")}</Typography>}
      {fields.map((item, index) => (
        <Stack key={item.id} spacing={1.5}>
          {index > 0 && <Divider />}
          <FormInput control={control} name={`entries.${index}.kind`} select label={t("constraint_kind")}>
            <MenuItem value="index">{t("index")}</MenuItem>
            <MenuItem value="unique_index">{t("unique_index")}</MenuItem>
            <MenuItem value="unique_constraint">{t("unique_constraint")}</MenuItem>
          </FormInput>
          <FormInput control={control} name={`entries.${index}.name`} label={t("name")} />
          <FormInput control={control} name={`entries.${index}.columns`} select label={t("columns")}
            slotProps={{ select: { multiple: true } }} helperText={t("column_order_hint")}>
            {table.fields.map((field) => <MenuItem key={entityKey(field.id)} value={field.name}><ListItemText primary={field.name} /></MenuItem>)}
          </FormInput>
          <Button color="error" sx={{ minHeight: 44, alignSelf: "flex-start" }} onClick={() => remove(index)}>{t("remove_constraint")}</Button>
        </Stack>
      ))}
      <Button variant="outlined" sx={{ minHeight: 44 }}
        onClick={() => append({ kind: "index", name: "", columns: [], old: -1 })}>{t("constraint_add")}</Button>
    </EditorDialog>
  );
}
