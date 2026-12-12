import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Divider, Stack } from "@mui/material";
import { useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { CustomType } from "../../application/customTypes";
import EditorDialog, { FormInput } from "../EditorDialog";
import { schemaName } from "../EditorDialog/formSchema";

const catalogForm = z.object({ entries: z.array(z.object({
  type: schemaName, color: z.string().trim().max(64),
})).max(300) });

export default function CustomTypeDialog({ types, onClose, onSave, error }: {
  types: readonly CustomType[]; onClose: () => void; onSave: (entries: CustomType[]) => boolean; error?: string;
}) {
  const { t } = useTranslation("editor");
  const { control, handleSubmit, setError } = useForm<z.infer<typeof catalogForm>>({
    mode: "onTouched", resolver: zodResolver(catalogForm), defaultValues: { entries: [...types] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "entries" });
  return (
    <EditorDialog title={t("catalog")} onClose={onClose} error={error} onSubmit={(event) => {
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
        if (onSave(entries)) onClose();
      })(event);
    }}>
      {fields.map((item, index) => <Stack key={item.id} spacing={1.5}>
        {index > 0 && <Divider />}
        <FormInput control={control} name={`entries.${index}.type`} label={t("data_type")} required />
        <FormInput control={control} name={`entries.${index}.color`} label={t("color")} />
        <Button color="error" onClick={() => remove(index)} sx={{ minHeight: 44, alignSelf: "flex-start" }}>{t("remove")}</Button>
      </Stack>)}
      <Button variant="outlined" onClick={() => append({ type: "", color: "" })} sx={{ minHeight: 44 }}>{t("custom_type_add")}</Button>
    </EditorDialog>
  );
}
