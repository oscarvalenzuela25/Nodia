import type { ComponentProps } from "react";
import { Controller } from "react-hook-form";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import TextInput from "../../../../../../components/inputs/TextInput";

type InputProps<T extends FieldValues> = Omit<ComponentProps<typeof TextInput>, "name" | "value" | "onChange" | "onBlur" | "error">
  & { control: Control<T>; name: FieldPath<T> };

export function EcommerceField<T extends FieldValues>({ control, name, helperText, ...props }: InputProps<T>) {
  const { t } = useTranslation(["business", "core"]);
  return (
    <Controller control={control} name={name} render={({ field, fieldState }) => (
      <TextInput
        {...props}
        name={field.name}
        value={String(field.value ?? "")}
        onChange={field.onChange}
        onBlur={field.onBlur}
        error={Boolean(fieldState.error)}
        helperText={fieldState.error ? t(fieldState.error.message ?? "business:ecommerce.invalid_input") : helperText}
      />
    )} />
  );
}
