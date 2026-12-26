import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@mui/material";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import TranslationInput from "../../../../../../components/inputs/TranslationInput";
import IconSelect from "../../../../../../components/inputs/IconSelect";
import { getDefaultGroupIconKey } from "../../../../../../store/generalSettings/moduleIcons";
import { editorSchema, editorTranslations, type EditorValues } from "../ModuleModal/editorSchema";
import { useEditorSubmission } from "../ModuleModal/useEditorSubmission";
import type { ModuleGroupModalProps } from "./types";
import { FormContainer, StyledFormControlLabel, StyledSwitch, SwitchWrapper } from "./styles";

function ModuleGroupModalInner({ open, onClose, onExited, onSubmit, initialData, isSubmitting = false }: ModuleGroupModalProps) {
  const { t } = useTranslation(["modules", "core"]);
  const formId = useId();
  const isEditing = Boolean(initialData?.id);
  const { control, formState, handleSubmit, setValue } = useForm<EditorValues>({
    resolver: zodResolver(editorSchema),
    mode: "onChange",
    defaultValues: {
      key: initialData?.key ?? "",
      isActive: initialData?.isActive ?? true,
      icon: initialData?.icon ?? null,
      nameTranslations: { es: initialData?.nameTranslations?.es ?? "", en: initialData?.nameTranslations?.en ?? "" },
    },
  });
  const groupKey = useWatch({ control, name: "key" });
  const translations = useWatch({ control, name: "nameTranslations" });
  const saving = isSubmitting || formState.isSubmitting;
  const { submitButton, handleClose, runSubmit } = useEditorSubmission(open, saving, onClose);
  const canSave = Boolean(groupKey.trim());
  const submit = handleSubmit(async (values) => {
    await onSubmit({
      ...(initialData?.id ? { id: initialData.id } : {}),
      ...values,
      key: values.key.toLowerCase(),
      icon: values.icon || null,
      translates: editorTranslations(values),
    });
  });

  return (
    <BaseModal
      open={open}
      onClose={handleClose}
      onExited={onExited}
      closeDisabled={saving}
      title={t(isEditing ? "modules:groups.edit_modal_title" : "modules:groups.create_modal_title")}
      size="sm"
      actions={(
        <>
          <Button variant="outlined" color="inherit" onClick={handleClose} disabled={saving} sx={{ minHeight: 44 }}>
            {t("core:cancel")}
          </Button>
          <Button ref={submitButton} type="submit" form={formId} variant="contained" loading={saving} disabled={!canSave} sx={{ minHeight: 44 }}>
            {t(isEditing ? "modules:groups.update_button" : "modules:groups.create_button")}
          </Button>
        </>
      )}
    >
      <FormContainer id={formId} noValidate onSubmit={event => runSubmit(event, submit, !canSave)} aria-busy={saving}>
        <Controller name="isActive" control={control} render={({ field }) => (
          <SwitchWrapper>
            <StyledFormControlLabel
              control={<StyledSwitch name={field.name} checked={field.value} onChange={(_, checked) => field.onChange(checked)} disabled={saving} slotProps={{ input: { role: "switch" } }} />}
              label={t("modules:form.active")}
              labelPlacement="start"
            />
          </SwitchWrapper>
        )} />
        <Controller name="key" control={control} render={({ field, fieldState }) => (
          <TranslationInput
            label={t("modules:form.key")}
            name={field.name}
            value={field.value}
            onChangeKey={field.onChange}
            placeholder={t("modules:form.key_placeholder")}
            translations={translations}
            onChangeTranslations={next => setValue("nameTranslations", { es: next.es ?? "", en: next.en ?? "" })}
            sectionTitle={t("modules:form.translations_title")}
            sectionSubtitle={t("modules:form.group_translations_subtitle")}
            helperText={fieldState.error ? t("modules:form.key_required") : undefined}
            error={Boolean(fieldState.error)}
            required
            autoFocus={!isEditing}
            disabled={saving}
          />
        )} />
        <Controller name="icon" control={control} render={({ field }) => (
          <IconSelect
            label={t("modules:form.icon")}
            value={field.value}
            onChange={field.onChange}
            defaultIconKey={getDefaultGroupIconKey(groupKey)}
            placeholder={t("modules:form.icon_placeholder")}
            helperText={t("modules:form.icon_helper")}
            disabled={saving}
            data-testid="module-group-icon-select"
          />
        )} />
      </FormContainer>
    </BaseModal>
  );
}

export default function ModuleGroupModal(props: ModuleGroupModalProps) {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && hasExited) return null;

  return (
    <ModuleGroupModalInner
      key={initialData?.id ?? "create-new-group"}
      {...props}
      onExited={() => { setHasExited(true); onExited?.(); }}
    />
  );
}
