import { Checkbox, InputAdornment, type TextFieldProps } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Controller, useController, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { nativeColor } from "./nativeColor";
import { ColorSwatch, EditorTextField, FlagLabel } from "./styles";

type InputName<T extends FieldValues> = { control: Control<T>; name: FieldPath<T>; label: string };

export function FormInput<T extends FieldValues>({
  control, name, label, onValueChange, ...props
}: InputName<T> & Omit<TextFieldProps, "name" | "label" | "value" | "onChange"> & { onValueChange?: (value: string) => void }) {
  const { t } = useTranslation("editor");
  return (
    <Controller control={control} name={name} render={({ field: { ref, ...field }, fieldState }) => (
      <EditorTextField size="small" {...props} {...field} inputRef={ref} label={label} fullWidth
        value={field.value ?? ""} error={fieldState.invalid}
        onChange={(event) => { field.onChange(event); onValueChange?.(event.target.value); }}
        helperText={fieldState.invalid ? t("invalid_field") : props.helperText} />
    )} />
  );
}

export function FormColor<T extends FieldValues>({ control, name, label }: InputName<T>) {
  const { t } = useTranslation("editor");
  const { palette } = useTheme();
  const { field: { ref, ...field }, fieldState } = useController({ control, name });
  const value = typeof field.value === "string" ? field.value : "";

  return (
    <EditorTextField {...field} size="small" inputRef={ref} label={label} value={value} fullWidth
      error={fieldState.invalid} helperText={fieldState.invalid ? t("invalid_field") : undefined}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: { dir: "ltr", spellCheck: false, autoComplete: "off" },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <ColorSwatch type="color" aria-label={t("choose_color")} title={t("choose_color")}
                value={nativeColor(value) ?? nativeColor(palette.primary.main) ?? "#000000"}
                onChange={(event) => field.onChange(event.currentTarget.value)} onBlur={field.onBlur} />
            </InputAdornment>
          ),
        },
      }} />
  );
}

export function FormFlag<T extends FieldValues>({ control, name, label }: InputName<T>) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <FlagLabel label={label} control={
        <Checkbox checked={Boolean(field.value)} onChange={(_, checked) => field.onChange(checked)}
          onBlur={field.onBlur} name={field.name} slotProps={{ input: { ref: field.ref } }} />
      } />
    )} />
  );
}
