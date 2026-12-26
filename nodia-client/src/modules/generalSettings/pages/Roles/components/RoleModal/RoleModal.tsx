import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, Typography } from "@mui/material";
import type { FormEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import BaseModal from "../../../../../../components/BaseModal";
import TranslationInput from "../../../../../../components/inputs/TranslationInput";
import SelectMultipleInput from "../../../../../../components/inputs/SelectMultipleInput";
import { useActions } from "../../../Actions";
import { actionName, nameWithKey } from "../../labels";
import type { RoleModalProps } from "./types";
import { FormContainer, StyledFormControlLabel, StyledSwitch, SwitchWrapper } from "./styles";

const editorSchema = z.object({
  key: z.string().trim().min(1),
  isActive: z.boolean(),
  nameTranslations: z.object({ es: z.string(), en: z.string() }),
  actions: z.array(z.string()),
});
type EditorValues = z.input<typeof editorSchema>;

function restoreFocus(field: HTMLElement | null) {
  if (field?.isConnected && field.ownerDocument.activeElement?.contains(field)) field.focus();
}

function RoleModalInner({
  open, onClose, onExited, onSubmit, initialData, availableActions, isSubmitting = false,
}: RoleModalProps) {
  const { t, i18n } = useTranslation(["roles", "actions", "core"]);
  const id = useId();
  const actionFieldId = id + "-actions";
  const protectedHintId = id + "-protected";
  const retryButton = useRef<HTMLButtonElement>(null);
  const retryDocument = useRef<Document | null>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const focusBeforeSave = useRef<HTMLElement | null>(null);
  const saving = useRef(false);
  const isEditing = Boolean(initialData?.id);
  const isProtected = initialData?.key === "super_admin";
  const catalogue = useActions({ all: true, includes: false }, { enabled: open });
  const { control, formState, handleSubmit, setValue } = useForm<EditorValues>({
    resolver: zodResolver(editorSchema),
    mode: "onChange",
    defaultValues: {
      key: initialData?.key ?? "",
      isActive: initialData?.isActive ?? true,
      nameTranslations: {
        es: initialData?.nameTranslations?.es ?? "",
        en: initialData?.nameTranslations?.en ?? "",
      },
      actions: initialData?.actions ?? [],
    },
  });
  const roleKey = useWatch({ control, name: "key" });
  const translations = useWatch({ control, name: "nameTranslations" });
  const isSaving = isSubmitting || formState.isSubmitting;
  const isCatalogueLoading = catalogue.isLoading || catalogue.isFetching;
  const catalogueUnavailable = !catalogue.data;
  const actionOptions = (catalogue.data?.data ?? []).map(action => ({
    value: action.key,
    label: nameWithKey(actionName(action, i18n), action.key),
  }));

  useEffect(() => {
    const document = retryDocument.current;
    if (!document || isCatalogueLoading || isSaving) return;
    retryDocument.current = null;
    restoreFocus(catalogue.isError ? retryButton.current : document.getElementById(actionFieldId));
  }, [actionFieldId, catalogue.isError, isCatalogueLoading, isSaving]);

  useEffect(() => {
    if (open && !isSaving) {
      restoreFocus(focusBeforeSave.current);
      focusBeforeSave.current = null;
    }
  }, [isSaving, open]);

  const submit = handleSubmit(async (values) => {
    await onSubmit({
      ...(initialData?.id ? { id: initialData.id } : {}),
      ...values,
      key: values.key.toLowerCase(),
      translates: [{
        key: "key",
        es: values.nameTranslations.es.trim() || values.key,
        en: values.nameTranslations.en.trim() || values.key,
      }],
    });
  });

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || saving.current || isCatalogueLoading || catalogueUnavailable) return;

    const form = event.currentTarget;
    const focused = form.ownerDocument.activeElement;
    if (focused instanceof HTMLElement && (form.contains(focused) || focused === submitButton.current)) {
      focusBeforeSave.current = focused;
    }
    saving.current = true;
    try {
      await submit(event);
    } finally {
      saving.current = false;
    }
  };

  const handleClose = () => {
    if (!isSaving && !saving.current) onClose();
  };

  const catalogueStatus = isCatalogueLoading ? t("roles:form.actions_loading")
    : catalogue.data?.data.length === 0 ? t("roles:form.actions_empty") : undefined;

  return (
    <BaseModal
      open={open}
      onClose={handleClose}
      onExited={onExited}
      closeDisabled={isSaving}
      title={t(isEditing ? "roles:edit_modal_title" : "roles:create_modal_title")}
      size="sm"
      actions={(
        <>
          <Button variant="outlined" color="inherit" onClick={handleClose} disabled={isSaving} sx={{ minHeight: 44 }}>
            {t("core:cancel")}
          </Button>
          <Button
            ref={submitButton}
            type="submit"
            form={id}
            variant="contained"
            loading={isSaving}
            disabled={!roleKey.trim() || isCatalogueLoading || catalogueUnavailable}
            sx={{ minHeight: 44 }}
          >
            {t(isEditing ? "roles:update_role_button" : "roles:create_role_button")}
          </Button>
        </>
      )}
    >
      <FormContainer id={id} noValidate onSubmit={handleFormSubmit} aria-busy={isSaving}>
        <Controller
          name="isActive"
          control={control}
          render={({ field }) => (
            <SwitchWrapper>
              <StyledFormControlLabel
                control={(
                  <StyledSwitch
                    name={field.name}
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                    disabled={isSaving || isProtected}
                    slotProps={{ input: { role: "switch", "aria-describedby": isProtected ? protectedHintId : undefined } }}
                  />
                )}
                label={t("roles:form.active")}
                labelPlacement="start"
              />
              {isProtected && (
                <Typography id={protectedHintId} variant="body2" color="text.secondary">
                  {t("roles:protected_role")}
                </Typography>
              )}
            </SwitchWrapper>
          )}
        />

        <Controller
          name="key"
          control={control}
          render={({ field, fieldState }) => (
            <TranslationInput
              label={t("roles:form.key")}
              name={field.name}
              value={field.value}
              keyReadOnly={isProtected}
              keyHelperText={isProtected ? t("roles:protected_key") : undefined}
              onChangeKey={field.onChange}
              placeholder={t("roles:form.key_placeholder")}
              translations={translations}
              onChangeTranslations={(next) => setValue("nameTranslations", { es: next.es ?? "", en: next.en ?? "" })}
              sectionTitle={t("roles:form.translations_title")}
              sectionSubtitle={t("roles:form.translations_subtitle")}
              error={Boolean(fieldState.error)}
              helperText={fieldState.error ? t("roles:form.key_required") : undefined}
              required
              autoFocus={!isEditing}
              disabled={isSaving}
            />
          )}
        />

        <Box sx={{ display: "grid", gap: 1, minWidth: 0 }}>
          <Controller
            name="actions"
            control={control}
            render={({ field }) => (
              <SelectMultipleInput
                id={actionFieldId}
                name={field.name}
                label={t("roles:form.actions")}
                options={actionOptions}
                selectedOptions={availableActions}
                value={field.value}
                onChange={field.onChange}
                placeholder={t("roles:form.actions_placeholder")}
                searchPlaceholder={t("core:search")}
                disabled={isSaving || isCatalogueLoading || catalogue.isError}
                loadingOptions={isCatalogueLoading}
                helperText={catalogueStatus ? <span role="status">{catalogueStatus}</span> : undefined}
              />
            )}
          />
          {catalogue.isError && (
            <Alert severity="error" sx={{ "& .MuiAlert-message": { minWidth: 0 } }}>
              <div>{t("roles:form.actions_error")}</div>
              <Button
                ref={retryButton}
                size="small"
                aria-label={t("roles:form.actions_retry")}
                disabled={isSaving || isCatalogueLoading}
                onClick={(event) => {
                  const document = event.currentTarget.ownerDocument;
                  if (document.activeElement === event.currentTarget) retryDocument.current = document;
                  void catalogue.refetch();
                }}
                sx={{ minHeight: 44 }}
              >
                {t("core:retry")}
              </Button>
            </Alert>
          )}
        </Box>
      </FormContainer>
    </BaseModal>
  );
}

export default function RoleModal(props: RoleModalProps) {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && hasExited) return null;
  return (
    <RoleModalInner
      key={initialData?.id ?? initialData?.key ?? "create-new-role"}
      {...props}
      onExited={() => {
        setHasExited(true);
        onExited?.();
      }}
    />
  );
}
