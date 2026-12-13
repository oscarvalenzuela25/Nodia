import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { Control, FieldPath, UseFormSetValue } from "react-hook-form";
import { useEffect, useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "./EcommerceField";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { saveListingAttributesCommand } from "./infrastructure/organizationServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useListingAttributes } from "./infrastructure/useOrganizationServices";
import { ecommerceKeys } from "./infrastructure/useServices";
import {
  attributeAssignmentFields, attributeAssignmentPayload, listingAttributeForm, listingAttributeSubject,
} from "./listingAttributeDraft";
import type { ListingAttributeForm } from "./listingAttributeDraft";
import type { ListingDetail } from "./listingSchemas";
import { attributeUnits } from "./organizationSchemas";
import type { AttributeDefinition, ListingAttributes } from "./organizationSchemas";
import { CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

type Props = { scope: StoreScope; listing: ListingDetail; writable: boolean; busy: boolean; onClose: () => void };

export function ListingAttributesEditor(props: Props) {
  const { t } = useTranslation("business");
  const query = useListingAttributes(props.scope, props.listing.id);
  const review = async () => {
    const next = await query.refetch();
    return next.isError ? undefined : next.data?.current;
  };
  const feedback = <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />;
  if (query.data && !isEcommerceAccessError(query.error)) {
    return <AssignmentDraftEditor {...props} busy={props.busy || query.isFetching || Boolean(query.error)}
      current={query.data.current} definitions={query.data.catalog.definitions} feedback={feedback} onReview={review} />;
  }
  return <BaseModal open title={t("business:ecommerce.listing_attributes")} onClose={props.onClose}>{feedback}</BaseModal>;
}

function AssignmentDraftEditor({ scope, listing, writable, busy, onClose, current, definitions, feedback, onReview }: Props & {
  current: ListingAttributes;
  definitions: AttributeDefinition[];
  feedback: React.ReactNode;
  onReview: () => Promise<ListingAttributes | undefined>;
}) {
  const { t } = useTranslation(["business", "core"]);
  const formId = useId();
  const client = useQueryClient();
  const write = useEcommerceWrite<ListingAttributes>(scope, "business:ecommerce.attribute_values_saved");
  const [baseline, setBaseline] = useState(current.draftVersion);
  const [subject, setSubject] = useState(listingAttributeSubject);
  const [mappingId, setMappingId] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewFailed, setReviewFailed] = useState(false);
  const [comparison, setComparison] = useState<ListingAttributes>();
  const form = useForm<ListingAttributeForm>({
    resolver: zodResolver(listingAttributeForm), defaultValues: attributeAssignmentFields(current), mode: "onTouched",
  });
  const liveMappings = useWatch({ control: form.control, name: "mappings" });
  const subjects = [
    { label: t("business:ecommerce.attribute_scope.listing"), value: listingAttributeSubject },
    ...listing.variants.map(item => ({
      label: item.product.code ? item.product.name + " · " + item.product.code : item.product.name,
      value: item.id,
    })),
  ];
  const applicable = definitions.filter(definition =>
    definition.scope === (subject === listingAttributeSubject ? "listing" : "variant"));
  const mappable = listing.options.length > 0
    ? definitions.filter(item => item.scope === "variant" && item.type === "term") : [];
  const mappingDefinition = mappable.find(item => item.id === mappingId);
  const blocking = write.pending || reviewing;
  const disabled = busy || blocking || write.disabled;
  const editDisabled = disabled || !writable || write.uncertain || Boolean(comparison);
  const conflict = write.error.code === "VERSION_CONFLICT" || current.draftVersion !== baseline;
  const valuesError = form.formState.errors.values?.message;
  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, formId);
  }, [form, write.error.fields, formId]);

  const review = async () => {
    setReviewing(true);
    try {
      const next = await onReview();
      setComparison(next);
      setReviewFailed(!next);
    } finally {
      setReviewing(false);
    }
  };
  const accept = (keepDraft: boolean) => {
    if (!comparison) return;
    if (!keepDraft) form.reset(attributeAssignmentFields(comparison));
    setBaseline(comparison.draftVersion);
    setComparison(undefined);
    form.clearErrors();
    write.clearError();
  };
  const saved = () => {
    void client.invalidateQueries({ queryKey: ecommerceKeys.attributes(scope) });
    onClose();
  };
  const save = async (formData?: ListingAttributeForm) => {
    if (disabled || !writable || (conflict && !write.uncertain)) return;
    form.clearErrors();
    if (write.uncertain) {
      const result = await write.retry();
      if (result) saved();
      return;
    }
    if (!formData) return;
    const checked = attributeAssignmentPayload(formData, definitions, listing);
    if ("issue" in checked) {
      const { issue } = checked;
      if ("subject" in issue) setSubject(issue.subject);
      else setMappingId(issue.definitionId);
      form.setError(issue.field, { message: issue.message });
      focusEcommerceError(formId);
      return;
    }
    const { values, mappings } = checked.payload;
    const result = await write.save(saveListingAttributesCommand(scope, listing.id, baseline, values, mappings));
    if (result) saved();
  };
  const close = () => { if (!blocking) onClose(); };

  return (
    <BaseModal open title={t("business:ecommerce.listing_attributes")} subtitle={listing.title}
      size="lg" onClose={close} showCloseButton={!blocking} disableEscapeKeyDown={blocking}
      actions={<CardActions>
        <Button variant="outlined" onClick={close} disabled={blocking}>{t(writable ? "core:cancel" : "core:close")}</Button>
        {writable && definitions.length > 0 && <Button variant="contained" type="submit" form={formId} loading={write.pending}
          disabled={disabled || Boolean(comparison) || (conflict && !write.uncertain)}>
          {t(write.uncertain ? "business:ecommerce.recover_save" : "core:save")}
        </Button>}
      </CardActions>}>
      <Stack component="form" id={formId} spacing={2} noValidate onSubmit={event => {
        event.preventDefault();
        if (write.uncertain) void save();
        else void form.handleSubmit(save, () => focusEcommerceError(formId))();
      }}>
        {feedback}
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {reviewFailed && <Alert severity="error">{t("business:ecommerce.current_unavailable")}</Alert>}
        {conflict && !comparison && !write.uncertain && <Alert severity="warning"
          action={<Button type="button" variant="outlined" disabled={blocking}
            onClick={() => { void review(); }}>{t("business:ecommerce.review_current")}</Button>}>
          {t("business:ecommerce.attribute_conflict")}
        </Alert>}
        {comparison && <Alert severity="warning">
          <Typography>{t("business:ecommerce.attribute_listing_compare", {
            version: comparison.draftVersion, count: comparison.values.length + comparison.mappings.length,
          })}</Typography>
          <CardActions sx={{ mt: 1 }}>
            <Button type="button" variant="outlined" onClick={() => accept(false)}>{t("business:ecommerce.use_current")}</Button>
            <Button type="button" variant="contained" onClick={() => accept(true)}>{t("business:ecommerce.attribute_keep_draft")}</Button>
          </CardActions>
        </Alert>}
        {typeof valuesError === "string" && <Alert severity="error">{t(valuesError)}</Alert>}
        {definitions.length === 0 ? <Alert severity="info">{t("business:ecommerce.attribute_configure_first")}</Alert> : <>
          <Typography variant="body2" color="text.secondary">{t("business:ecommerce.attribute_listing_help")}</Typography>
          <SelectSingleInput label={t("business:ecommerce.attribute_subject")} options={subjects} value={subject}
            disabled={disabled} clearable={false} onChange={value => { if (value) setSubject(value); }} />
          {applicable.length === 0 && <Alert severity="info">{t("business:ecommerce.attribute_subject_empty")}</Alert>}
          {applicable.map(definition => (
            <AssignmentFields key={subject + ":" + definition.id} control={form.control} subject={subject}
              definition={definition} mapped={Boolean(liveMappings[definition.id]?.optionId)}
              disabled={editDisabled} />
          ))}
        </>}
        {mappable.length > 0 && (
          <SectionPanel variant="outlined">
            <Typography component="h3" variant="subtitle1">{t("business:ecommerce.attribute_link_options")}</Typography>
            <Typography variant="body2" color="text.secondary">{t("business:ecommerce.attribute_link_help")}</Typography>
            <SelectSingleInput label={t("business:ecommerce.attribute_current")} value={mappingId || null}
              options={mappable.map(definition => ({ value: definition.id, label: definition.label }))}
              disabled={disabled} onChange={value => setMappingId(value ?? "")} />
            {mappingDefinition && <MappingFields key={mappingDefinition.id} control={form.control} setValue={form.setValue}
              listingOptions={listing.options} definition={mappingDefinition} disabled={editDisabled} />}
          </SectionPanel>
        )}
      </Stack>
    </BaseModal>
  );
}

function AssignmentFields({ control, subject, definition, mapped, disabled }: {
  control: Control<ListingAttributeForm>;
  subject: string;
  definition: AttributeDefinition;
  mapped: boolean;
  disabled: boolean;
}) {
  const { t } = useTranslation("business");
  const base = `values.${subject}.${definition.id}` as const;
  return (
    <SectionPanel variant="outlined">
      <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Typography sx={{ fontWeight: 600 }}>{definition.label}</Typography>
        <Chip size="small" label={t(definition.isVisible ? "business:ecommerce.attribute_visible" : "business:ecommerce.attribute_internal")} />
        {definition.isFilterable && <Chip size="small" color="info" label={t("business:ecommerce.attribute_filterable")} />}
      </Stack>
      {mapped ? <Typography variant="body2" color="text.secondary">{t("business:ecommerce.attribute_linked")}</Typography>
        : definition.type === "term" ? <TermField control={control} name={`${base}.termId`}
          label={definition.label} definition={definition} disabled={disabled} />
          : <FieldGrid>
            <EcommerceField control={control} name={`${base}.amount`} label={t("business:ecommerce.attribute_amount")}
              inputMode="decimal" disabled={disabled} />
            <Controller control={control} name={`${base}.unit`} render={({ field, fieldState }) => (
              <SelectSingleInput label={t("business:ecommerce.attribute_unit")} value={field.value ?? null}
                options={attributeUnits.options.map(value => ({ value, label: value }))}
                disabled={disabled} searchable={false} error={Boolean(fieldState.error)}
                helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
                onChange={value => { const unit = attributeUnits.safeParse(value); field.onChange(unit.success ? unit.data : ""); }} />
            )} />
          </FieldGrid>}
    </SectionPanel>
  );
}

function TermField({ control, name, definition, label, disabled }: {
  control: Control<ListingAttributeForm>;
  name: FieldPath<ListingAttributeForm>;
  definition: AttributeDefinition;
  label: string;
  disabled: boolean;
}) {
  const { t } = useTranslation("business");
  return (
    <Controller control={control} name={name} render={({ field, fieldState }) => (
      <SelectSingleInput label={label} value={typeof field.value === "string" ? field.value : null}
        options={definition.terms.map(term => ({ value: term.id, label: term.label }))}
        disabled={disabled || definition.terms.length === 0} error={Boolean(fieldState.error)}
        helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
        onChange={value => field.onChange(value ?? "")} />
    )} />
  );
}

function MappingFields({ control, setValue, listingOptions, definition, disabled }: {
  control: Control<ListingAttributeForm>;
  setValue: UseFormSetValue<ListingAttributeForm>;
  listingOptions: ListingDetail["options"];
  definition: AttributeDefinition;
  disabled: boolean;
}) {
  const { t } = useTranslation("business");
  const base = `mappings.${definition.id}` as const;
  const optionId = useWatch({ control, name: `${base}.optionId` });
  const selected = listingOptions.find(option => option.id === optionId);
  return (
    <Stack spacing={1.5}>
      <Controller control={control} name={`${base}.optionId`} render={({ field, fieldState }) => (
        <SelectSingleInput label={t("business:ecommerce.attribute_source_option")} value={field.value ?? null}
          options={listingOptions.map(option => ({ value: option.id, label: option.name }))}
          disabled={disabled} searchable={false} error={Boolean(fieldState.error)}
          helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
          onChange={next => {
            field.onChange(next ?? "");
            setValue(`${base}.terms`, {}, { shouldDirty: true, shouldValidate: true });
          }} />
      )} />
      {selected && <FieldGrid>{selected.values.map(value => (
        <TermField key={value.id} control={control} name={`${base}.terms.${value.id}`} definition={definition}
          label={value.label} disabled={disabled} />
      ))}</FieldGrid>}
    </Stack>
  );
}
