import { zodResolver } from "@hookform/resolvers/zod";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import { Typography } from "@mui/material";
import { useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import type { CustomType } from "../../application/customTypes";
import EditorDialog, { FormColor, FormInput } from "../EditorDialog";
import { AddEntityFormRow, EntityFormRow, EntityFormRows, RemoveEntityFormRow } from "../EditorDialog/EntityFormRows";
import { isColorDraft, schemaName } from "../EditorDialog/formSchema";
import { FormColumns } from "../EditorDialog/styles";

const catalogForm = z.object({ entries: z.array(z.object({
  type: schemaName, color: z.string(), originalIndex: z.number().optional(),
})).max(300) });

export default function CustomTypeDialog({ types, onClose, onSave, error }: {
  types: readonly CustomType[]; onClose: () => void; onSave: (entries: CustomType[]) => boolean; error?: string;
}) {
  const { t } = useTranslation("editor");
  const schema = catalogForm.superRefine(({ entries }, ctx) => {
    entries.forEach(({ color, originalIndex }, index) => {
      const original = originalIndex === undefined ? undefined : types[originalIndex]?.color;
      if (!isColorDraft(color, original)) ctx.addIssue({ code: "custom", path: ["entries", index, "color"] });
    });
  });
  const { control, handleSubmit, setError } = useForm({
    mode: "onTouched", resolver: zodResolver(schema),
    defaultValues: { entries: types.map((entry, originalIndex) => ({ ...entry, originalIndex })) },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "entries" });
  return (
    <EditorDialog title={t("catalog")} icon={<CodeOutlined />} onClose={onClose} error={error} onSubmit={(event) => {
      void handleSubmit(({ entries }) => {
        const seen = new Set<string>();
        for (const [index, entry] of entries.entries()) {
          const type = entry.type.toUpperCase();
          if (seen.has(type)) {
            setError(`entries.${index}.type`, { type: "custom", message: "errors.duplicate-name" }, { shouldFocus: true });
            return;
          }
          seen.add(type);
        }
        if (onSave(entries.map(({ type, color }) => ({ type, color })))) onClose();
      })(event);
    }}>
      <DialogSection>
        <EntityFormRows>
          {!fields.length && <Typography variant="body2" color="text.secondary">{t("catalog_empty")}</Typography>}
          {fields.map((item, index) => (
            <EntityFormRow key={item.id}>
              <FormColumns>
                <FormInput control={control} name={`entries.${index}.type`} label={t("data_type")} required />
                <FormColor control={control} name={`entries.${index}.color`} label={t("color")} />
              </FormColumns>
              <RemoveEntityFormRow label={t("remove")} onRemove={() => remove(index)} />
            </EntityFormRow>
          ))}
          <AddEntityFormRow label={t("custom_type_add")} onAdd={() => append({ type: "", color: "" })} />
        </EntityFormRows>
      </DialogSection>
    </EditorDialog>
  );
}
