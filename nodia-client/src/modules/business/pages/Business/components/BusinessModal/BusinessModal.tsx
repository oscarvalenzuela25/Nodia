import { getBusinessDescription } from "../../../../infrastructure/businessDescription";
import type { FC, FormEvent, ChangeEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import BaseModal from "../../../../../../components/BaseModal";
import TextInput from "../../../../../../components/inputs/TextInput";
import type { BusinessModalProps } from "./types";
import type { BusinessFormData } from "../../../../infrastructure/types";
import {
  FormContainer,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
  ModalActionsContainer,
} from "./styles";

const BusinessModalInner: FC<BusinessModalProps> = ({
  open,
  onClose,
  onExited,
  onSubmit,
  initialData,
  editActivity = true,
  isSubmitting = false,
}) => {
  const { t } = useTranslation(["business", "core"]);
  const { editorial } = useTheme();
  const formId = useId();
  const isEditing = Boolean(initialData?.id);

  const [name, setName] = useState<string>(initialData?.name ?? "");
  const [isActive, setIsActive] = useState<boolean>(initialData?.is_active ?? true);
  const [description, setDescription] = useState(() => getBusinessDescription(initialData));
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const submitButton = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const isFormValid = name.trim().length >= 2;
  const isSaving = submitting || isSubmitting;

  useEffect(() => {
    if (isSaving || !open) return;
    const element = previousFocus.current;
    previousFocus.current = null;
    if (element?.isConnected && element.ownerDocument.activeElement?.contains(element)) {
      element.focus();
    }
  }, [isSaving, open]);

  const handleClose = () => {
    if (!submitLock.current && !isSaving) onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isFormValid || isSaving || submitLock.current) return;
    const form = event.currentTarget;
    const active = form.ownerDocument.activeElement;
    if (active instanceof HTMLElement && (form.contains(active) || active === submitButton.current)) {
      previousFocus.current = active;
    }

    // Keep the existing API contract with one description in both UI languages.
    const text = description.trim();
    const translates = isEditing || text
      ? [{ key: "description", es: text, en: text }]
      : [];

    const payload: BusinessFormData = {
      ...(initialData?.id ? { id: initialData.id } : {}),
      name: name.trim(),
      is_active: editActivity ? isActive : initialData?.is_active ?? true,
      translates,
    };

    submitLock.current = true;
    setSubmitting(true);
    try {
      await onSubmit(payload);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  const modalTitle = isEditing
    ? t("business:edit_business")
    : t("business:new_business");

  const modalActions = (
    <ModalActionsContainer>
      <Button
        variant={editorial ? "outlined" : "contained"}
        color={editorial ? "inherit" : "error"}
        onClick={handleClose}
        disabled={isSaving}
        sx={{ ...(editorial ? { minHeight: 44 } : { borderRadius: 2 }), px: 2.5 }}
      >
        {t("business:cancel")}
      </Button>
      <Button
        ref={submitButton}
        type="submit"
        form={formId}
        variant="contained"
        color="primary"
        loading={editorial && isSaving}
        disabled={!isFormValid || isSaving}
        sx={{ ...(editorial ? { minHeight: 44 } : { borderRadius: 2 }), px: 2.5 }}
      >
        {t("business:save")}
      </Button>
    </ModalActionsContainer>
  );

  return (
    <BaseModal
      open={open}
      onClose={handleClose}
      onExited={onExited}
      closeDisabled={isSaving}
      title={modalTitle}
      subtitle={t("business:subtitle")}
      actions={modalActions}
    >
      <FormContainer id={formId} onSubmit={handleSubmit} aria-busy={isSaving}>
        {editActivity && <SwitchWrapper>
          <StyledFormControlLabel
            control={
              <StyledSwitch
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                disabled={isSaving}
              />
            }
            label={t("business:active_label")}
            labelPlacement="start"
          />
        </SwitchWrapper>}

        <TextInput
          id="business-name"
          name="name"
          label={t("business:name_label")}
          placeholder={t("business:name_placeholder")}
          value={name}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
          required
          autoFocus
          disabled={isSaving}
        />

        <TextInput
          id="business-description"
          name="description"
          label={t("business:description_label")}
          placeholder={t("business:description_placeholder")}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          multiline
          rows={3}
          disabled={isSaving}
        />
      </FormContainer>
    </BaseModal>
  );
};

const BusinessModal: FC<BusinessModalProps> = (props) => {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && (hasExited || !onExited)) return null;

  return (
    <BusinessModalInner
      key={initialData?.id ?? "create-new-business"}
      {...props}
      onExited={() => {
        setHasExited(true);
        onExited?.();
      }}
    />
  );
};

export default BusinessModal;
