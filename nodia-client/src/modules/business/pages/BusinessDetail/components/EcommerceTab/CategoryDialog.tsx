import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import BaseModal from "../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import { EcommerceField } from "./EcommerceField";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { changeCategoryStatusCommand, isEcommerceAccessError, saveCategoryCommand } from "./infrastructure/services";
import type { EcommerceCategory } from "./infrastructure/services";
import { useEcommerceCategoryReview } from "./infrastructure/useServices";
import { categoryFields, categoryReason } from "./schemas";
import type { StoreScope } from "./types";

export type CategoryAction =
  | { kind: "create" }
  | { kind: "edit" | "activity"; category: EcommerceCategory };

const editForm = categoryFields.extend({ reason: z.string() });
const activityForm = z.object({ name: z.string(), slug: z.string(), reason: categoryReason });
type FormValues = z.infer<typeof editForm>;

export function CategoryDialog({ scope, action, onSaved, onClose }: {
  scope: StoreScope;
  action: CategoryAction;
  onSaved: (category: EcommerceCategory) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const formId = useId();
  const initial = action.kind === "create" ? undefined : action.category;
  const statusChange = action.kind === "activity";
  const desiredActive = statusChange ? !action.category.isActive : undefined;
  const [baseline, setBaseline] = useState(initial);
  const [comparison, setComparison] = useState<EcommerceCategory>();
  const [reviewFailed, setReviewFailed] = useState(false);
  const latest = useEcommerceCategoryReview(scope, initial?.id ?? "");
  const form = useForm<FormValues>({
    resolver: zodResolver(statusChange ? activityForm : editForm),
    defaultValues: { name: initial?.name ?? "", slug: initial?.slug ?? "", reason: "" },
    mode: "onTouched",
  });
  const messageKey = desiredActive === undefined
    ? "category_saved" : desiredActive ? "category_reactivated" : "category_archived";
  const write = useEcommerceWrite<EcommerceCategory>(scope, "business:ecommerce." + messageKey);
  const busy = write.pending || latest.isFetching;
  const fields = write.error.fields;
  const conflict = write.error.code === "VERSION_CONFLICT";
  const reasonRequired = Boolean(baseline?.hasAssignments && baseline.isActive !== desiredActive)
    || write.error.code === "REASON_REQUIRED";

  useEffect(() => {
    applyEcommerceErrors(form, fields, formId);
  }, [fields, form, formId]);

  const review = async () => {
    setReviewFailed(false);
    const result = await latest.refetch();
    if (result.isError || !result.data) setReviewFailed(true);
    else setComparison(result.data);
  };

  const accept = (keepEdits: boolean) => {
    if (!comparison) return;
    const local = form.getValues();
    form.reset({
      name: keepEdits && local.name !== baseline?.name ? local.name : comparison.name,
      slug: keepEdits && local.slug !== baseline?.slug ? local.slug : comparison.slug,
      reason: local.reason,
    });
    setBaseline(comparison);
    setComparison(undefined);
    write.clearError();
  };

  const recover = async () => {
    const saved = await write.retry();
    if (saved) onSaved(saved);
  };

  const save = async ({ reason, ...values }: FormValues) => {
    if (busy || conflict || write.disabled) return;
    if (statusChange && baseline && desiredActive !== undefined) {
      if (reasonRequired && !reason) {
        form.setError("reason", { message: "business:ecommerce.reason_required" });
        focusEcommerceError(formId);
        return;
      }
      const result = await write.save(changeCategoryStatusCommand(scope, baseline, desiredActive, reason));
      if (result) onSaved(result);
      return;
    }
    const saved = await write.save(saveCategoryCommand(scope, values, baseline));
    if (saved) onSaved(saved);
  };

  const submit = () => {
    if (write.uncertain) void recover();
    else void form.handleSubmit(save, () => focusEcommerceError(formId))();
  };

  const disabled = busy || write.disabled || isEcommerceAccessError(latest.error) || Boolean(comparison);
  const buttonText = write.uncertain ? t("business:ecommerce.recover_save")
    : desiredActive === undefined ? t("core:save")
    : t(desiredActive ? "business:ecommerce.reactivate" : "business:ecommerce.archive");
  const content = (
    <Stack component="form" id={formId} spacing={2} noValidate onSubmit={event => {
      event.preventDefault();
      submit();
    }}>
      {(write.message || reviewFailed) && <Alert severity={write.uncertain ? "warning" : "error"}>
        {write.uncertain ? t("business:ecommerce.uncertain_write")
          : reviewFailed ? t("business:ecommerce.current_unavailable") : write.message}
      </Alert>}
      {conflict && !comparison && <Button type="button" variant="outlined" disabled={disabled} onClick={() => void review()}>
        {t("business:ecommerce.review_current")}
      </Button>}
      {comparison && (
        <Alert severity="warning">
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            {t("business:ecommerce.compare_category", {
              version: comparison.version, name: comparison.name, slug: comparison.slug,
              status: t(comparison.isActive ? "core:active_filter.active" : "core:active_filter.inactive"),
            })}
          </Typography>
          <Stack spacing={1} useFlexGap direction={{ xs: "column", sm: "row" }} sx={{ mt: 1, flexWrap: "wrap" }}>
            {!statusChange && <Button variant="outlined" onClick={() => accept(false)}>{t("business:ecommerce.use_current")}</Button>}
            <Button variant="contained" onClick={() => accept(true)}>
              {t(statusChange ? "business:ecommerce.accept_revision" : "business:ecommerce.keep_my_changes")}
            </Button>
          </Stack>
        </Alert>
      )}
      {!write.disabled && !isEcommerceAccessError(latest.error) && (statusChange
        ? <EcommerceField control={form.control} name="reason" label={t("business:ecommerce.reason")} required={reasonRequired}
            disabled={disabled || write.uncertain} multiline minRows={2} />
        : <>
          <EcommerceField control={form.control} name="name" label={t("business:ecommerce.category_name")}
            required disabled={disabled || write.uncertain} />
          <EcommerceField control={form.control} name="slug" label={t("business:ecommerce.category_slug")}
            helperText={t("business:ecommerce.slug_example")} required disabled={disabled || write.uncertain} />
        </>)}
    </Stack>
  );

  if (statusChange) {
    const actionLabel = t(desiredActive ? "business:ecommerce.reactivate" : "business:ecommerce.archive");
    return (
      <ConfirmDialog open onClose={onClose} onConfirm={submit}
        title={t("business:ecommerce.named_action", { action: actionLabel, name: baseline?.name })}
        message={t(desiredActive ? "business:ecommerce.reactivate_description" : "business:ecommerce.archive_description")}
        confirmText={buttonText} isLoading={busy} confirmDisabled={disabled || conflict} autoFocusCancel closeOnEscape>
        {content}
      </ConfirmDialog>
    );
  }

  const title = t(initial ? "business:ecommerce.edit_category" : "business:ecommerce.create_category");
  const close = () => { if (!busy) onClose(); };
  return (
    <BaseModal open title={title} onClose={close} showCloseButton={!busy} disableEscapeKeyDown={busy}
      actions={<>
        <Button onClick={close} disabled={busy}>{t("core:cancel")}</Button>
        <Button variant="contained" type="submit" form={formId} loading={write.pending} disabled={disabled || conflict}>
          {buttonText}
        </Button>
      </>}
    >
      {content}
    </BaseModal>
  );
}
