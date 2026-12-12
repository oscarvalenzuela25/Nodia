import { FormControlLabel, TextField, Checkbox, type TextFieldProps } from "@mui/material";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";

type InputName<T extends FieldValues> = { control: Control<T>; name: FieldPath<T>; label: string };

export function FormInput<T extends FieldValues>({
  control, name, label, onValueChange, ...props
}: InputName<T> & Omit<TextFieldProps, "name" | "label" | "value" | "onChange"> & { onValueChange?: (value: string) => void }) {
  const { t } = useTranslation("editor");
  return (
    <Controller control={control} name={name} render={({ field: { ref, ...field }, fieldState }) => (
      <TextField {...props} {...field} inputRef={ref} label={label} fullWidth
        value={field.value ?? ""} error={fieldState.invalid}
        onChange={(event) => { field.onChange(event); onValueChange?.(event.target.value); }}
        helperText={fieldState.invalid ? t("invalid_field") : props.helperText} />
    )} />
  );
}

export function FormFlag<T extends FieldValues>({ control, name, label }: InputName<T>) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <FormControlLabel label={label} sx={{ minHeight: 44, m: 0 }} control={
        <Checkbox checked={Boolean(field.value)} onChange={(_, checked) => field.onChange(checked)}
          onBlur={field.onBlur} name={field.name} slotProps={{ input: { ref: field.ref } }} />
      } />
    )} />
  );
}
