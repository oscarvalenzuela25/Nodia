import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, Switch } from "@mui/material";
import BaseModal from "../../../../../../components/BaseModal";
import TranslationInput from "../../../../../../components/inputs/TranslationInput";
import ActionDescriptions from "../ActionDescriptions";
import {
  ActionForm,
  ModalActionsContainer,
  SwitchField,
} from "../actionFormStyles";
import type { ActionModalProps } from "./types";

function ActionModalInner({
  open,
  onClose,
  onExited,
  onSubmit,
  initialData,
  isSubmitting = false,
}: ActionModalProps) {
  const { t } = useTranslation(["actions", "core"]);
  const isEditing = Boolean(initialData?.id);
  const [isActive, setIsActive] = useState(initialData?.isActive ?? true);
  const [key, setKey] = useState(initialData?.key ?? "");
  const [names, setNames] = useState(
    initialData?.nameTranslations ?? { es: "", en: "" },
  );
  const [descriptions, setDescriptions] = useState(
    initialData?.descriptionTranslations ?? { es: "", en: "" },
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
    translates.push({
      key: "comment",
      es: descriptions.es?.trim() ?? "",
      en: descriptions.en?.trim() ?? "",
    });

    saving.current = true;
    try {
      await onSubmit({
        ...(initialData?.id ? { id: initialData.id } : {}),
        key: trimmedKey.toLowerCase(),
        isActive,
        nameTranslations: names,
        descriptionTranslations: descriptions,
        description: null,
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
        isEditing ? "actions:edit_modal_title" : "actions:create_modal_title",
      )}
      subtitle={t("actions:view_mode_system")}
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
            form="action-form"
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
      <ActionForm id="action-form" onSubmit={handleSubmit}>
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
          id="system-action-key"
          label={t("actions:form.key")}
          placeholder={t("actions:form.key_placeholder")}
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
        <ActionDescriptions
          id="action-desc"
          values={descriptions}
          onChange={setDescriptions}
          disabled={isSubmitting}
        />
      </ActionForm>
    </BaseModal>
  );
}

export default function ActionModal(props: ActionModalProps) {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && hasExited) return null;

  return (
    <ActionModalInner
      key={initialData?.id ?? initialData?.key ?? "create"}
      {...props}
      onExited={() => {
        setHasExited(true);
        onExited?.();
      }}
    />
  );
}
