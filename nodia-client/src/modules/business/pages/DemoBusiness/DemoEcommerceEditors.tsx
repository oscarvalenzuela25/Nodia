import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import { useId } from "react";
import type { FormEventHandler, ReactNode } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { demoStorefrontLimits } from "../../../../../../shared/ecommerce/demo-channel";
import BaseModal from "../../../../components/BaseModal";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { demoEcommerceDraftSchema, demoEcommerceProductDraftSchema } from "../../infrastructure/demoEcommerceSchema";
import type { DemoEcommerceDraft } from "../../infrastructure/demoEcommerceSchema";
import { EcommerceField } from "../BusinessDetail/components/EcommerceTab/EcommerceField";
import { focusEcommerceError } from "../BusinessDetail/components/EcommerceTab/formErrors";

const { name, description, locale } = demoEcommerceDraftSchema.shape;
const contentFields = z.strictObject({
  name: checkedText(name, "business:demo_ecommerce.name_error"),
  description: checkedText(description, "business:demo_ecommerce.intro_error"),
  locale,
});
type ContentFields = z.infer<typeof contentFields>;

const product = demoEcommerceProductDraftSchema.shape;
const option = product.options.element.shape;
function optionValues(text: string): string[] {
  return text.split(/\r?\n/u).map(value => value.trim()).filter(Boolean);
}

const productFields = z.strictObject({
  description: checkedText(product.description, "business:demo_ecommerce.summary_error"),
  category: z.string().refine(value => product.category.safeParse(value.trim() || null).success,
    "business:demo_ecommerce.category_error"),
  options: z.array(z.strictObject({
    name: checkedText(option.name, "business:demo_ecommerce.option_name_error"),
    valuesText: z.string().refine(value => option.values.safeParse(optionValues(value)).success,
      "business:demo_ecommerce.option_values_error"),
  })).max(demoStorefrontLimits.optionGroups),
  hidden: product.hidden,
}).superRefine(({ options }, context) => {
  const names = new Set<string>();
  options.forEach((group, index) => {
    const name = group.name.trim();
    if (names.has(name)) {
      context.addIssue({ code: "custom", path: ["options", index, "name"], message: "business:demo_ecommerce.option_name_duplicate" });
    }
    names.add(name);
  });
});
type ProductFields = z.infer<typeof productFields>;
type ProductDraft = DemoEcommerceDraft["products"][string];

function checkedText(schema: z.ZodType<string>, message: string) {
  return z.string().refine(value => schema.safeParse(value).success, message);
}

type EditorState = {
  saving: boolean;
  disabled: boolean;
  submitBlocked: boolean;
  error?: string;
  onClose: () => void;
};

function DraftModal({ title, formId, children, onSubmit, onClose, saving, disabled, submitBlocked, error }: EditorState & {
  title: string;
  formId: string;
  children: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  const { t } = useTranslation();

  return <BaseModal open title={title} size="md" onClose={onClose}
    showCloseButton={!saving} disableEscapeKeyDown={saving}
    actions={<>
      <Button onClick={onClose} disabled={saving}>{t("core:cancel")}</Button>
      <Button variant="contained" type="submit" form={formId} disabled={disabled || submitBlocked} loading={saving}>
        {t("business:demo_ecommerce.save")}
      </Button>
    </>}>
    <Stack component="form" id={formId} spacing={2} onSubmit={onSubmit} noValidate>
      {error && <Alert severity="error">{error}</Alert>}
      {children}
    </Stack>
  </BaseModal>;
}

export function DemoEcommerceContentEditor({ initial, onSave, ...state }: EditorState & {
  initial: ContentFields;
  onSave: (values: ContentFields) => void;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const form = useForm<ContentFields>({
    resolver: zodResolver(contentFields),
    mode: "onTouched",
    defaultValues: { name: initial.name, description: initial.description, locale: initial.locale },
  });
  const { disabled } = state;

  return <DraftModal {...state} title={t("demo_ecommerce.edit_content")} formId={id}
    onSubmit={form.handleSubmit(values => { if (!disabled && !state.submitBlocked) onSave(values); }, () => focusEcommerceError(id))}>
    <EcommerceField control={form.control} name="name" label={t("demo_ecommerce.name")} required disabled={disabled} />
    <EcommerceField control={form.control} name="description" label={t("demo_ecommerce.intro")} minRows={3} multiline disabled={disabled} />
    <Controller control={form.control} name="locale" render={({ field }) => (
      <SelectSingleInput label={t("demo_ecommerce.language")} value={field.value} required clearable={false}
        searchable={false} disabled={disabled} options={[
          { value: "es", label: t("demo_ecommerce.language_es") },
          { value: "en", label: t("demo_ecommerce.language_en") },
        ]} onChange={field.onChange} />
    )} />
  </DraftModal>;
}

export function DemoEcommerceProductEditor({ productName, initial, onSave, ...state }: EditorState & {
  productName: string;
  initial?: ProductDraft;
  onSave: (value: ProductDraft) => void;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const form = useForm<ProductFields>({
    resolver: zodResolver(productFields),
    mode: "onTouched",
    defaultValues: {
      description: initial?.description ?? "",
      category: initial?.category ?? "",
      hidden: initial?.hidden ?? false,
      options: initial?.options.map(({ name, values }) => ({ name, valuesText: values.join("\n") })) ?? [],
    },
  });
  const { fields, append, remove } = useFieldArray({ name: "options", control: form.control });
  const { disabled } = state;
  const submit = (values: ProductFields) => {
    if (disabled || state.submitBlocked) return;
    onSave({
      description: values.description,
      category: values.category.trim() || null,
      options: values.options.map(group => ({ name: group.name, values: optionValues(group.valuesText) })),
      hidden: values.hidden,
    });
  };
  const optionNameId = (index: number) => `${id}-option-${index}-name`;

  return <DraftModal {...state} title={t("demo_ecommerce.edit_product_named", { name: productName })} formId={id}
    onSubmit={form.handleSubmit(submit, () => focusEcommerceError(id))}>
    <Controller control={form.control} name="hidden" render={({ field }) => (
      <FormControlLabel label={t("demo_ecommerce.include_product")}
        control={<Checkbox checked={!field.value} onChange={(_, checked) => field.onChange(!checked)} disabled={disabled} />} />
    )} />
    <EcommerceField control={form.control} name="description" label={t("demo_ecommerce.summary")} minRows={2} multiline disabled={disabled} />
    <EcommerceField control={form.control} name="category" label={t("demo_ecommerce.category")} disabled={disabled} />
    {fields.map((field, index) => (
      <Stack key={field.id} component="fieldset" spacing={2}
        sx={{ m: 0, minWidth: 0, p: 2, border: 1, borderColor: "divider", borderRadius: 1 }}>
        <Typography component="legend" variant="subtitle2">{t("demo_ecommerce.option_number", { number: index + 1 })}</Typography>
        <EcommerceField control={form.control} name={`options.${index}.name`} id={optionNameId(index)}
          label={t("demo_ecommerce.option_name")} required disabled={disabled} />
        <EcommerceField control={form.control} name={`options.${index}.valuesText`} label={t("demo_ecommerce.option_values")}
          helperText={t("demo_ecommerce.option_values_help")} minRows={2} multiline required disabled={disabled} />
        <Button variant="outlined" disabled={disabled}
          aria-label={t("demo_ecommerce.remove_option_named", { number: index + 1 })}
          sx={{ alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 44 }} onClick={() => {
            remove(index);
            requestAnimationFrame(() => document.getElementById(`${id}-add-option`)?.focus());
          }}>{t("demo_ecommerce.remove_option")}</Button>
      </Stack>
    ))}
    <Box>
      <Button variant="outlined" id={`${id}-add-option`} disabled={disabled || fields.length >= demoStorefrontLimits.optionGroups}
        sx={{ width: { xs: "100%", sm: "auto" }, minHeight: 44 }} onClick={() => {
          append({ name: "", valuesText: "" }, { shouldFocus: false });
          requestAnimationFrame(() => document.getElementById(optionNameId(fields.length))?.focus());
        }}>{t("demo_ecommerce.add_option")}</Button>
    </Box>
  </DraftModal>;
}
