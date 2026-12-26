import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, Collapse, Switch } from "@mui/material";
import BaseModal from "../../../../../../components/BaseModal";
import TranslationInput from "../../../../../../components/inputs/TranslationInput";
import ActionDescriptions from "../ActionDescriptions";
import {
  ActionForm,
  ModalActionsContainer,
  SwitchField,
} from "../actionFormStyles";
import type { BusinessActionModalProps } from "./types";

function BusinessActionModalInner({
  open,
  onClose,
  onExited,
  onSubmit,
  initialData,
  isSubmitting = false,
}: BusinessActionModalProps) {
  const { t } = useTranslation(["actions", "core"]);
  const isEditing = Boolean(initialData?.id);
  const [isActive, setIsActive] = useState(initialData?.is_active ?? true);
  const [key, setKey] = useState(initialData?.key ?? "");
  const [hasDescription, setHasDescription] = useState(
    initialData?.has_description ?? false,
  );
  const [names, setNames] = useState<Record<string, string>>(() => {
    const translation = initialData?.translates?.find(
      (item) => item.key === "key",
    );
    return {
      es: translation?.es ?? initialData?.nameTranslations?.es ?? "",
      en: translation?.en ?? initialData?.nameTranslations?.en ?? "",
    };
  });
  const [descriptions, setDescriptions] = useState<Record<string, string>>(
    () => {
      const translation = initialData?.translates?.find(
        (item) => item.key === "description" || item.key === "comment",
      );
      return {
        es: translation?.es ?? initialData?.descriptionTranslations?.es ?? "",
        en: translation?.en ?? initialData?.descriptionTranslations?.en ?? "",
      };
    },
  );
  const saving = useRef(false);
  const isValid = key.trim().length > 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValid || isSubmitting || saving.current) return;
    const trimmedKey = key.trim();
    const translates = [
      {
        key: "key",
        es: names.es?.trim() || trimmedKey,
        en: names.en?.trim() || trimmedKey,
      },
    ];
    if (hasDescription) {
      translates.push({
        key: "description",
        es: descriptions.es?.trim() ?? "",
        en: descriptions.en?.trim() ?? "",
      });
    }

    saving.current = true;
    try {
      await onSubmit({
        ...(initialData?.id ? { id: initialData.id } : {}),
        key: trimmedKey.toLowerCase(),
        is_active: isActive,
        has_description: hasDescription,
        translates,
      });
    } finally {
      saving.current = false;
    }
  }

  return (
    <BaseModal
      open={open}
      onClose={onClose}
      onExited={onExited}
      closeDisabled={isSubmitting}
      title={t(
        isEditing
          ? "actions:edit_business_action"
          : "actions:new_business_action",
      )}
      subtitle={t("actions:view_mode_business")}
      actions={
        <ModalActionsContainer>
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={isSubmitting}
            sx={{ minHeight: 44 }}
          >
            {t("core:cancel")}
          </Button>
          <Button
            type="submit"
            form="business-action-form"
            variant="contained"
            disabled={!isValid || isSubmitting}
            sx={{ minHeight: 44 }}
          >
            {t(
              isEditing
                ? "actions:update_action_button"
                : "actions:create_action_button",
            )}
          </Button>
        </ModalActionsContainer>
      }
    >
      <ActionForm id="business-action-form" onSubmit={handleSubmit}>
        <SwitchField
          control={
            <Switch
              checked={isActive}
              color="success"
              name="isActive"
              onChange={(event) => setIsActive(event.target.checked)}
              slotProps={{ input: { role: "switch" } }}
            />
          }
          label={t("actions:form.active")}
          labelPlacement="start"
          disabled={isSubmitting}
        />
        <TranslationInput
          id="business-action-key"
          label={t("actions:form.key")}
          placeholder={t("actions:form.key_placeholder")}
          keyHelperText={t("actions:form.key_helper")}
          value={key}
          onChangeKey={setKey}
          translations={names}
          onChangeTranslations={setNames}
          sectionTitle={t("actions:form.translations_title")}
          sectionSubtitle={t("actions:form.translations_subtitle")}
          languages={[
            { code: "es", label: t("actions:form.name_es") },
            { code: "en", label: t("actions:form.name_en") },
          ]}
          defaultExpanded
          required
          autoFocus
          disabled={isSubmitting}
        />
        <SwitchField
          control={
            <Switch
              checked={hasDescription}
              color="primary"
              onChange={(event) => setHasDescription(event.target.checked)}
              slotProps={{
                input: {
                  role: "switch",
                  "aria-controls": "business-action-descriptions",
                },
              }}
            />
          }
          label={t("actions:form.description")}
          labelPlacement="start"
          disabled={isSubmitting}
        />
        <Collapse id="business-action-descriptions" in={hasDescription}>
          <ActionDescriptions
            id="business-action-desc"
            values={descriptions}
            onChange={setDescriptions}
            disabled={isSubmitting}
          />
        </Collapse>
      </ActionForm>
    </BaseModal>
  );
}

export default function BusinessActionModal(props: BusinessActionModalProps) {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && hasExited) return null;

  return (
    <BusinessActionModalInner
      key={initialData?.id ?? initialData?.key ?? "create"}
      {...props}
      onExited={() => {
        setHasExited(true);
        onExited?.();
      }}
    />
  );
}
