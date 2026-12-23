import { zodResolver } from "@hookform/resolvers/zod";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CodeOutlined from "@mui/icons-material/CodeOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import { Button, Typography } from "@mui/material";
import { useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import type { CustomType } from "../../application/customTypes";
import EditorDialog, { FormColor, FormInput } from "../EditorDialog";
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
            setError(`entries.${index}.type`, { type: "validate" }, { shouldFocus: true });
            return;
          }
          seen.add(type);
        }
        if (onSave(entries.map(({ type, color }) => ({ type, color })))) onClose();
      })(event);
    }}>
      {fields.length === 0 && (
        <DialogSection>
          <Typography variant="body2" color="text.secondary">{t("catalog_empty")}</Typography>
        </DialogSection>
      )}
      {fields.map((item, index) => (
        <DialogSection key={item.id}>
          <FormColumns>
            <FormInput control={control} name={`entries.${index}.type`} label={t("data_type")} required />
            <FormColor control={control} name={`entries.${index}.color`} label={t("color")} />
          </FormColumns>
          <Button color="error" startIcon={<DeleteOutlined />} onClick={() => remove(index)}
            sx={{ minHeight: 44, justifySelf: "start" }}>{t("remove")}</Button>
        </DialogSection>
      ))}
      <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => append({ type: "", color: "" })}
        sx={{ minHeight: 44 }}>{t("custom_type_add")}</Button>
    </EditorDialog>
  );
}
