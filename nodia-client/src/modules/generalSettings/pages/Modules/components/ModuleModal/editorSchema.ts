import { z } from "zod";

export const editorSchema = z.object({
  key: z.string().trim().min(1),
  isActive: z.boolean(),
  icon: z.string().nullable(),
  nameTranslations: z.object({ es: z.string(), en: z.string() }),
});

export const moduleEditorSchema = editorSchema.extend({
  link: z.string().min(1),
  module_group_id: z.string().min(1),
  descriptionTranslations: z.object({ es: z.string().trim(), en: z.string().trim() }),
});

export type EditorValues = z.input<typeof editorSchema>;

export function editorTranslations(values: EditorValues) {
  return [{
    key: "key",
    es: values.nameTranslations.es.trim() || values.key,
    en: values.nameTranslations.en.trim() || values.key,
  }];
}
