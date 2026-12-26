import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button } from "@mui/material";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FC, FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import SelectMultipleInput from "../../../../../../components/inputs/SelectMultipleInput";
import TextInput from "../../../../../../components/inputs/TextInput";
import { useModules } from "../../../Modules";
import { useRoles } from "../../../Roles";
import { formatEntityLabel, type EntityWithTranslates } from "../../utils";
import { userEditorSchema, type UserEditorValues } from "./formSchema";
import {
  FormContainer,
  ImageField,
  StyledFormControlLabel,
  StyledSwitch,
  SwitchWrapper,
} from "./styles";
import type { UserModalProps } from "./types";

const catalogParams = { all: true, includes: false };

type AssignmentFieldProps = {
  name: "roles" | "modules";
  value: string[];
  onChange: (value: string[]) => void;
  disabled: boolean;
  selectedEntities?: Array<EntityWithTranslates | string>;
  query: {
    data?: { data: Array<EntityWithTranslates & { id: string }> };
    isError: boolean;
    isFetching: boolean;
    refetch: () => Promise<unknown>;
  };
};

function restoreEditorFocus(field: HTMLElement | null) {
  if (!field?.isConnected) return;
  if (field.ownerDocument.activeElement?.contains(field)) field.focus();
}

function AssignmentField({ name, value, onChange, disabled, selectedEntities, query }: AssignmentFieldProps) {
  const { t, i18n } = useTranslation(["users", "roles", "modules", "core"]);
  const fieldId = useId();
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const retryDocumentRef = useRef<Document | null>(null);
  const language = i18n.language;
  const { data, isError, isFetching, refetch } = query;
  const { options, selectedOptions } = useMemo(() => {
    const option = (entity: EntityWithTranslates | string) => ({
      value: typeof entity === "string" ? entity : entity.id ?? "",
      label: formatEntityLabel(entity, language, (key) => {
        const translationKey = name === "roles" ? `roles:role_names.${key}` : `modules:module_names.${key}`;
        return i18n.exists(translationKey) ? t(translationKey) : null;
      }),
    });

    return {
      options: (data?.data ?? []).map(option),
      selectedOptions: selectedEntities?.map(option).filter(({ value }) => Boolean(value)),
    };
  }, [data, i18n, language, name, selectedEntities, t]);

  const helperText = isFetching
    ? t(`users:form.${name}_loading`)
    : !isError && data?.data.length === 0 ? t(`users:form.${name}_empty`) : undefined;

  useEffect(() => {
    const document = retryDocumentRef.current;
    if (!document || isFetching || disabled) return;
    retryDocumentRef.current = null;
    restoreEditorFocus(isError ? retryButtonRef.current : document.getElementById(fieldId));
  }, [disabled, fieldId, isError, isFetching]);

  return (
    <Box sx={{ display: "grid", gap: 1, minWidth: 0 }}>
      <SelectMultipleInput
        id={fieldId}
        label={t(`users:form.${name}`)}
        placeholder={t(`users:form.${name}_placeholder`)}
        searchPlaceholder={t("core:search")}
        options={options}
        selectedOptions={selectedOptions}
        value={value}
        onChange={onChange}
        disabled={disabled || isError}
        loadingOptions={isFetching}
        helperText={helperText ? <span role="status">{helperText}</span> : undefined}
      />
      {isError && (
        <Alert severity="error" sx={{ "& .MuiAlert-message": { minWidth: 0 } }}>
          <div>{t(`users:form.${name}_error`)}</div>
          <Button
            ref={retryButtonRef}
            size="small"
            aria-label={t(`users:form.${name}_retry`)}
            disabled={disabled || isFetching}
            onClick={(event) => {
              const document = event.currentTarget.ownerDocument;
              if (document.activeElement === event.currentTarget) retryDocumentRef.current = document;
              void refetch();
            }}
            sx={{ minHeight: 44 }}
          >
            {t("core:retry")}
          </Button>
        </Alert>
      )}
    </Box>
  );
}

const UserModalInner: FC<UserModalProps> = ({
  open,
  onClose,
  onExited,
  onSubmit,
  initialData,
  assignmentLabels,
  isSubmitting = false,
}) => {
  const { t } = useTranslation(["users", "core"]);
  const formId = useId();
  const saveInFlight = useRef(false);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const focusBeforeSave = useRef<HTMLElement | null>(null);
  const rolesQuery = useRoles(catalogParams, { enabled: open });
  const modulesQuery = useModules(catalogParams, { enabled: open });
  const { control, handleSubmit, formState } = useForm<UserEditorValues>({
    resolver: zodResolver(userEditorSchema),
    mode: "onTouched",
    defaultValues: {
      isActive: initialData?.isActive ?? true,
      name: initialData?.name ?? "",
      email: initialData?.email ?? "",
      roles: initialData?.roles ?? [],
      modules: initialData?.modules ?? [],
      imageUrl: initialData?.imageUrl ?? "",
    },
  });
  const email = useWatch({ control, name: "email" });
  const isSaving = isSubmitting || formState.isSubmitting;
  const isEditing = Boolean(initialData?.id);

  useEffect(() => {
    if (open && !isSaving) {
      if (!formState.errors.email) restoreEditorFocus(focusBeforeSave.current);
      focusBeforeSave.current = null;
    }
  }, [formState.errors.email, isSaving, open]);

  const submit = handleSubmit(async (values) => {
    await onSubmit({
      ...(initialData?.id ? { id: initialData.id } : {}),
      ...values,
      name: values.name || null,
      imageUrl: values.imageUrl || null,
    });
  });

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving || saveInFlight.current) return;

    const form = event.currentTarget;
    const focus = form.ownerDocument.activeElement;
    if (focus instanceof HTMLElement && (form.contains(focus) || focus === submitButtonRef.current)) {
      focusBeforeSave.current = focus;
    }
    saveInFlight.current = true;
    try {
      await submit(event);
    } finally {
      saveInFlight.current = false;
    }
  };

  const handleClose = () => {
    if (!isSaving && !saveInFlight.current) onClose();
  };

  const actions = (
    <>
      <Button variant="outlined" color="inherit" onClick={handleClose} disabled={isSaving} sx={{ minHeight: 44 }}>
        {t("core:cancel")}
      </Button>
      <Button
        ref={submitButtonRef}
        type="submit"
        form={formId}
        variant="contained"
        loading={isSaving}
        disabled={!email.trim()}
        sx={{ minHeight: 44 }}
      >
        {t(isEditing ? "users:update_user_button" : "users:create_user_button")}
      </Button>
    </>
  );

  return (
    <BaseModal
      open={open}
      onClose={handleClose}
      onExited={onExited}
      closeDisabled={isSaving}
      title={t(isEditing ? "users:edit_modal_title" : "users:create_modal_title")}
      size="sm"
      actions={actions}
    >
      <FormContainer id={formId} noValidate onSubmit={handleFormSubmit} aria-busy={isSaving}>
        <Controller
          name="isActive"
          control={control}
          render={({ field }) => (
            <SwitchWrapper>
              <StyledFormControlLabel
                control={
                  <StyledSwitch
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                    name={field.name}
                    disabled={isSaving}
                    slotProps={{ input: { role: "switch" } }}
                  />
                }
                label={t("users:form.active")}
                labelPlacement="start"
              />
            </SwitchWrapper>
          )}
        />

        <Controller
          name="name"
          control={control}
          render={({ field }) => (
            <TextInput
              label={t("users:form.name")}
              placeholder={t("users:form.name_placeholder")}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              disabled={isSaving}
            />
          )}
        />

        <Controller
          name="email"
          control={control}
          render={({ field, fieldState }) => (
            <TextInput
              label={t("users:form.email")}
              placeholder={t("users:form.email_placeholder")}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputElementRef={field.ref}
              type="email"
              required
              disabled={isSaving}
              error={Boolean(fieldState.error)}
              helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
            />
          )}
        />

        <Controller
          name="roles"
          control={control}
          render={({ field }) => (
            <AssignmentField
              name="roles"
              value={field.value}
              onChange={field.onChange}
              disabled={isSaving}
              selectedEntities={assignmentLabels?.roles}
              query={rolesQuery}
            />
          )}
        />

        <Controller
          name="modules"
          control={control}
          render={({ field }) => (
            <AssignmentField
              name="modules"
              value={field.value}
              onChange={field.onChange}
              disabled={isSaving}
              selectedEntities={assignmentLabels?.modules}
              query={modulesQuery}
            />
          )}
        />

        <ImageField>
          <Controller
            name="imageUrl"
            control={control}
            render={({ field }) => (
              <TextInput
                label={t("users:form.image_url")}
                placeholder={t("users:form.image_url_placeholder")}
                name={field.name}
                value={field.value}
                onChange={field.onChange}
                disabled={isSaving}
              />
            )}
          />
        </ImageField>
      </FormContainer>
    </BaseModal>
  );
};

const UserModal: FC<UserModalProps> = (props) => {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && hasExited) return null;

  return (
    <UserModalInner
      {...props}
      key={initialData?.id ?? "create-new-user"}
      onExited={() => {
        setHasExited(true);
        onExited?.();
      }}
    />
  );
};

export default UserModal;
