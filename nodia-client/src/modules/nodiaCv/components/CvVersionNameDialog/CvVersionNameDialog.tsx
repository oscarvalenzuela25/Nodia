import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack } from "@mui/material";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import BaseModal from "../../../../components/BaseModal";
import TextInput from "../../../../components/inputs/TextInput";
import { cvVersionNameSchema, normalizeCvVersionName } from "../../infrastructure/versionNames";
import { nameDialogAction } from "./styles";

const nameForm = z.object({ name: cvVersionNameSchema });

type Props = {
  mode: "save" | "rename";
  initialName?: string;
  context?: string;
  preparing?: boolean;
  busy?: boolean;
  submitDisabled?: boolean;
  error?: string | null;
  fieldError?: string | null;
  notice?: string | null;
  onRetrySuggestion?: () => void;
  onClose: () => void;
  onSubmit: (name: string) => void | Promise<void>;
};

export default function CvVersionNameDialog({
  mode, initialName, context, preparing = false, busy = false, submitDisabled = false, error, fieldError, notice,
  onRetrySuggestion, onClose, onSubmit,
}: Props) {
  const { t } = useTranslation("nodiaCv");
  const formId = useId();
  const inputId = useId();
  const submissionLock = useRef(false);
  const [submittedName, setSubmittedName] = useState<string>();
  const { control, getFieldState, handleSubmit, reset, formState: { isSubmitting } } = useForm({
    resolver: zodResolver(nameForm),
    defaultValues: { name: initialName ?? "" },
    mode: "onTouched",
  });
  const writing = busy || isSubmitting;
  const disabled = writing || preparing;
  const focusInput = () => document.getElementById(inputId)?.focus();

  useEffect(() => {
    if (initialName !== undefined && !getFieldState("name").isDirty) reset({ name: initialName });
  }, [initialName, getFieldState, reset]);

  useEffect(() => {
    if (preparing || writing) return;
    const frame = requestAnimationFrame(() => document.getElementById(inputId)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [preparing, writing, inputId]);

  const close = () => {
    if (!writing && !submissionLock.current) onClose();
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    void handleSubmit(async ({ name }) => {
      if (busy || preparing || submitDisabled || submissionLock.current) return;
      submissionLock.current = true;
      setSubmittedName(name);
      try {
        await onSubmit(name);
      } finally {
        submissionLock.current = false;
      }
    }, focusInput)(event);
  };

  return (
    <BaseModal open size="xs" title={t(mode === "save" ? "version_name_save_title" : "version_name_rename_title")} subtitle={context}
      onClose={close} disableEscapeKeyDown={writing} showCloseButton={!writing}
      actions={
        <>
          <Button variant="outlined" color="inherit" disabled={writing} onClick={close} sx={nameDialogAction}>
            {t("core:cancel")}
          </Button>
          <Button variant="contained" type="submit" form={formId} disabled={disabled || submitDisabled}
            loading={writing || preparing} sx={nameDialogAction}>{t("core:save")}</Button>
        </>
      }>
      <Stack id={formId} component="form" noValidate spacing={1.5} onSubmit={submit}>
        <Controller name="name" control={control} render={({ field, fieldState }) => {
          const message = fieldState.error?.message ? t(fieldState.error.message) :
            submittedName === normalizeCvVersionName(field.value) ? fieldError : null;
          return <TextInput id={inputId} name={field.name} label={t("version_name_label")} required
            value={field.value} onChange={field.onChange} onBlur={field.onBlur} autoFocus={!preparing}
            disabled={disabled} error={Boolean(message)} helperText={message ?? undefined} />;
        }} />
        {error && (
          <Alert severity="error" action={onRetrySuggestion && (
            <Button color="inherit" variant="outlined" disabled={disabled} onClick={onRetrySuggestion}>
              {t("core:retry")}
            </Button>
          )}>{error}</Alert>
        )}
        {notice && <Alert severity="warning">{notice}</Alert>}
      </Stack>
    </BaseModal>
  );
}
