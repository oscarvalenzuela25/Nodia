import { zodResolver } from "@hookform/resolvers/zod";
import AddOutlined from "@mui/icons-material/AddOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import ViewCompactOutlined from "@mui/icons-material/ViewCompactOutlined";
import { Alert, Box, Button, Divider, MenuItem, Stack } from "@mui/material";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import type { DiagramDocument, DiagramTable, DiagramView, LegacyJsonValue } from "../../../library/domain/document";
import { byKey, entityKey, unusedName } from "../../application/entityKeys";
import { placeDiagramEntity } from "../../domain/geometry";
import { createView, type EditorCommand } from "../../domain/commands";
import { getDialect } from "../../domain/dialects";
import { buildViewQuery, conditionOperators, joinTypes, type ViewColumn, type ViewCondition, type ViewJoin } from "../../domain/views";
import EditorDialog, { FormFlag, FormInput } from "../EditorDialog";
import { schemaName } from "../EditorDialog/formSchema";
import { FormColumns } from "../EditorDialog/styles";

const select = z.string().min(1);
const form = z.object({
  name: schemaName, base: select, materialized: z.boolean(),
  joins: z.array(z.object({ table: select, kind: z.enum(joinTypes), left: select, right: select, old: z.number() })),
  columns: z.array(z.object({ field: select, alias: z.string().max(120), old: z.number() })),
  conditions: z.array(z.object({
    field: select, connector: z.enum(["AND", "OR"]), operator: z.enum(conditionOperators),
    value: z.string().max(4096), old: z.number(),
  })),
});
type ViewForm = z.infer<typeof form>;

function tableKey(value: LegacyJsonValue | undefined) {
  return typeof value === "string" || typeof value === "number" ? entityKey(value) : "";
}
function fieldKey(table: LegacyJsonValue | undefined, field: LegacyJsonValue | undefined) {
  return JSON.stringify([tableKey(table), tableKey(field)]);
}
function fieldOptions(tables: readonly DiagramTable[]) {
  return tables.flatMap((table) => table.fields.map((field) => ({
    key: fieldKey(table.id, field.id), name: table.name + "." + field.name, tableId: table.id, fieldId: field.id,
  })));
}
function valueText(value: LegacyJsonValue | undefined) {
  return Array.isArray(value) ? value.map(String).join(", ") : value === undefined || value === null ? "" : String(value);
}

interface ViewDialogProps {
  document: DiagramDocument;
  existing?: DiagramView;
  onClose(): void;
  commit(command: EditorCommand): boolean;
  error?: string;
}

export default function ViewDialog({ document, existing, onClose, commit, error }: ViewDialogProps) {
  const { t } = useTranslation("editor");
  const { tables } = document.content;
  const dialect = getDialect(document.database);
  const { control, handleSubmit, formState, setError } = useForm<ViewForm>({
    mode: "onTouched", resolver: zodResolver(form), defaultValues: {
      name: existing?.name ?? unusedName("new_view", document.content.views),
      base: existing?.baseTableId != null ? entityKey(existing.baseTableId) : tables[0] ? entityKey(tables[0].id) : "",
      materialized: existing?.materialized === true,
      joins: (existing?.joins ?? []).map((item, old) => {
        const join = item as ViewJoin;
        return { old, table: tableKey(join.tableId), kind: joinTypes.includes(join.type) ? join.type : "INNER",
          left: join.on ? fieldKey(join.on.leftTableId, join.on.leftFieldId) : "",
          right: join.on ? fieldKey(join.tableId, join.on.rightFieldId) : "" };
      }),
      columns: (existing?.columns ?? []).map((item, old) => ({
        old, field: fieldKey(item.tableId, item.fieldId), alias: typeof item.alias === "string" ? item.alias : "",
      })),
      conditions: (existing?.conditions ?? []).map((item, old) => {
        const condition = item as ViewCondition;
        return { old, field: fieldKey(condition.tableId, condition.fieldId),
          connector: condition.connector === "OR" ? "OR" : "AND",
          operator: conditionOperators.includes(condition.operator) ? condition.operator : "=",
          value: valueText(condition.value) };
      }),
    },
  });
  const joins = useFieldArray({ control, name: "joins" });
  const columns = useFieldArray({ control, name: "columns" });
  const conditions = useFieldArray({ control, name: "conditions" });
  const draft = useWatch({ control });
  const endpoints = fieldOptions(tables);

  function build(values: ViewForm, allocate: boolean): DiagramView | null {
    const base = byKey(tables, values.base);
    if (!base) return null;
    const id = (previous: LegacyJsonValue | undefined, index: number) => (
      typeof previous === "number" || typeof previous === "string" ? previous : allocate ? crypto.randomUUID() : "preview_" + index
    );
    const refs = new Map(endpoints.map((option) => [option.key, option]));
    const data = existing ?? createView(
      allocate ? crypto.randomUUID() : "preview", values.name, allocate ? placeDiagramEntity(document, 220, 104) : { x: 0, y: 0 },
    );
    const nextJoins: ViewJoin[] = [];
    for (const [index, item] of values.joins.entries()) {
      const table = byKey(tables, item.table);
      const left = refs.get(item.left);
      const right = refs.get(item.right);
      if (!table || !left || !right || right.tableId !== table.id) return null;
      const previous = existing?.joins[item.old] as ViewJoin | undefined;
      nextJoins.push({ ...previous, id: id(previous?.id, index), tableId: table.id, type: item.kind,
        on: { ...previous?.on, leftTableId: left.tableId, leftFieldId: left.fieldId, rightFieldId: right.fieldId } });
    }
    const nextColumns: ViewColumn[] = [];
    for (const [index, item] of values.columns.entries()) {
      const endpoint = refs.get(item.field);
      if (!endpoint) return null;
      const previous = existing?.columns[item.old] as ViewColumn | undefined;
      nextColumns.push({ ...previous, id: id(previous?.id, index), tableId: endpoint.tableId, fieldId: endpoint.fieldId, alias: item.alias });
    }
    const nextConditions: ViewCondition[] = [];
    for (const [index, item] of values.conditions.entries()) {
      const endpoint = refs.get(item.field);
      if (!endpoint) return null;
      const previous = existing?.conditions[item.old] as ViewCondition | undefined;
      const previousValue = previous?.value;
      const value = previousValue !== undefined && valueText(previousValue) === item.value ? previousValue
        : item.operator === "IN" ? item.value.split(",").map((part) => part.trim()).filter(Boolean) : item.value;
      nextConditions.push({ ...previous, id: id(previous?.id, index), tableId: endpoint.tableId, fieldId: endpoint.fieldId,
        connector: item.connector, operator: item.operator, value });
    }
    return {
      ...data, name: values.name, baseTableId: base.id,
      joins: nextJoins, columns: nextColumns, conditions: nextConditions,
      ...(dialect.hasMaterializedViews ? { materialized: values.materialized } : {}),
    };
  }
  const parsed = form.safeParse(draft);
  const sample = parsed.success ? build(parsed.data, false) : null;
  const preview = sample ? buildViewQuery(sample, tables, dialect.id) : null;
  const inScope = new Set([draft.base, ...(draft.joins ?? []).map((join) => join?.table)]);
  const available = endpoints.filter(({ tableId }) => inScope.has(entityKey(tableId)));
  const options = (items: typeof endpoints) => items.length ? [
    <MenuItem key="" value=""><em>{t("select_field")}</em></MenuItem>,
    ...items.map(({ key, name }) => <MenuItem key={key} value={key}>{name}</MenuItem>),
  ] : [];

  return (
    <EditorDialog title={t(existing ? "view_edit" : "view_add")} icon={<ViewCompactOutlined />} onClose={onClose}
      error={error ?? (formState.errors.root?.incomplete ? t("view_incomplete") : undefined)} wide
      onSubmit={(event) => { void handleSubmit((values) => {
        const next = build(values, true);
        if (!next || buildViewQuery(next, tables, dialect.id).issues.length > 0) {
          setError("root.incomplete", { type: "validate" });
          return;
        }
        if (commit({ type: "view.save", view: next })) onClose();
      })(event); }}>
      <DialogSection>
        <FormColumns>
          <FormInput control={control} name="name" label={t("name")} required />
          <FormInput control={control} name="base" select label={t("base_table")}>
            <MenuItem value=""><em>{t("select_table")}</em></MenuItem>
            {tables.map((table) => <MenuItem key={entityKey(table.id)} value={entityKey(table.id)}>{table.name}</MenuItem>)}
          </FormInput>
        </FormColumns>
        {dialect.hasMaterializedViews && <FormFlag control={control} name="materialized" label={t("materialized")} />}
      </DialogSection>
      <DialogSection title={t("joins")}>
        {joins.fields.map((item, index) => {
          const row = draft.joins?.[index];
          const leftScope = new Set([draft.base, ...(draft.joins ?? []).slice(0, index).map((join) => join?.table)]);
          return (
            <Stack spacing={1} key={item.id}>
              {index > 0 && <Divider />}
              <FormColumns>
                <FormInput control={control} name={`joins.${index}.table`} select label={t("join_table")}>
                  <MenuItem value=""><em>{t("select_table")}</em></MenuItem>
                  {tables.map((table) => <MenuItem key={entityKey(table.id)} value={entityKey(table.id)}
                    disabled={leftScope.has(entityKey(table.id))}>{table.name}</MenuItem>)}
                </FormInput>
                <FormInput control={control} name={`joins.${index}.kind`} select label={t("join_kind")}>
                  {joinTypes.map((kind) => <MenuItem key={kind} value={kind}
                    disabled={kind === "FULL" && (dialect.id === "mysql" || dialect.id === "mariadb")}>{kind}</MenuItem>)}
                </FormInput>
              </FormColumns>
              <FormColumns>
                <FormInput control={control} name={`joins.${index}.left`} select label={t("join_left")}>
                  {options(endpoints.filter(({ tableId, key }) => leftScope.has(entityKey(tableId)) || key === row?.left))}
                </FormInput>
                <FormInput control={control} name={`joins.${index}.right`} select label={t("join_right")}>
                  {options(endpoints.filter(({ tableId, key }) => entityKey(tableId) === row?.table || key === row?.right))}
                </FormInput>
              </FormColumns>
              <Button color="error" startIcon={<DeleteOutlined />} sx={{ minHeight: 44, alignSelf: "flex-start" }}
                onClick={() => joins.remove(index)}>{t("remove_join")}</Button>
            </Stack>
          );
        })}
        <Button variant="outlined" startIcon={<AddOutlined />} sx={{ minHeight: 44, justifySelf: "start" }}
          onClick={() => joins.append({ old: -1, table: "", kind: "INNER", left: "", right: "" })}>{t("add_join")}</Button>
      </DialogSection>
      <DialogSection title={t("columns")}>
        {columns.fields.map((item, index) => (
          <Stack spacing={1} key={item.id}>
            {index > 0 && <Divider />}
            <FormColumns>
              <FormInput control={control} name={`columns.${index}.field`} select label={t("column")}>
                {options(endpoints.filter(({ tableId, key }) => inScope.has(entityKey(tableId)) || key === draft.columns?.[index]?.field))}
              </FormInput>
              <FormInput control={control} name={`columns.${index}.alias`} label={t("alias")} />
            </FormColumns>
            <Button color="error" startIcon={<DeleteOutlined />} sx={{ minHeight: 44, alignSelf: "flex-start" }}
              onClick={() => columns.remove(index)}>{t("remove_column")}</Button>
          </Stack>
        ))}
        <Button variant="outlined" startIcon={<AddOutlined />} sx={{ minHeight: 44, justifySelf: "start" }} disabled={!available.length}
          onClick={() => columns.append({ old: -1, field: "", alias: "" })}>{t("add_column")}</Button>
      </DialogSection>
      <DialogSection title={t("conditions")}>
        {conditions.fields.map((item, index) => (
          <Stack spacing={1} key={item.id}>
            {index > 0 && <Divider />}
            <FormColumns>
              {index > 0 && <FormInput control={control} name={`conditions.${index}.connector`} select label={t("connector")}>
                <MenuItem value="AND">AND</MenuItem><MenuItem value="OR">OR</MenuItem>
              </FormInput>}
              <FormInput control={control} name={`conditions.${index}.field`} select label={t("column")}>
                {options(endpoints.filter(({ tableId, key }) => inScope.has(entityKey(tableId)) || key === draft.conditions?.[index]?.field))}
              </FormInput>
              <FormInput control={control} name={`conditions.${index}.operator`} select label={t("operator")}>
                {conditionOperators.map((operator) => <MenuItem key={operator} value={operator}>{operator}</MenuItem>)}
              </FormInput>
            </FormColumns>
            {!draft.conditions?.[index]?.operator?.startsWith("IS ") && (
              <FormInput control={control} name={`conditions.${index}.value`} label={t("condition_value")}
                helperText={draft.conditions?.[index]?.operator === "IN" ? t("comma_separated") : undefined} />
            )}
            <Button color="error" startIcon={<DeleteOutlined />} sx={{ minHeight: 44, alignSelf: "flex-start" }}
              onClick={() => conditions.remove(index)}>{t("remove_condition")}</Button>
          </Stack>
        ))}
        <Button variant="outlined" startIcon={<AddOutlined />} sx={{ minHeight: 44, justifySelf: "start" }} disabled={!available.length}
          onClick={() => conditions.append({ old: -1, field: "", connector: "AND", operator: "=", value: "" })}>{t("add_condition")}</Button>
      </DialogSection>
      <DialogSection title={t("query_preview")}>
        {preview?.sql ? (
          <Box component="pre" dir="ltr" sx={{ m: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", p: 1.5, bgcolor: "action.hover", borderRadius: 1 }}>
            {preview.sql}
          </Box>
        ) : <Alert severity="info">{t("view_incomplete")}</Alert>}
      </DialogSection>
    </EditorDialog>
  );
}
