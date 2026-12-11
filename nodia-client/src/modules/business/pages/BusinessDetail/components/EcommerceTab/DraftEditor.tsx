import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert, Box, Button, Chip, FormControlLabel, IconButton, LinearProgress, Stack, Switch, Tooltip, Typography,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import ArrowDownwardOutlinedIcon from "@mui/icons-material/ArrowDownwardOutlined";
import ArrowUpwardOutlinedIcon from "@mui/icons-material/ArrowUpwardOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useBlocker } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { changedDraftFields, rebaseSection, rebaseSections, sectionOrder } from "./draftChanges";
import type { StoreDetail } from "./adminSchemas";
import { defaultAppearance } from "./contentSchemas";
import { EcommerceField } from "./EcommerceField";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { saveDraftCommand } from "./infrastructure/services";
import type { EcommerceDraft } from "./infrastructure/services";
import { ecommerceKeys, useActiveEcommerce } from "./infrastructure/useServices";
import { draftForm, maxFaqItems } from "./schemas";
import { ActivityControl, CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

type DraftValues = z.infer<typeof draftForm>;
type BrandSlot = "logoId" | "heroId";
type ContentDialog = { kind: "review"; draftVersion: string } | { kind: "image"; slot: BrandSlot };

type DraftProps = {
  scope: StoreScope;
  draft: EcommerceDraft;
  store?: StoreDetail;
  visible: boolean;
  refreshing: boolean;
  readCurrent: () => Promise<EcommerceDraft | null>;
  showContent: () => void;
};

export function DraftEditor({ scope, draft, store, visible, refreshing, readCurrent, showContent }: DraftProps) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const formId = useId();
  const client = useQueryClient();
  const active = useActiveEcommerce(scope);
  const [baseline, setBaseline] = useState(draft);
  const [comparison, setComparison] = useState<EcommerceDraft>();
  const [reading, setReading] = useState(false);
  const [compareError, setCompareError] = useState(false);
  const [dialog, setDialog] = useState<ContentDialog>();
  const [wasVisible, setWasVisible] = useState(visible);
  const opener = useRef<HTMLButtonElement>(null);
  if (wasVisible !== visible) {
    setWasVisible(visible);
    if (!visible) setDialog(undefined);
  }
  const form = useForm<DraftValues>({
    resolver: zodResolver(draftForm),
    defaultValues: { ...draft.sections, appearance: draft.appearance ?? defaultAppearance },
    mode: "onTouched",
  });
  const appearance = useWatch({ control: form.control, name: "appearance" });
  const dialogs = useQuery({
    queryKey: ["business-ecommerce-content-dialogs-code"],
    enabled: active && visible && Boolean(dialog),
    queryFn: async ({ signal }) => {
      const module = await import("./ContentEditorDialogs");
      signal.throwIfAborted();
      return module;
    },
    retry: false, networkMode: "always", staleTime: Infinity, gcTime: Infinity,
  });
  const { isDirty } = form.formState;
  const write = useEcommerceWrite<EcommerceDraft>(scope, "business:ecommerce.draft_saved");
  const conflict = write.error.code === "VERSION_CONFLICT"
    || BigInt(draft.version) > BigInt(baseline.version);
  const saving = write.pending || reading;
  const hasUnsaved = !write.disabled && (isDirty || write.uncertain || write.pending);
  const disabled = !active || write.disabled || refreshing || saving || write.uncertain;
  const blocker = useBlocker(({currentLocation, nextLocation}) =>
    hasUnsaved && (
      currentLocation.pathname !== nextLocation.pathname
      || new URLSearchParams(nextLocation.search).get("section") !== "ecommerce"
    ));

  useEffect(() => {
    if (!hasUnsaved) return;
    const preventUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventUnload);
    return () => window.removeEventListener("beforeunload", preventUnload);
  }, [hasUnsaved]);

  const fields = write.error.fields;
  useEffect(() => {
    applyEcommerceErrors(form, fields, formId, "sections.");
    applyEcommerceErrors(form, fields, formId);
  }, [fields, form, formId]);

  const adopt = (current: EcommerceDraft, keepChanges: boolean) => {
    const latest = { ...current.sections, appearance: current.appearance ?? defaultAppearance };
    const values = form.getValues();
    const local = keepChanges ? {
      ...rebaseSections(baseline.sections, values, current.sections),
      appearance: rebaseSection(baseline.appearance ?? defaultAppearance, values.appearance, latest.appearance),
    } : latest;
    setBaseline(current);
    form.reset(latest);
    if (keepChanges) form.reset(local, { keepDefaultValues: true });
    write.clearError();
    setComparison(undefined);
    setCompareError(false);
  };

  const reviewCurrent = async () => {
    setReading(true);
    setCompareError(false);
    try {
      const latest = await readCurrent();
      if (latest) setComparison(latest);
      else setCompareError(true);
    } catch {
      setCompareError(true);
    } finally {
      setReading(false);
    }
  };

  const commit = async (values?: DraftValues) => {
    const { appearance: brand, ...sections } = values ?? form.getValues();
    const changedAppearance = Object.entries(defaultAppearance).some(([key, value]) => brand[key as keyof typeof brand] !== value);
    const saved = write.uncertain
      ? await write.retry()
      : values && !conflict ? await write.save(saveDraftCommand(scope, baseline.version, sections,
        baseline.appearance || changedAppearance ? brand : undefined)) : undefined;
    if (!saved) return false;

    const key = ecommerceKeys.draft(scope);
    const current = client.setQueryData<{ draft: EcommerceDraft | null }>(key, previous => {
      const known = previous?.draft;
      return known && BigInt(known.version) > BigInt(saved.version) ? previous : { draft: saved };
    })?.draft ?? saved;
    void client.invalidateQueries({ queryKey: key, exact: true, refetchType: "none" });
    adopt(current, false);
    requestAnimationFrame(() => document.getElementById(formId)?.dispatchEvent(new Event("reset", { bubbles: true })));
    return true;
  };

  const saveAndLeave = () => {
    const leave = async (values?: DraftValues) => {
      if (await commit(values) && blocker.state === "blocked") blocker.proceed();
      else if (blocker.state === "blocked") {
        blocker.reset();
        showContent();
      }
    };
    if (write.uncertain) {
      void leave();
      return;
    }
    void form.handleSubmit(leave, () => {
      if (blocker.state === "blocked") blocker.reset();
      showContent();
      focusEcommerceError(formId);
    })();
  };

  const displayDate = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(baseline.updatedAt));

  const requestDialog = (button: HTMLButtonElement, intent: ContentDialog) => {
    opener.current = button;
    setDialog(intent);
    if (dialogs.isError) void dialogs.refetch();
  };
  const closeDialog = () => {
    setDialog(undefined);
    requestAnimationFrame(() => opener.current?.focus());
  };
  const reloadReview = async () => {
    closeDialog();
    setCompareError(false);
    const [, latest] = await Promise.all([
      client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true }),
      readCurrent().catch(() => null),
    ]);
    if (!latest) setCompareError(true);
    else if (latest.version !== baseline.version) setComparison(latest);
  };
  const Picker = dialogs.data?.BrandImagePicker;
  const Reviewer = dialogs.data?.ContentReviewDialog;
  const contentAllowed = store?.state !== "retired" && store?.capabilities.includes("content:publish");
  const opening = Boolean(dialog && !dialogs.data && dialogs.isFetching);
  if (write.disabled && active) return <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>;

  return (
    <>
      <Stack
        component="form" id={formId} spacing={2} noValidate aria-busy={saving || refreshing}
        onSubmit={event => {
          if (write.uncertain) {
            event.preventDefault();
            void commit();
          } else {
            void form.handleSubmit(values => commit(values), () => focusEcommerceError(formId))(event);
          }
        }}
      >
        {(saving || refreshing) && <LinearProgress aria-label={t("business:ecommerce.loading")} />}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h3" variant="h6">{t("business:ecommerce.draft")}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t("business:ecommerce.draft_revision", { version: baseline.version, date: displayDate })}
            </Typography>
          </Box>
          <CardActions>
            {contentAllowed && <Button type="button" variant="outlined"
              loading={opening && dialog?.kind === "review"}
              disabled={disabled || opening || Boolean(comparison) || conflict}
              onClick={event => requestDialog(event.currentTarget, { kind: "review", draftVersion: baseline.version })}>
              {t("business:ecommerce.content_review_title")}
            </Button>}
            <Button
              type="submit" variant="contained" loading={write.pending}
              disabled={!active || (!isDirty && !write.uncertain) || refreshing || reading || Boolean(comparison) || (conflict && !write.uncertain)}
            >
              {t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.save_draft")}
            </Button>
          </CardActions>
        </Stack>
        {write.message && !conflict && <Alert severity={write.uncertain ? "warning" : "error"}>
          {write.uncertain ? t("business:ecommerce.uncertain_write") : write.message}
        </Alert>}
        {compareError && <Alert severity="error">{t("business:ecommerce.current_unavailable")}</Alert>}
        {conflict && !comparison && !write.uncertain && (
          <Alert severity="warning" action={
            <Button onClick={() => void reviewCurrent()} disabled={disabled}>
              {t("business:ecommerce.review_current")}
            </Button>
          }>{t("business:ecommerce.version_conflict")}</Alert>
        )}
        {comparison && <DraftComparison
          baseline={baseline}
          local={form.getValues()}
          latest={comparison}
          onKeep={() => adopt(comparison, true)}
          onUseLatest={() => adopt(comparison, false)}
        />}
        {dialog && <QueryErrorAlert isError={dialogs.isError} isFetching={opening} onRetry={dialogs.refetch} />}
        {contentAllowed && (
          <SectionPanel variant="outlined">
            <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{t("business:ecommerce.appearance")}</Typography>
            <FieldGrid>
              {(["background", "accent"] as const).map(field => (
                <EcommerceField key={field} control={form.control} name={`appearance.${field}`}
                  label={t(`business:ecommerce.appearance_fields.${field}`)}
                  helperText={t("business:ecommerce.appearance_color_hint")}
                  disabled={disabled || Boolean(comparison)} />
              ))}
            </FieldGrid>
            <FieldGrid>
              {(["logoId", "heroId"] as const).map(slot => (
                <Stack key={slot} spacing={1} sx={{ minWidth: 0 }}>
                  <Typography component="h5" variant="body2" sx={{ fontWeight: 600 }}>
                    {t(`business:ecommerce.appearance_fields.${slot}`)}
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    {t(appearance[slot] ? "business:ecommerce.brand_image_selected" : "business:ecommerce.brand_image_unset")}
                  </Typography>
                  {form.formState.errors.appearance?.[slot]?.message && (
                    <Alert severity="error">{t(form.formState.errors.appearance[slot].message)}</Alert>
                  )}
                  <CardActions>
                    <Button type="button" variant="outlined"
                      loading={opening && dialog?.kind === "image" && dialog.slot === slot}
                      disabled={disabled || opening || Boolean(comparison)}
                      onClick={event => requestDialog(event.currentTarget, { kind: "image", slot })}>
                      {t(`business:ecommerce.select_brand_image_${slot}`)}
                    </Button>
                    {appearance[slot] && <Button type="button" variant="outlined" disabled={disabled || opening || Boolean(comparison)}
                      onClick={() => form.setValue(`appearance.${slot}`, null, { shouldDirty: true, shouldValidate: true })}>
                      {t(`business:ecommerce.remove_brand_image_${slot}`)}
                    </Button>}
                  </CardActions>
                </Stack>
              ))}
            </FieldGrid>
          </SectionPanel>
        )}
        <Stack spacing={2}>
          {sectionOrder.map(section => (
            <SectionPanel key={section} variant="outlined">
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>
                  {t("business:ecommerce.sections." + section)}
                </Typography>
                {(section === "home" || section === "products")
                  && <Chip size="small" label={t("business:ecommerce.required_section")} />}
              </Stack>
              {section !== "home" && section !== "products" && (
                <DraftVisibility control={form.control} section={section} disabled={disabled || Boolean(comparison)} />
              )}
              <EcommerceField control={form.control} name={`${section}.title`}
                label={t("business:ecommerce.draft_fields.title")} disabled={disabled || Boolean(comparison)} />
              {section === "faq"
                ? <FaqFields control={form.control} disabled={disabled || Boolean(comparison)} />
                : <EcommerceField control={form.control} name={`${section}.text`}
                    label={t("business:ecommerce.draft_fields.text")} multiline minRows={2}
                    disabled={disabled || Boolean(comparison)} />}
              {section === "contact" && (
                <FieldGrid>
                  {(["email", "phone", "address", "hours"] as const).map(field => (
                    <EcommerceField key={field} control={form.control} name={`contact.${field}`}
                      label={t("business:ecommerce.draft_fields." + field)}
                      inputMode={field === "email" ? "email" : field === "phone" ? "tel" : undefined}
                      disabled={disabled || Boolean(comparison)}
                    />
                  ))}
                </FieldGrid>
              )}
            </SectionPanel>
          ))}
        </Stack>
      </Stack>
      {visible && active && contentAllowed && Picker && dialog?.kind === "image" && (
        <Picker scope={scope} currentId={appearance[dialog.slot]} onClose={closeDialog} onChoose={id => {
          form.setValue(`appearance.${dialog.slot}`, id, { shouldDirty: true, shouldValidate: true });
          closeDialog();
        }} />
      )}
      {visible && active && contentAllowed && store && Reviewer && dialog?.kind === "review" && (
        <Reviewer scope={scope} store={store} draftVersion={dialog.draftVersion} hasLocalChanges={isDirty}
          onClose={closeDialog} onReviewCurrent={() => { void reloadReview(); }} />
      )}
      <ConfirmDialog
        open={blocker.state === "blocked"}
        onClose={() => { if (blocker.state === "blocked") blocker.reset(); }}
        onConfirm={saveAndLeave}
        title={t("business:ecommerce.unsaved_title")}
        message={t("business:ecommerce.unsaved_description")}
        cancelText={t("business:ecommerce.keep_editing")}
        confirmText={t("business:ecommerce.save_and_leave")}
        isLoading={write.pending}
        confirmDisabled={!active || write.disabled || refreshing || reading || (conflict && !write.uncertain)}
        additionalActions={<Button
          onClick={() => { if (blocker.state === "blocked") blocker.proceed(); }}
          disabled={write.pending}
        >{t("business:ecommerce.discard_and_leave")}</Button>}
        autoFocusCancel
      />
    </>
  );
}

function DraftVisibility({ control, section, disabled }: {
  control: Control<DraftValues>; section: "about" | "contact" | "faq"; disabled: boolean;
}) {
  const { t } = useTranslation("business");
  return <Controller control={control} name={`${section}.enabled`} render={({ field }) => (
    <ActivityControl>
      <FormControlLabel
        control={<Switch name={field.name} checked={field.value} onChange={(_event, enabled) => field.onChange(enabled)}
          disabled={disabled} color="success" slotProps={{ input: { role: "switch" } }} />}
        label={t("business:ecommerce.show_section", { section: t("business:ecommerce.sections." + section) })}
        labelPlacement="start"
      />
    </ActivityControl>
  )} />;
}

function FaqFields({ control, disabled }: { control: Control<DraftValues>; disabled: boolean }) {
  const { t } = useTranslation("business");
  const { fields, append, remove, move } = useFieldArray({ control, name: "faq.items", keyName: "formKey" });
  return (
    <Stack spacing={1.5}>
      {fields.length === 0 && <Typography color="text.secondary" variant="body2">{t("business:ecommerce.faq_empty")}</Typography>}
      {fields.map((entry, index) => {
        const operations = [
          { key: "move_up", icon: ArrowUpwardOutlinedIcon, run: () => move(index, index - 1), unavailable: index === 0 },
          { key: "move_down", icon: ArrowDownwardOutlinedIcon, run: () => move(index, index + 1), unavailable: index === fields.length - 1 },
          { key: "remove_question", icon: DeleteOutlineIcon, run: () => remove(index), unavailable: false },
        ];
        return (
          <Stack key={entry.formKey} spacing={1.5} sx={{ borderTop: 1, borderColor: "divider", pt: 1.5 }}>
            <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
              {operations.map(({ key, icon: Icon, run, unavailable }) => {
                const label = t("business:ecommerce." + key, { index: index + 1 });
                return <Tooltip key={key} title={label}>
                  <span><IconButton type="button" aria-label={label} disabled={disabled || unavailable}
                    onClick={run} sx={{ width: 44, height: 44 }}><Icon fontSize="small" /></IconButton></span>
                </Tooltip>;
              })}
            </Stack>
            <EcommerceField control={control} name={`faq.items.${index}.question`}
              label={t("business:ecommerce.question", { index: index + 1 })} disabled={disabled} />
            <EcommerceField control={control} name={`faq.items.${index}.answer`}
              label={t("business:ecommerce.answer", { index: index + 1 })} disabled={disabled} multiline minRows={2} />
          </Stack>
        );
      })}
      <Button type="button" variant="outlined" startIcon={<AddOutlinedIcon />}
        disabled={disabled || fields.length >= maxFaqItems}
        onClick={() => append({ id: crypto.randomUUID(), question: "", answer: "" }, { shouldFocus: false })}
        sx={{ alignSelf: { sm: "flex-start" } }}
      >
        {t("business:ecommerce.add_question")}
      </Button>
    </Stack>
  );
}

function DraftComparison({ baseline, local, latest, onKeep, onUseLatest }: {
  baseline: EcommerceDraft; local: DraftValues; latest: EcommerceDraft;
  onKeep: () => void; onUseLatest: () => void;
}) {
  const { t } = useTranslation("business");
  const differences = changedDraftFields(baseline.sections, local, latest.sections);
  const beforeBrand = baseline.appearance ?? defaultAppearance;
  const nextBrand = latest.appearance ?? defaultAppearance;
  const changedBrand = (Object.keys(beforeBrand) as (keyof typeof beforeBrand)[])
    .filter(key => beforeBrand[key] !== nextBrand[key] && local.appearance[key] !== nextBrand[key]);
  const valueText = (value: (typeof differences)[number]["local"]) => {
    if (Array.isArray(value)) return value.map(item => item.question + "\n" + item.answer).join("\n\n");
    if (typeof value === "boolean") return t(value ? "business:ecommerce.visible" : "business:ecommerce.hidden");
    return value;
  };

  return (
    <Alert severity="warning" sx={{ "& .MuiAlert-message": { width: "100%", minWidth: 0 } }}>
      <Stack spacing={1.5} sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }}>{t("business:ecommerce.compare_revision", { version: latest.version })}</Typography>
        {differences.map(({ section, field, local: mine, latest: current }) => (
          <Box key={section + "." + field}>
            <Typography variant="subtitle2">
              {t("business:ecommerce.compare_field", {
                section: t("business:ecommerce.sections." + section),
                field: t("business:ecommerce.draft_fields." + field),
              })}
            </Typography>
            <FieldGrid>
              <ComparisonValue label={t("business:ecommerce.your_draft")} value={valueText(mine)} />
              <ComparisonValue label={t("business:ecommerce.current_draft")} value={valueText(current)} />
            </FieldGrid>
          </Box>
        ))}
        {changedBrand.map(key => (
          <Box key={key}>
            <Typography variant="subtitle2">
              {t(`business:ecommerce.appearance_fields.${key}`)}
            </Typography>
            <FieldGrid>
              <ComparisonValue label={t("business:ecommerce.your_draft")} value={local.appearance[key] ?? ""} />
              <ComparisonValue label={t("business:ecommerce.current_draft")} value={nextBrand[key] ?? ""} />
            </FieldGrid>
          </Box>
        ))}
        <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
          <Button type="button" variant="outlined" onClick={onUseLatest}>{t("business:ecommerce.use_current")}</Button>
          <Button type="button" variant="contained" onClick={onKeep}>{t("business:ecommerce.keep_my_changes")}</Button>
        </Stack>
      </Stack>
    </Alert>
  );
}

function ComparisonValue({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation("business");
  return (
    <Box sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", minWidth: 0 }}>
      <Typography variant="caption">{label}</Typography>
      <Typography variant="body2">{value || t("business:ecommerce.empty_value")}</Typography>
    </Box>
  );
}
