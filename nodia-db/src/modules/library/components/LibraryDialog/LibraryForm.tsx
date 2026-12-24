import { zodResolver } from "@hookform/resolvers/zod";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CreateNewFolderOutlined from "@mui/icons-material/CreateNewFolderOutlined";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import { Button, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import EditorialTextField from "../../../../components/EditorialTextField";
import EditorialAlert from "../../../../components/EditorialAlert";
import ChoiceCards from "../../../../components/ChoiceCards";
import DatabaseEngineIcon from "../../../../components/DatabaseEngineIcon";
import { DialogSection, WorkspaceDialog } from "../../../../components/WorkspaceDialog";
import { dialects, documentName } from "../../application/documents";
import type { StorageErrorCode } from "../../domain/storage";
import { suggestFolderFilename } from "../../infrastructure/folderDiagramRepository";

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
  folderName?: string;
  folderReady?: boolean;
  onConnectFolder?: () => void;
  connecting?: boolean;
  busy: boolean;
  error: StorageErrorCode | null;
  warning: string | null;
  onCancel: () => void;
  onSave: (values: LibraryFields) => Promise<void>;
}

export default function LibraryForm({
  mode, initial, folderName, folderReady, onConnectFolder, connecting, busy, error, warning, onCancel, onSave,
}: LibraryFormProps) {
  const { t } = useTranslation("library");
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("sm"));
  const nameInput = useRef<HTMLInputElement>(null);
  const [filenameCleared, setFilenameCleared] = useState(false);
  const { control, handleSubmit } = useForm<LibraryFields>({
    mode: "onTouched",
    resolver: zodResolver(formSchema),
    defaultValues: initial,
  });
  const destination = useWatch({ control, name: "destination" });
  const name = useWatch({ control, name: "name" });
  const selectingFolder = mode !== "rename" && destination === "folder";
  const needsFolder = selectingFolder && !folderName;
  const creating = mode === "create" || mode === "create_import";

  return (
    <WorkspaceDialog open title={t(mode === "create" ? "new_diagram_title" : `${mode}_title`)}
      icon={creating ? <AddOutlined /> : <SaveOutlined />} width={mode === "rename" ? "small" : "medium"}
      busy={busy} onClose={onCancel} initialFocusRef={desktop ? nameInput : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !needsFolder) void handleSubmit(onSave)(event);
      }}
      actions={
        <>
          <Button disabled={busy} onClick={onCancel}>{t("cancel")}</Button>
          <Button type="submit" variant="contained" loading={busy && !connecting && !needsFolder} disabled={busy || needsFolder}
            startIcon={creating ? <AddOutlined aria-hidden /> : undefined}>
            {t(creating ? "create" : "save")}
          </Button>
        </>
      }>
      {error && <EditorialAlert severity="error">{t(`errors.${error}`)}</EditorialAlert>}
      {warning && <EditorialAlert severity="warning">{warning}</EditorialAlert>}
      <DialogSection>
        <Controller name="name" control={control} render={({ field: { ref, ...field }, fieldState }) => (
          <EditorialTextField {...field} inputRef={(input: HTMLInputElement | null) => { nameInput.current = input; ref(input); }}
            label={t("name")} required fullWidth
            autoFocus={desktop} disabled={busy} error={fieldState.invalid}
            placeholder={mode === "create" ? t("name_example") : undefined}
            helperText={fieldState.invalid ? <span role="status">{t("name_error")}</span> : undefined}
            slotProps={{ htmlInput: { maxLength: 120 } }} />
        )} />
        {mode === "create" && (
          <Controller name="database" control={control} render={({ field }) => (
            <ChoiceCards name={field.name} legend={t("engine")} value={field.value} disabled={busy}
              onChange={field.onChange} onBlur={field.onBlur}
              options={dialects.map(({ value, label }) => ({
                value, label: value === "generic" ? t("generic") : label,
                icon: <DatabaseEngineIcon database={value} />,
              }))} />
          )} />
        )}
      </DialogSection>
      {mode !== "rename" && (
        <DialogSection>
          <Controller name="destination" control={control} render={({ field }) => (
            <ChoiceCards name={field.name} legend={t("destination")} value={field.value} disabled={busy}
              onChange={(value) => { setFilenameCleared(false); field.onChange(value); }}
              onBlur={field.onBlur} layout="rows"
              options={[
                { value: "browser", label: t("browser_storage"), description: t("browser_choice_hint"), icon: <LanguageOutlined /> },
                {
                  value: "folder", label: t("local_file"), icon: <FolderOutlined />,
                  description: t(folderName || onConnectFolder ? "folder_choice_hint" : "folder_unavailable"),
                  disabled: !folderName && !onConnectFolder,
                },
              ]} />
          )} />
          {selectingFolder && (
            <>
              {folderName ? (
                <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                  <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    <bdi>{t("folder_name", { name: folderName })}</bdi>
                  </Typography>
                  {onConnectFolder && <Button disabled={busy} loading={connecting} onClick={onConnectFolder} sx={{ minHeight: 44 }}>
                    {t("change_folder")}
                  </Button>}
                </Stack>
              ) : (
                onConnectFolder && <Button variant="outlined" disabled={busy || !folderReady} loading={connecting}
                  startIcon={<CreateNewFolderOutlined aria-hidden />} onClick={onConnectFolder}
                  sx={{ alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 44 }}>
                  {t("connect_folder")}
                </Button>
              )}
              {folderName && (
                <Controller name="filename" control={control} render={({ field: { ref, ...field }, fieldState }) => (
                  <EditorialTextField {...field} inputRef={ref} fullWidth disabled={busy} label={t("filename")}
                    value={field.value || (filenameCleared ? "" : suggestFolderFilename(name) ?? "")}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFilenameCleared(!value);
                      field.onChange(value);
                    }}
                    onBlur={() => {
                      if (!field.value.trim()) field.onChange("");
                      setFilenameCleared(false);
                      field.onBlur();
                    }}
                    helperText={fieldState.invalid ? t("filename_error") : t("filename_hint")}
                    error={fieldState.invalid}
                    slotProps={{ htmlInput: { maxLength: 180, autoCorrect: "off", autoCapitalize: "none", spellCheck: false } }} />
                )} />
              )}
            </>
          )}
        </DialogSection>
      )}
    </WorkspaceDialog>
  );
}
