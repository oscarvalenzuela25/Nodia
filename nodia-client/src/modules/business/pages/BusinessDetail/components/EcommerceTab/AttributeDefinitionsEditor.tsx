import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import { useEffect, useId, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import type { Control, FieldErrors, UseFormSetValue } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { EcommerceField } from "./EcommerceField";
import { OrderActions } from "./ListingOptionFields";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { saveAttributeDefinitionsCommand } from "./infrastructure/organizationServices";
import {
  attributeDefinitionsForm, attributeScope, attributeType, maxAttributeDefinitions, maxAttributeTerms,
  newAttributeDefinition, newAttributeTerm,
} from "./organizationSchemas";
import type { AttributeDefinitionsForm, AttributesSummary } from "./organizationSchemas";
import { ActivityControl, CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

export function AttributeDefinitionsEditor({ scope, initial, selection, disabled, onClose, onSaved, onReview }: {
  scope: StoreScope;
  initial: AttributesSummary;
  selection: { id: string } | { create: true };
  disabled: boolean;
  onClose: () => void;
  onSaved: (summary: AttributesSummary) => void;
  onReview: () => Promise<AttributesSummary | undefined>;
}) {
  const { t } = useTranslation(["business", "core"]);
  const formId = useId();
  const [baseline, setBaseline] = useState(initial.draftVersion);
  const [starting] = useState(() => {
    if ("id" in selection) return { definitions: initial.definitions, selected: selection.id };
    const entry = newAttributeDefinition();
    return { definitions: [...initial.definitions, entry], selected: entry.id };
  });
  const [selected, setSelected] = useState(starting.selected);
  const [comparison, setComparison] = useState<AttributesSummary>();
  const [reviewing, setReviewing] = useState(false);
  const [reviewFailed, setReviewFailed] = useState(false);
  const write = useEcommerceWrite<AttributesSummary>(scope, "business:ecommerce.attribute_saved");
  const form = useForm<AttributeDefinitionsForm>({
    resolver: zodResolver(attributeDefinitionsForm),
    defaultValues: { definitions: starting.definitions }, mode: "onTouched",
  });
  const definitions = useWatch({ control: form.control, name: "definitions" });
  const fields = useFieldArray({ control: form.control, name: "definitions" });
  const index = definitions.findIndex(item => item.id === selected);
  const busy = write.pending || reviewing;
  const blocked = disabled || busy || write.disabled;
  const editDisabled = blocked || write.uncertain || Boolean(comparison);
  const conflict = write.error.code === "VERSION_CONFLICT" || initial.draftVersion !== baseline;

  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, formId);
  }, [form, write.error.fields, formId]);

  const review = async () => {
    setReviewing(true);
    try {
      const current = await onReview();
      setComparison(current);
      setReviewFailed(!current);
    } finally {
      setReviewing(false);
    }
  };
  const accept = (keepDraft: boolean) => {
    if (!comparison) return;
    if (!keepDraft) {
      form.reset({ definitions: comparison.definitions });
      if (!comparison.definitions.some(item => item.id === selected)) setSelected(comparison.definitions[0]?.id ?? "");
    }
    setBaseline(comparison.draftVersion);
    setComparison(undefined);
    write.clearError();
  };
  const add = () => {
    const entry = newAttributeDefinition();
    fields.append(entry, { shouldFocus: false });
    setSelected(entry.id);
  };
  const remove = () => {
    fields.remove(index);
    setSelected((definitions[index + 1] ?? definitions[index - 1])?.id ?? "");
  };
  const focusError = ({ definitions: errors }: FieldErrors<AttributeDefinitionsForm>) => {
    const position = Array.isArray(errors) ? errors.findIndex(Boolean) : -1;
    if (position >= 0 && definitions[position]) setSelected(definitions[position].id);
    focusEcommerceError(formId);
  };
  const save = async (values?: AttributeDefinitionsForm) => {
    if (blocked || (conflict && !write.uncertain)) return;
    const result = write.uncertain ? await write.retry()
      : values ? await write.save(saveAttributeDefinitionsCommand(scope, baseline, values.definitions)) : undefined;
    if (result) onSaved(result);
  };
  const close = () => { if (!busy) onClose(); };
  const definitionOptions = definitions.map((item, position) => ({
    value: item.id,
    label: item.label || t("business:ecommerce.attribute_unnamed", { position: position + 1 }),
  }));
  return (
    <BaseModal open title={t("business:ecommerce.attribute_editor")} size="lg" onClose={close}
      showCloseButton={!busy} disableEscapeKeyDown={busy}
      actions={<CardActions>
        <Button variant="outlined" onClick={close} disabled={busy}>{t("core:cancel")}</Button>
        <Button variant="contained" type="submit" form={formId} loading={write.pending}
          disabled={blocked || Boolean(comparison) || (conflict && !write.uncertain)}>
          {t(write.uncertain ? "business:ecommerce.recover_save" : "core:save")}
        </Button>
      </CardActions>}>
      <Stack component="form" id={formId} spacing={2} noValidate onSubmit={event => {
        event.preventDefault();
        if (write.uncertain) void save();
        else void form.handleSubmit(save, focusError)();
      }}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {reviewFailed && <Alert severity="error">{t("business:ecommerce.current_unavailable")}</Alert>}
        {conflict && !comparison && !write.uncertain &&
          <Alert severity="warning" action={<Button type="button" variant="outlined" disabled={busy}
            onClick={() => { void review(); }}>{t("business:ecommerce.review_current")}</Button>}>
            {t("business:ecommerce.attribute_conflict")}
          </Alert>}
        {comparison && <Alert severity="warning">
          <Typography>{t("business:ecommerce.attribute_compare", { version: comparison.draftVersion })}</Typography>
          {comparison.definitions.length > 0 && <Stack component="ul" sx={{ pl: 3 }}>
            {comparison.definitions.map(item => <li key={item.id}>{item.label} ({item.key})</li>)}
          </Stack>}
          <CardActions sx={{ mt: 1 }}>
            <Button type="button" variant="outlined" onClick={() => accept(false)}>{t("business:ecommerce.use_current")}</Button>
            <Button type="button" variant="contained" onClick={() => accept(true)}>{t("business:ecommerce.attribute_keep_draft")}</Button>
          </CardActions>
        </Alert>}
        <FieldGrid>
          <SelectSingleInput label={t("business:ecommerce.attribute_current")} options={definitionOptions}
            value={selected || null} disabled={editDisabled || definitions.length === 0} clearable={false}
            onChange={value => { if (value) setSelected(value); }} />
          <CardActions>
            <Button type="button" variant="outlined" disabled={editDisabled || definitions.length >= maxAttributeDefinitions}
              onClick={add}>{t("business:ecommerce.attribute_create")}</Button>
          </CardActions>
        </FieldGrid>
        {index < 0 && <Alert severity="info">{t("business:ecommerce.attribute_no_definitions")}</Alert>}
        {index >= 0 && <>
          <OrderActions label={definitionOptions[index].label} disabled={editDisabled} canMoveUp={index > 0}
            canMoveDown={index < definitions.length - 1} up={() => fields.move(index, index - 1)}
            down={() => fields.move(index, index + 1)} remove={remove} />
          <DefinitionFields key={selected + ":" + index} control={form.control} setValue={form.setValue}
            index={index} disabled={editDisabled} />
        </>}
      </Stack>
    </BaseModal>
  );
}

function DefinitionFields({ control, setValue, index, disabled }: {
  control: Control<AttributeDefinitionsForm>;
  setValue: UseFormSetValue<AttributeDefinitionsForm>;
  index: number;
  disabled: boolean;
}) {
  const { t } = useTranslation("business");
  const base = `definitions.${index}` as const;
  const type = useWatch({ control, name: `${base}.type` });
  const visible = useWatch({ control, name: `${base}.isVisible` });
  const terms = useFieldArray({ control, name: `${base}.terms` });
  return (
    <SectionPanel variant="outlined">
      <FieldGrid>
        <EcommerceField control={control} name={`${base}.label`} label={t("business:ecommerce.attribute_label")}
          disabled={disabled} required />
        <EcommerceField control={control} name={`${base}.key`} label={t("business:ecommerce.attribute_key")}
          helperText={t("business:ecommerce.slug_example")} disabled={disabled} required />
        <Controller control={control} name={`${base}.type`} render={({ field }) => (
          <SelectSingleInput label={t("business:ecommerce.attribute_type_label")} value={field.value}
            options={attributeType.options.map(value => ({ value, label: t("business:ecommerce.attribute_type." + value) }))}
            disabled={disabled} clearable={false} searchable={false} onChange={value => {
              const next = attributeType.safeParse(value);
              if (next.success) {
                field.onChange(next.data);
                if (next.data === "quantity") setValue(`${base}.terms`, [], { shouldDirty: true, shouldValidate: true });
              }
            }} />)} />
        <Controller control={control} name={`${base}.scope`} render={({ field }) => (
          <SelectSingleInput label={t("business:ecommerce.attribute_scope_label")} value={field.value}
            options={attributeScope.options.map(value => ({ value, label: t("business:ecommerce.attribute_scope." + value) }))}
            disabled={disabled} clearable={false} searchable={false} onChange={value => {
              const next = attributeScope.safeParse(value);
              if (next.success) field.onChange(next.data);
            }} />)} />
        <Controller control={control} name={`${base}.isVisible`} render={({ field }) => (
          <ActivityControl>
            <FormControlLabel labelPlacement="start" label={t("business:ecommerce.attribute_visible")}
              control={<Switch color="success" checked={field.value} disabled={disabled} onChange={(_, value) => {
                field.onChange(value);
                if (!value) setValue(`${base}.isFilterable`, false, { shouldDirty: true, shouldValidate: true });
              }} />} />
          </ActivityControl>
        )} />
        <Controller control={control} name={`${base}.isFilterable`} render={({ field }) => (
          <ActivityControl>
            <FormControlLabel labelPlacement="start" label={t("business:ecommerce.attribute_filterable")}
              control={<Switch color="success" checked={field.value} disabled={disabled || !visible}
                onChange={(_, value) => field.onChange(value)} />} />
          </ActivityControl>
        )} />
      </FieldGrid>
      {type === "term" && <Stack spacing={1.5}>
        <Typography component="h3" variant="subtitle1">{t("business:ecommerce.attribute_terms")}</Typography>
        {terms.fields.length === 0 && <Alert severity="info">{t("business:ecommerce.attribute_no_terms")}</Alert>}
        {terms.fields.map((term, termIndex) => (
          <SectionPanel variant="outlined" key={term.id}>
            <FieldGrid>
              <EcommerceField control={control} name={`${base}.terms.${termIndex}.label`}
                label={t("business:ecommerce.attribute_term_label")} disabled={disabled} required />
              <EcommerceField control={control} name={`${base}.terms.${termIndex}.key`}
                label={t("business:ecommerce.attribute_term_key")} disabled={disabled} required />
            </FieldGrid>
            <OrderActions label={t("business:ecommerce.attribute_term_number", { position: termIndex + 1 })}
              disabled={disabled} canMoveUp={termIndex > 0} canMoveDown={termIndex < terms.fields.length - 1}
              up={() => terms.move(termIndex, termIndex - 1)} down={() => terms.move(termIndex, termIndex + 1)}
              remove={() => terms.remove(termIndex)} />
          </SectionPanel>
        ))}
        <CardActions>
          <Button type="button" variant="outlined" disabled={disabled || terms.fields.length >= maxAttributeTerms}
            onClick={() => terms.append(newAttributeTerm(), { shouldFocus: false })}>
            {t("business:ecommerce.attribute_term_add")}
          </Button>
        </CardActions>
      </Stack>}
    </SectionPanel>
  );
}
