import { InputAdornment, type OutlinedTextFieldProps } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Controller, useController, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { EditorialCheckbox } from "../../../../components/EditorialBooleanControls";
import EditorialColorSwatch from "../../../../components/EditorialColorSwatch";
import EditorialSelectField from "../../../../components/EditorialSelectField";
import EditorialTextField from "../../../../components/EditorialTextField";
import { nativeColor } from "../../domain/diagramColor";

type InputName<T extends FieldValues> = { control: Control<T>; name: FieldPath<T>; label: string };

export function FormInput<T extends FieldValues>({
  control, name, label, onValueChange, ...props
}: InputName<T> & Omit<OutlinedTextFieldProps, "variant" | "name" | "label" | "value" | "onChange"> & { onValueChange?: (value: string) => void }) {
  const { t } = useTranslation("editor");
  const Field = props.select ? EditorialSelectField : EditorialTextField;
  return (
    <Controller control={control} name={name} render={({ field: { ref, ...field }, fieldState: { error } }) => {
      const message = props.select ? undefined : error?.type === "custom" ? error.message
        : error?.type === "too_small" && props.required ? "field_required"
          : error?.type === "too_big" ? "field_too_long" : undefined;
      return (
        <Field size="small" maxRows={props.multiline && !props.rows ? 6 : undefined} {...props} {...field}
          inputRef={ref} label={label} fullWidth value={field.value ?? ""} error={Boolean(error)}
          onChange={(event) => { field.onChange(event); onValueChange?.(event.target.value); }}
          helperText={error ? t(message ?? "invalid_field") : props.helperText}
          slotProps={{
            ...props.slotProps,
            formHelperText: error ? { role: "alert" } : props.slotProps?.formHelperText,
          }} />
      );
    }} />
  );
}

export function FormColor<T extends FieldValues>({ control, name, label }: InputName<T>) {
  const { t } = useTranslation("editor");
  const { palette } = useTheme();
  const { field: { ref, ...field }, fieldState } = useController({ control, name });
  const value = typeof field.value === "string" ? field.value : "";

  return (
    <EditorialTextField {...field} size="small" inputRef={ref} label={label} value={value} fullWidth
      sx={{ "--field-min-height": "52px" }} error={fieldState.invalid}
      helperText={t(fieldState.invalid ? "color_invalid" : "color_hint")}
      slotProps={{
        htmlInput: { dir: "ltr", spellCheck: false, autoComplete: "off", autoCapitalize: "none" },
        formHelperText: fieldState.invalid ? { role: "alert" } : undefined,
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <EditorialColorSwatch type="color" aria-label={t("choose_color")} title={t("choose_color")} disabled={field.disabled}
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
      <EditorialCheckbox label={label} checked={Boolean(field.value)} disabled={field.disabled} onChange={field.onChange}
        onBlur={field.onBlur} name={field.name} ref={field.ref} />
    )} />
  );
}
