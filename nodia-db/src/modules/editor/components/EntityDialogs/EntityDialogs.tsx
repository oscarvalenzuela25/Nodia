import { zodResolver } from "@hookform/resolvers/zod";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import FormatListBulletedOutlined from "@mui/icons-material/FormatListBulletedOutlined";
import NoteAltOutlined from "@mui/icons-material/NoteAltOutlined";
import ScreenshotMonitorOutlined from "@mui/icons-material/ScreenshotMonitorOutlined";
import { Button, MenuItem } from "@mui/material";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import type {
  DiagramArea, DiagramDocument, DiagramEnum, DiagramNote, DiagramType,
} from "../../../library/domain/document";
import { unusedName } from "../../application/entityKeys";
import { placeDiagramEntity } from "../../domain/geometry";
import { createArea, createNote, type EditorCommand } from "../../domain/commands";
import { getDialect } from "../../domain/dialects";
import EditorDialog, { FormColor, FormInput } from "../EditorDialog";
import { colorDraft, schemaName } from "../EditorDialog/formSchema";
import { FormColumns } from "../EditorDialog/styles";

type Actions = { onClose: () => void; commit: (command: EditorCommand) => boolean; error?: string };
const dimension = z.string().refine((value) => Number.isFinite(Number(value)) && Number(value) >= 72 && Number(value) <= 10000);
const annotationForm = z.object({
  name: schemaName, content: z.string().max(20_000), width: dimension, height: dimension,
});

type AnnotationProps = Actions & { document: DiagramDocument } & (
  | { kind: "note"; item?: DiagramNote }
  | { kind: "area"; item?: DiagramArea }
);

export function AnnotationDialog(props: AnnotationProps) {
  const { document, kind, item, onClose, commit, error } = props;
  const { t } = useTranslation("editor");
  const defaultLabel = kind === "note"
    ? unusedName(t("note_name"), document.content.notes.map(({ title }) => ({ name: title })))
    : unusedName(t("area_name"), document.content.areas);
  const color = item?.color ?? "";
  const { control, handleSubmit } = useForm({
    mode: "onTouched", resolver: zodResolver(annotationForm.extend({ color: colorDraft(color) })), defaultValues: {
      name: props.kind === "note" ? props.item?.title ?? defaultLabel : props.item?.name ?? defaultLabel,
      content: props.kind === "note" ? props.item?.content ?? "" : "",
      color, width: String(item?.width ?? (kind === "note" ? 240 : 420)),
      height: String(item?.height ?? (kind === "note" ? 140 : 280)),
    },
  });
  return (
    <EditorDialog title={t(`${kind}_${item ? "edit" : "add"}`)}
      icon={kind === "note" ? <NoteAltOutlined /> : <ScreenshotMonitorOutlined />} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ name, content, color, width, height }) => {
        const geometry = { color, width: Number(width), height: Number(height) };
        if (props.kind === "note") {
          const note = props.item ?? createNote(crypto.randomUUID(), name, placeDiagramEntity(document, geometry.width, geometry.height));
          if (commit({ type: "note.save", note: { ...note, ...geometry, title: name, content } })) onClose();
          return;
        }
        const area = props.item ?? createArea(crypto.randomUUID(), name, placeDiagramEntity(document, geometry.width, geometry.height));
        if (commit({ type: "area.save", area: { ...area, ...geometry, name } })) onClose();
      })(event); }}>
      <DialogSection>
        <FormInput control={control} name="name" label={t(kind === "note" ? "title" : "name")} required />
        {kind === "note" && <FormInput control={control} name="content" label={t("note_text")} multiline minRows={4} />}
      </DialogSection>
      <DialogSection title={t("appearance")}>
        <FormColor control={control} name="color" label={t("color")} />
        <FormColumns>
          <FormInput control={control} name="width" label={t("width")} type="number" slotProps={{ htmlInput: { min: 72, max: 10000 } }} />
          <FormInput control={control} name="height" label={t("height")} type="number" slotProps={{ htmlInput: { min: 72, max: 10000 } }} />
        </FormColumns>
      </DialogSection>
    </EditorDialog>
  );
}

const enumForm = z.object({ name: schemaName, values: z.string().min(1).max(20_000) });

export function EnumDialog({ document, existing, onClose, commit, error }: Actions & {
  document: DiagramDocument; existing?: DiagramEnum;
}) {
  const { t } = useTranslation("editor");
  const { control, handleSubmit, setError } = useForm<z.infer<typeof enumForm>>({
    mode: "onTouched", resolver: zodResolver(enumForm), defaultValues: {
      name: existing?.name ?? unusedName("status", document.content.enums),
      values: existing?.values.join("\n") ?? "",
    },
  });
  return (
    <EditorDialog title={t(existing ? "enum_edit" : "enum_add")} icon={<FormatListBulletedOutlined />} onClose={onClose} error={error}
      onSubmit={(event) => { void handleSubmit(({ name, values }) => {
        const options = values.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
        if (!options.length || new Set(options).size !== options.length) {
          setError("values", { type: "validate" }, { shouldFocus: true });
          return;
        }
        if (commit({ type: "enum.save", value: { ...existing, name, values: options }, previousName: existing?.name })) onClose();
      })(event); }}>
      <DialogSection>
        <FormInput control={control} name="name" label={t("name")} required />
        <FormInput control={control} name="values" label={t("enum_values")} multiline minRows={4} helperText={t("one_per_line")} />
      </DialogSection>
    </EditorDialog>
  );
}

const typeForm = z.object({
  name: schemaName, kind: z.enum(["composite", "domain"]),
  baseType: z.string(), constraint: z.string().max(4096), domainDefault: z.string().max(4096),
  fields: z.array(z.object({ name: schemaName, type: schemaName, old: z.number() })),
});

export function TypeDialog({ document, existing, onClose, commit, error }: Actions & {
  document: DiagramDocument; existing?: DiagramType;
}) {
  const { t } = useTranslation("editor");
  const dialect = getDialect(document.database);
  const { control, handleSubmit, setError, formState } = useForm<z.infer<typeof typeForm>>({
    mode: "onTouched", resolver: zodResolver(typeForm), defaultValues: {
      name: existing?.name ?? unusedName("new_type", document.content.types),
      kind: existing?.kind === "domain" || existing?.type === "domain" ? "domain" : "composite",
      baseType: typeof existing?.baseType === "string" ? existing.baseType : dialect.defaultType,
      constraint: typeof existing?.check === "string" ? existing.check : "",
      domainDefault: String(existing?.default ?? ""),
      fields: (existing?.fields ?? []).map((field, old) => ({
        old, name: typeof field.name === "string" ? field.name : "",
        type: typeof field.type === "string" ? field.type : dialect.defaultType,
      })),
    },
  });
  const kind = useWatch({ control, name: "kind" });
  const { fields, append, remove } = useFieldArray({ control, name: "fields" });
  function save({ name, kind, baseType, constraint, domainDefault, fields }: z.infer<typeof typeForm>) {
    if (kind === "composite" && !fields.length) {
      setError("root.empty", { type: "validate" });
      return;
    }
    if (kind === "domain" && !baseType) {
      setError("baseType", { type: "validate" }, { shouldFocus: true });
      return;
    }
    const value: DiagramType = kind === "domain"
      ? { ...existing, name, kind, type: kind, baseType, check: constraint, fields: [], default: existing?.default !== undefined && String(existing.default) === domainDefault ? existing.default : domainDefault }
      : { ...existing, name, kind, type: kind,
        fields: fields.map(({ name, type, old }) => ({ ...existing?.fields[old], name, type })) };
    if (commit({ type: "type.save", value, previousName: existing?.name })) onClose();
  }
  return (
    <EditorDialog title={t(existing ? "type_edit" : "type_add")} icon={<CodeOutlined />} onClose={onClose}
      error={error ?? (formState.errors.root?.empty ? t("type_fields_required") : undefined)}
      onSubmit={(event) => { void handleSubmit(save)(event); }}>
      <DialogSection>
        <FormColumns>
          <FormInput control={control} name="name" label={t("name")} required />
          <FormInput control={control} name="kind" select label={t("type_kind")}>
            <MenuItem value="composite">{t("type_composite")}</MenuItem>
            {dialect.id === "postgresql" && <MenuItem value="domain">{t("type_domain")}</MenuItem>}
          </FormInput>
        </FormColumns>
      </DialogSection>
      {kind === "domain" ? (
        <DialogSection title={t("type_domain")}>
          <FormInput control={control} name="baseType" select label={t("data_type")}>
            {[...new Set([...dialect.types, ...(typeof existing?.baseType === "string" ? [existing.baseType] : [])])].map((type) => (
              <MenuItem key={type} value={type}>{type}</MenuItem>
            ))}
          </FormInput>
          <FormColumns>
            <FormInput control={control} name="constraint" label={t("check")} />
            <FormInput control={control} name="domainDefault" label={t("default_value")} />
          </FormColumns>
        </DialogSection>
      ) : (
        <>
          {fields.map((field, index) => (
            <DialogSection key={field.id}>
              <FormColumns>
                <FormInput control={control} name={`fields.${index}.name`} label={t("name")} />
                <FormInput control={control} name={`fields.${index}.type`} select label={t("data_type")}>
                  {[...new Set([...dialect.types, field.type])].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
                </FormInput>
              </FormColumns>
              <Button color="error" startIcon={<DeleteOutlined />} sx={{ minHeight: 44, justifySelf: "start" }}
                onClick={() => remove(index)}>{t("remove_field")}</Button>
            </DialogSection>
          ))}
          <Button variant="outlined" startIcon={<AddOutlined />} sx={{ minHeight: 44 }}
            onClick={() => append({ name: "", type: dialect.defaultType, old: -1 })}>{t("field_add")}</Button>
        </>
      )}
    </EditorDialog>
  );
}
