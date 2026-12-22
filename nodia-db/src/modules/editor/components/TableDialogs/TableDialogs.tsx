import { zodResolver } from "@hookform/resolvers/zod";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CommentOutlined from "@mui/icons-material/CommentOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import ViewColumnOutlined from "@mui/icons-material/ViewColumnOutlined";
import VpnKeyOutlined from "@mui/icons-material/VpnKeyOutlined";
import { Box, Button, Chip, MenuItem, Typography } from "@mui/material";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import type { DiagramDocument, DiagramField, DiagramTable } from "../../../library/domain/document";
import { isControlCharacter } from "../../../library/domain/text";
import { entityKey, unusedName } from "../../application/entityKeys";
import { placeDiagramEntity } from "../../domain/geometry";
import { createField, createTableWithPrimaryKey, type EditorCommand } from "../../domain/commands";
import { baseDataType, canIncrement, getDialect } from "../../domain/dialects";
import { hasName } from "../../domain/schemaUtils";
import { isFieldSizeValid } from "../../domain/tables";
import EditorDialog, { FormColor, FormFlag, FormInput } from "../EditorDialog";
import { schemaName } from "../EditorDialog/formSchema";
import { FormColumns, FormFlags } from "../EditorDialog/styles";

type DialogActions = { onClose: () => void; commit: (command: EditorCommand) => boolean; error?: string };


const tableForm = z.object({
  name: schemaName, comment: z.string().max(20_000), color: z.string().max(64),
  collapsed: z.boolean(), locked: z.boolean(), hidden: z.boolean(),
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
      inherits: [...(table?.inherits ?? [])],
    },
  });
  const parents = document.content.tables.filter((item) => item.id !== table?.id);
  return (
    <EditorDialog title={t(table ? "table_edit" : "table_add")} icon={<TableChartOutlined />} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ inherits, ...values }) => {
        const changes = {
          ...values,
          ...(dialect.hasInheritance ? { inherits } : {}),
        };
        const command: EditorCommand = table
          ? { type: "table.patch", id: table.id, changes }
          : { type: "table.add", table: {
            ...createTableWithPrimaryKey(crypto.randomUUID(), values.name, placeDiagramEntity(document), crypto.randomUUID()),
            ...changes,
          } };
        if (commit(command)) onClose();
      })(event); }}>
      <DialogSection title={t("table_definition")}>
        <FormInput control={control} name="name" label={t("name")} required />
        <FormInput control={control} name="comment" label={t("comment")} multiline minRows={2} />
        {dialect.hasInheritance && parents.length > 0 && (
          <FormInput control={control} name="inherits" select label={t("inherits")} slotProps={{ select: { multiple: true } }}>
            {parents.map((item) => <MenuItem key={entityKey(item.id)} value={item.name}>{item.name}</MenuItem>)}
          </FormInput>
        )}
      </DialogSection>
      <DialogSection>
        <FormColor control={control} name="color" label={t("color")} />
        <FormFlags>
          <legend>{t("table_canvas_state")}</legend>
          <FormFlag control={control} name="collapsed" label={t("collapsed")} />
          <FormFlag control={control} name="locked" label={t("locked")} />
          <FormFlag control={control} name="hidden" label={t("hidden")} />
        </FormFlags>
      </DialogSection>
    </EditorDialog>
  );
}

const tableCommentForm = tableForm.pick({ comment: true });

export function TableCommentDialog({ table, onClose, commit, error }: DialogActions & { table: DiagramTable }) {
  const { t } = useTranslation("editor");
  const { control, handleSubmit } = useForm<z.infer<typeof tableCommentForm>>({
    mode: "onTouched", resolver: zodResolver(tableCommentForm), defaultValues: { comment: table.comment },
  });
  return (
    <EditorDialog title={t(table.comment ? "table_comment_edit" : "table_comment_add")}
      description={t("table_context", { name: table.name })} icon={<CommentOutlined />} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ comment }) => {
        if (commit({ type: "table.patch", id: table.id, changes: { comment } })) onClose();
      })(event); }}>
      <DialogSection>
        <FormInput control={control} name="comment" label={t("comment")} multiline minRows={4} />
      </DialogSection>
    </EditorDialog>
  );
}

const fieldForm = z.object({
  name: schemaName, type: schemaName, size: z.string().max(80), defaultValue: z.string().max(4_096),
  check: z.string().max(4_096), comment: z.string().max(20_000), values: z.string(),
  primary: z.boolean(), unique: z.boolean(), notNull: z.boolean(), increment: z.boolean(),
  array: z.boolean(), unsigned: z.boolean(),
});

function hasFieldOptions(type: string): boolean {
  return ["ENUM", "SET"].includes(baseDataType(type));
}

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
  const schema = fieldForm.extend({
    name: schemaName
      .refine((name) => name === field?.name || ![...name].some(isControlCharacter), "errors.invalid-name")
      .refine((name) => name === field?.name
        || !hasName(name, table.fields.filter(({ id }) => id !== field?.id)), "errors.duplicate-name"),
    size: fieldForm.shape.size.refine(
      (size) => size === String(field?.size ?? "") || isFieldSizeValid(document.database, size),
      "errors.invalid-size",
    ),
  }).refine(({ type, values }) => !hasFieldOptions(type) || values.length <= 20_000, {
    path: ["values"], message: "field_too_long",
  });
  const { control, handleSubmit } = useForm<z.infer<typeof fieldForm>>({
    mode: "onTouched", resolver: zodResolver(schema),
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
  const needsValues = hasFieldOptions(type);
  return (
    <EditorDialog title={t(field ? "field_edit" : "field_add")} description={t("table_context", { name: table.name })}
      icon={<ViewColumnOutlined />} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ defaultValue, array, unsigned, size, increment, values: options, ...values }) => {
        const changes = {
          ...values, default: field && String(field.default) === defaultValue ? field.default : defaultValue,
          ...(field?.size === undefined && !size ? {} : { size: field && String(field.size ?? "") === size ? field.size : size }),
          increment: canIncrement(document.database, values.type) && increment,
          ...(dialect.hasArrays ? { isArray: array } : {}),
          ...(hasFieldOptions(values.type) ? { values: options.split(/\r?\n/).filter(Boolean) } : {}),
          ...(dialect.hasUnsignedTypes ? { unsigned } : {}),
        };
        const next = field ?? createField(crypto.randomUUID(), values.name, values.type);
        const command: EditorCommand = field
          ? { type: "field.patch", tableId: table.id, fieldId: field.id, changes }
          : { type: "field.add", tableId: table.id, field: { ...next, ...changes } };
        if (commit(command)) onClose();
      })(event); }}>
      <DialogSection title={t("field_definition")}>
        <FormInput control={control} name="name" label={t("name")} required />
        <FormColumns>
          <FormInput control={control} name="type" select label={t("data_type")}>
            {types.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
          </FormInput>
          <FormInput control={control} name="size" label={t("size")}
            helperText={t(dialect.id === "transactsql" ? "field_size_hint_sql_server" : "field_size_hint")} />
        </FormColumns>
        {needsValues && (
          <FormInput control={control} name="values" label={t("enum_values")} multiline minRows={3} helperText={t("one_per_line")} />
        )}
      </DialogSection>
      <DialogSection>
        <FormFlags>
          <legend>{t("field_properties")}</legend>
          <FormFlag control={control} name="primary" label={t("primary")} />
          <FormFlag control={control} name="notNull" label={t("not_null")} />
          <FormFlag control={control} name="unique" label={t("unique")} />
          {canIncrement(document.database, type) && <FormFlag control={control} name="increment" label={t("increment")} />}
          {dialect.hasArrays && <FormFlag control={control} name="array" label={t("array")} />}
          {dialect.hasUnsignedTypes && <FormFlag control={control} name="unsigned" label={t("unsigned")} />}
        </FormFlags>
      </DialogSection>
      <DialogSection title={t("field_expressions")}>
        <FormColumns>
          <FormInput control={control} name="defaultValue" label={t("default_value")} />
          <FormInput control={control} name="check" label={t("check")} />
        </FormColumns>
        <FormInput control={control} name="comment" label={t("comment")} multiline minRows={2} />
      </DialogSection>
    </EditorDialog>
  );
}

const keyForm = z.object({
  entries: z.array(z.object({
    name: z.union([z.literal(""), schemaName]), kind: z.enum(["index", "unique_index", "unique_constraint"]),
    columns: z.array(z.string()).min(1), old: z.number(),
  })),
});

export function ConstraintDialog({ table, add, onClose, commit, error }: DialogActions & {
  table: DiagramTable;
  add?: "index" | "unique_constraint";
}) {
  const { t } = useTranslation("editor");
  const source = [...table.indices, ...(table.uniqueConstraints ?? [])];
  const { control, handleSubmit } = useForm<z.infer<typeof keyForm>>({
    mode: "onTouched", resolver: zodResolver(keyForm), defaultValues: {
      entries: add ? [{ kind: add, name: "", columns: [], old: -1 }] : source.map((item, old) => ({
        name: item.name, columns: [...item.fields], old,
        kind: old >= table.indices.length ? "unique_constraint" : item.unique === true ? "unique_index" : "index",
      })),
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "entries" });
  return (
    <EditorDialog title={t(add === "index" ? "index_add" : add === "unique_constraint" ? "unique_constraint_add" : "constraints")}
      description={t("table_context", { name: table.name })}
      icon={<VpnKeyOutlined />} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ entries }) => {
        const indices = entries.filter(({ kind }) => kind !== "unique_constraint")
          .map(({ name, kind, columns, old }) => ({ ...source[old], name, fields: columns, unique: kind === "unique_index" }));
        const uniqueConstraints = entries.filter(({ kind }) => kind === "unique_constraint")
          .map(({ name, columns, old }) => ({ ...source[old], name, fields: columns }));
        const changes = add === "index" ? { indices: [...table.indices, ...indices] }
          : add === "unique_constraint" ? { uniqueConstraints: [...(table.uniqueConstraints ?? []), ...uniqueConstraints] }
          : { indices, uniqueConstraints };
        if (commit({ type: "table.patch", id: table.id, changes })) onClose();
      })(event); }}>
      {fields.length === 0 && (
        <DialogSection>
          <Typography color="text.secondary" variant="body2">{t("structure.no_indexes")}</Typography>
        </DialogSection>
      )}
      {fields.map((item, index) => (
        <DialogSection key={item.id}>
          <FormColumns sx={add === "unique_constraint" ? { gridTemplateColumns: "minmax(0, 1fr)" } : undefined}>
            {add !== "unique_constraint" && (
              <FormInput control={control} name={`entries.${index}.kind`} select label={t("constraint_kind")}>
                <MenuItem value="index">{t("index")}</MenuItem>
                <MenuItem value="unique_index">{t("unique_index")}</MenuItem>
                {!add && <MenuItem value="unique_constraint">{t("unique_constraint")}</MenuItem>}
              </FormInput>
            )}
            <FormInput control={control} name={`entries.${index}.name`} label={t("name")} />
          </FormColumns>
          <FormInput control={control} name={`entries.${index}.columns`} select label={t("columns")}
            slotProps={{ select: {
              multiple: true,
              renderValue: (value) => Array.isArray(value) && (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                  {value.map((column: string) => (
                    <Chip key={column} label={column} size="small" sx={{ maxWidth: "100%" }} />
                  ))}
                </Box>
              ),
            } }} helperText={t("column_order_hint")}>
            {table.fields.map((field) => <MenuItem key={entityKey(field.id)} value={field.name}>{field.name}</MenuItem>)}
          </FormInput>
          {!add && (
            <Button color="error" startIcon={<DeleteOutlined />} sx={{ minHeight: 44, justifySelf: "start" }}
              onClick={() => remove(index)}>{t("remove_constraint")}</Button>
          )}
        </DialogSection>
      ))}
      {!add && (
        <Button variant="outlined" startIcon={<AddOutlined />} sx={{ minHeight: 44 }}
          onClick={() => append({ kind: "index", name: "", columns: [], old: -1 })}>{t("constraint_add")}</Button>
      )}
    </EditorDialog>
  );
}
