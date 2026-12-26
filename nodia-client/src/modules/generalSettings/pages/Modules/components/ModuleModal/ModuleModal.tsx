import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@mui/material";
import { useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import BaseModal from "../../../../../../components/BaseModal";
import TranslationInput from "../../../../../../components/inputs/TranslationInput";
import IconSelect from "../../../../../../components/inputs/IconSelect";
import { getDefaultModuleIconKey } from "../../../../../../store/generalSettings/moduleIcons";
import { canonicalModuleDestination } from "../../../../../../routes/moduleDestinations";
import { APP_AVAILABLE_ROUTES } from "../../constants/routes";
import { useModuleGroups, useModules } from "../../infrastructure/useServices";
import CatalogueField from "./CatalogueField";
import { editorTranslations, moduleEditorSchema } from "./editorSchema";
import { useEditorSubmission } from "./useEditorSubmission";
import type { ModuleModalProps } from "./types";
import { FormContainer, StyledFormControlLabel, StyledSwitch, SwitchWrapper } from "./styles";

type ModuleEditorValues = z.input<typeof moduleEditorSchema>;

function destinationIdentity(link: string) {
  return canonicalModuleDestination(link).split(/[?#]/u, 1)[0].toLowerCase();
}

function ModuleModalInner({ open, onClose, onExited, onSubmit, initialData, isSubmitting = false }: ModuleModalProps) {
  const { t, i18n } = useTranslation(["modules", "core"]);
  const formId = useId();
  const isEditing = Boolean(initialData?.id);
  const currentLink = initialData?.link ? canonicalModuleDestination(initialData.link) : "";
  const routes = useModules({ all: true, includes: false }, { enabled: open });
  const groups = useModuleGroups({ all: true }, { enabled: open });
  const routesLoading = Boolean(routes.isLoading || routes.isFetching);
  const groupsLoading = Boolean(groups.isLoading || groups.isFetching);
  const routesUnavailable = routesLoading || routes.isError || !routes.data;
  const groupsUnavailable = groupsLoading || groups.isError || !groups.data;
  const { control, formState, handleSubmit, setValue } = useForm<ModuleEditorValues>({
    resolver: zodResolver(moduleEditorSchema),
    mode: "onChange",
    defaultValues: {
      key: initialData?.key ?? "",
      isActive: initialData?.isActive ?? true,
      icon: initialData?.icon ?? null,
      link: currentLink,
      module_group_id: initialData?.module_group_id ?? "",
      nameTranslations: { es: initialData?.nameTranslations?.es ?? "", en: initialData?.nameTranslations?.en ?? "" },
      descriptionTranslations: {
        es: initialData?.descriptionTranslations?.es ?? "",
        en: initialData?.descriptionTranslations?.en ?? "",
      },
    },
  });
  const moduleKey = useWatch({ control, name: "key" });
  const link = useWatch({ control, name: "link" });
  const groupId = useWatch({ control, name: "module_group_id" });
  const translations = useWatch({ control, name: "nameTranslations" });
  const descriptionChanged = Boolean(formState.dirtyFields.descriptionTranslations);
  const saving = isSubmitting || formState.isSubmitting;
  const { submitButton, handleClose, runSubmit } = useEditorSubmission(open, saving, onClose);

  const lang = i18n.language?.startsWith("en") ? "en" : "es";
  const altLang = lang === "en" ? "es" : "en";
  const groupOptions = (groups.data?.data ?? []).map((group) => {
    const name = group.translates?.find(({ key }) => key === "key");
    const label = name?.[lang] || name?.[altLang];
    return { value: group.id, label: label && label !== group.key ? label + " (" + group.key + ")" : group.key };
  });

  const occupied = new Set(
    (routes.data?.data ?? []).flatMap(({ id, link }) =>
      id === initialData?.id || !link?.trim() ? [] : [destinationIdentity(link)],
    ),
  );
  const routeOptions = APP_AVAILABLE_ROUTES.flatMap((route) => {
    if (route.value !== currentLink && occupied.has(destinationIdentity(route.value))) return [];
    const label = t(route.labelKey, route.defaultLabel);
    return [{ value: route.value, label: label.includes("(" + route.value + ")") ? label : label + " (" + route.value + ")" }];
  });
  if (currentLink && !routeOptions.some(route => route.value === currentLink)) {
    routeOptions.unshift({ value: currentLink, label: currentLink + " (" + t("modules:routes.current") + ")" });
  }

  const selectionOccupied = !routesUnavailable && Boolean(link) && link !== currentLink && occupied.has(destinationIdentity(link));
  const missingGroup = !groupsUnavailable && Boolean(groupId) && !groupOptions.some(group => group.value === groupId);
  const canSave = Boolean(
    moduleKey.trim() && link && groupId && !routesUnavailable && !groupsUnavailable &&
    !selectionOccupied && !missingGroup && routeOptions.some(option => option.value === link),
  );
  const submit = handleSubmit(async ({ descriptionTranslations, ...values }) => {
    const translates = editorTranslations(values);
    const { es, en } = descriptionTranslations;
    if (isEditing ? descriptionChanged : Boolean(es || en)) {
      translates.push({ key: "description", es, en });
    }
    await onSubmit({
      ...(initialData?.id ? { id: initialData.id } : {}),
      ...values,
      key: initialData?.id ? initialData.key : values.key.toLowerCase(),
      icon: values.icon || null,
      translates,
    });
  });
  const routeHelp = selectionOccupied ? t("modules:form.route_occupied")
    : link ? t("modules:form.link_preview") + " · " + (typeof window === "undefined" ? "" : window.location.origin) + link
    : !routesUnavailable && routeOptions.length === 0 ? t("modules:form.route_empty") : t("modules:form.link_helper");
  const groupHelp = missingGroup ? t("modules:form.group_unavailable")
    : !groupsUnavailable && groupOptions.length === 0 ? t("modules:form.group_empty") : undefined;

  return (
    <BaseModal
      open={open}
      onClose={handleClose}
      onExited={onExited}
      closeDisabled={saving}
      title={t(isEditing ? "modules:edit_modal_title" : "modules:create_modal_title")}
      size="md"
      actions={(
        <>
          <Button variant="outlined" color="inherit" onClick={handleClose} disabled={saving} sx={{ minHeight: 44 }}>
            {t("core:cancel")}
          </Button>
          <Button ref={submitButton} type="submit" form={formId} variant="contained" loading={saving} disabled={!canSave} sx={{ minHeight: 44 }}>
            {t(isEditing ? "modules:update_module_button" : "modules:create_module_button")}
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
            keyReadOnly={isEditing}
            keyHelperText={isEditing ? t("modules:immutable_key") : undefined}
            placeholder={t("modules:form.key_placeholder")}
            translations={translations}
            onChangeTranslations={next => setValue("nameTranslations", { es: next.es ?? "", en: next.en ?? "" })}
            sectionTitle={t("modules:form.translations_title")}
            sectionSubtitle={t("modules:form.translations_subtitle")}
            helperText={fieldState.error ? t("modules:form.key_required") : undefined}
            error={Boolean(fieldState.error)}
            required
            autoFocus={!isEditing}
            disabled={saving}
          />
        )} />
        <Controller name="descriptionTranslations" control={control} render={({ field }) => (
          <TranslationInput
            label={t("modules:form.description")}
            name={field.name}
            translations={field.value}
            onChangeTranslations={next => field.onChange({ es: next.es ?? "", en: next.en ?? "" })}
            sectionSubtitle={t("modules:form.description_helper")}
            translationsOnly
            multiline
            disabled={saving}
          />
        )} />
        <Controller name="link" control={control} render={({ field, fieldState }) => (
          <CatalogueField
            catalogue={{ refetch: routes.refetch, isError: Boolean(routes.isError), isLoading: routesLoading }}
            messages={{ loading: t("modules:form.route_loading"), error: t("modules:form.route_error"), retry: t("modules:form.route_retry") }}
            label={t("modules:form.link")}
            options={routeOptions}
            value={field.value || null}
            onChange={value => field.onChange(value ?? "")}
            placeholder={t("modules:form.link_select_placeholder")}
            searchPlaceholder={t("modules:form.link_search_placeholder")}
            helperText={fieldState.error ? t("modules:form.route_required") : routeHelp}
            error={selectionOccupied || Boolean(fieldState.error)}
            required
            disabled={saving}
            dataTestId="module-link-select"
          />
        )} />
        <Controller name="icon" control={control} render={({ field }) => (
          <IconSelect
            label={t("modules:form.icon")}
            value={field.value}
            onChange={field.onChange}
            defaultIconKey={getDefaultModuleIconKey(moduleKey)}
            placeholder={t("modules:form.icon_placeholder")}
            helperText={t("modules:form.icon_helper")}
            disabled={saving}
            data-testid="module-icon-select"
          />
        )} />
        <Controller name="module_group_id" control={control} render={({ field, fieldState }) => (
          <CatalogueField
            catalogue={{ refetch: groups.refetch, isError: Boolean(groups.isError), isLoading: groupsLoading }}
            messages={{ loading: t("modules:form.group_loading"), error: t("modules:form.group_error"), retry: t("modules:form.group_retry") }}
            label={t("modules:form.group")}
            options={groupOptions}
            value={field.value || null}
            onChange={value => field.onChange(value ?? "")}
            placeholder={t("modules:form.group_placeholder")}
            helperText={fieldState.error ? t("modules:form.group_required") : groupHelp}
            error={missingGroup || Boolean(fieldState.error)}
            required
            disabled={saving}
          />
        )} />
      </FormContainer>
    </BaseModal>
  );
}

export default function ModuleModal(props: ModuleModalProps) {
  const { open, initialData, onExited } = props;
  const [hasExited, setHasExited] = useState(!open);
  if (open && hasExited) setHasExited(false);
  if (!open && hasExited) return null;

  return (
    <ModuleModalInner
      key={initialData?.id ?? "create-new-module"}
      {...props}
      onExited={() => { setHasExited(true); onExited?.(); }}
    />
  );
}
