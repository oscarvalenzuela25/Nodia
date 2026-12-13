import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, MenuItem, Stack, TextField } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { dialects, documentName } from "../../application/documents";
import type { StorageErrorCode } from "../../domain/storage";
import { DrawerActions, DrawerContent, DrawerForm } from "./styles";

const formSchema = z.object({
  name: documentName,
  database: z.string().min(1),
  destination: z.enum(["browser", "folder"]),
  filename: z.string().trim().max(180),
});

export type LibraryFields = z.infer<typeof formSchema>;

interface LibraryFormProps {
  mode: "create" | "create_import" | "rename" | "duplicate" | "save_copy";
  initial: LibraryFields;
  folderAvailable: boolean;
  busy: boolean;
  error: StorageErrorCode | null;
  warning: string | null;
  onCancel: () => void;
  onSave: (values: LibraryFields) => Promise<void>;
}

export default function LibraryForm({
  mode, initial, folderAvailable, busy, error, warning, onCancel, onSave,
}: LibraryFormProps) {
  const { t } = useTranslation("library");
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("sm"));
  const { control, handleSubmit } = useForm<LibraryFields>({
    resolver: zodResolver(formSchema),
    defaultValues: initial,
    mode: "onTouched",
  });
  const destination = useWatch({ control, name: "destination" });

  return (
    <DrawerForm noValidate onSubmit={(event) => { void handleSubmit(onSave)(event); }}>
      <DrawerContent dividers>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          {error && <Alert severity="error">{t(`errors.${error}`)}</Alert>}
          {warning && <Alert severity="warning">{warning}</Alert>}
          <Controller name="name" control={control} render={({ field: { ref, ...field }, fieldState }) => (
            <TextField
              {...field} inputRef={ref} label={t("name")} required fullWidth
              autoFocus={desktop} disabled={busy} error={fieldState.invalid}
              helperText={fieldState.invalid ? t("name_error") : undefined}
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
          )} />
          {mode === "create" && (
            <Controller name="database" control={control} render={({ field: { ref, ...field } }) => (
              <TextField {...field} inputRef={ref} select fullWidth disabled={busy} label={t("engine")}>
                {dialects.map(({ value, label }) => (
                  <MenuItem key={value} value={value}>{value === "generic" ? t("generic") : label}</MenuItem>
                ))}
              </TextField>
            )} />
          )}
          {mode !== "rename" && (
            <Controller name="destination" control={control} render={({ field: { ref, ...field } }) => (
              <TextField {...field} inputRef={ref} select fullWidth disabled={busy} label={t("destination")}>
                <MenuItem value="browser">{t("browser")}</MenuItem>
                <MenuItem value="folder" disabled={!folderAvailable}>{t("folder")}</MenuItem>
              </TextField>
            )} />
          )}
          {mode !== "rename" && destination === "folder" && (
            <Controller name="filename" control={control} render={({ field: { ref, ...field }, fieldState }) => (
              <TextField
                {...field} inputRef={ref} fullWidth disabled={busy} label={t("filename")}
                helperText={fieldState.invalid ? t("filename_error") : t("filename_hint")}
                error={fieldState.invalid} slotProps={{ htmlInput: { maxLength: 180 } }}
              />
            )} />
          )}
        </Stack>
      </DrawerContent>
      <DrawerActions disableSpacing sx={{ "& .MuiButton-root": { flex: { xs: "1 1 auto", sm: "0 0 auto" } } }}>
        <Button disabled={busy} onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" variant="contained" loading={busy}>{t(mode === "create" || mode === "create_import" ? "create" : "save")}</Button>
      </DrawerActions>
    </DrawerForm>
  );
}
