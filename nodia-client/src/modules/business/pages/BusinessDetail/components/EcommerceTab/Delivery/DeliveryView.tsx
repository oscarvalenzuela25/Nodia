import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import type { StoreDetail } from "../adminSchemas";
import { applyEcommerceErrors, focusEcommerceError } from "../formErrors";
import { isEcommerceAccessError } from "../infrastructure/services";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { StoreWriteFeedback } from "../StoreWriteFeedback";
import { CardActions, SectionPanel } from "../styles";
import type { StoreScope } from "../types";
import { deliveryConfig, deliveryDraftSchema, deliveryValues } from "./deliveryDraft";
import type { DeliveryDraft } from "./deliveryDraft";
import { DeliveryFields } from "./DeliveryFields";
import type { DeliveryConfigState } from "./schemas";
import { useDeliveryConfig } from "./useDeliveryConfig";

type DeliveryModel = ReturnType<typeof useDeliveryConfig>;

export function DeliveryView({ scope, store, busy }: { scope: StoreScope; store: StoreDetail; busy: boolean }) {
  const { t } = useTranslation("business", { keyPrefix: "ecommerce.delivery_settings" });
  const allowed = store.capabilities.includes("store:manage") && store.state !== "retired";
  const model = useDeliveryConfig(scope, allowed);
  const { query } = model;
  const current = isEcommerceAccessError(query.error) ? undefined : query.data;

  return (
    <Stack spacing={2} aria-busy={query.isFetching}>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
      {!allowed && <Alert severity="warning">{t("manage_required")}</Alert>}
      {allowed && store.baseCurrency !== "CLP" && <Alert severity="warning">{t("currency_required")}</Alert>}
      {allowed && !store.timeZone && <Alert severity="warning">{t("time_zone_required")}</Alert>}
      {allowed && current && store.baseCurrency === "CLP" && store.timeZone && (
        <DeliveryEditor key={scope.actorId + ":" + scope.sessionVersion + ":" + scope.storeId}
          model={model} current={current} timeZone={store.timeZone} disabled={busy} />
      )}
    </Stack>
  );
}

function DeliveryEditor({ model, current, timeZone, disabled }: {
  model: DeliveryModel;
  current: DeliveryConfigState;
  timeZone: string;
  disabled: boolean;
}) {
  const { t } = useTranslation(["business", "core"]);
  const key = "business:ecommerce.delivery_settings." as const;
  const id = useId();
  const { query, locations, save, publish } = model;
  const [baseline, setBaseline] = useState(current);
  const [confirmation, setConfirmation] = useState<"publish" | "reload">();
  const form = useForm<DeliveryDraft>({
    resolver: zodResolver(deliveryDraftSchema),
    defaultValues: deliveryValues(current.draft),
    mode: "onTouched",
  });
  const dirty = form.formState.isDirty;
  const conflict = current.version !== baseline.version
    || save.error.code === "VERSION_CONFLICT" || publish.error.code === "VERSION_CONFLICT";
  const requestPending = disabled || query.isFetching || locations.isFetching || save.pending || publish.pending;
  const blocked = requestPending || Boolean(query.error) || save.disabled || publish.disabled;
  const uncertain = save.uncertain || publish.uncertain;
  const fieldError = save.error.fields;
  const activeLocations = (locations.data ?? []).filter(location => location.isActive);
  const choices = activeLocations.map(location => ({ value: location.id, label: location.name }));
  const persistedLocation = baseline.draft?.locationId;
  if (persistedLocation && !choices.some(choice => choice.value === persistedLocation)) {
    choices.push({ value: persistedLocation, label: t(key + "stored_location", { id: persistedLocation }) });
  }

  useEffect(() => {
    if (!fieldError) return;
    const formErrors = Object.fromEntries(Object.entries(fieldError).map(([path, message]) => [
      path.replace(/^config\./, "")
        .replace(/\.carrierHandoff\.startTime$/, ".carrierStartTime")
        .replace(/\.carrierHandoff\.endTime$/, ".carrierEndTime"),
      message,
    ]));
    applyEcommerceErrors(form, formErrors, id);
  }, [form, fieldError, id]);

  const accept = (state: DeliveryConfigState) => {
    setBaseline(state);
    form.reset(deliveryValues(state.draft));
  };

  const commit = async (values?: DeliveryDraft) => {
    if (requestPending || save.disabled || query.error) return;
    const saved = save.uncertain ? await save.retry()
      : !conflict && values ? await save.submit(deliveryConfig(values, timeZone), baseline.version) : undefined;
    if (saved) accept(saved);
  };

  const apply = async () => {
    if (requestPending || publish.disabled || query.error) return;
    const saved = publish.uncertain ? await publish.retry()
      : !conflict && !dirty && current.draft ? await publish.submit(baseline.version, current.draft) : undefined;
    if (saved) {
      accept(saved);
      setConfirmation(undefined);
    }
  };

  const reload = async () => {
    const response = await query.refetch();
    if (!response.isSuccess) return;
    accept(response.data);
    save.clearError();
    publish.clearError();
    setConfirmation(undefined);
  };

  return (
    <>
      <Stack component="form" id={id} spacing={3} noValidate onSubmit={event => {
        if (save.uncertain) {
          event.preventDefault();
          void commit();
        } else {
          void form.handleSubmit(commit, () => focusEcommerceError(id))(event);
        }
      }}>
        <SectionPanel variant="outlined">
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}
            sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
            <Typography component="h3" variant="h6">{t(key + "title")}</Typography>
            <Chip variant="outlined" color={current.publishedRevisionId ? "success" : "default"}
              sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }}
              label={t(key + (current.publishedRevisionId ? "active_revision" : "inactive_revision"))} />
          </Stack>
          <Typography variant="body2" color="text.secondary">{t(key + "scope_help")}</Typography>
          {!current.draft && <Alert severity="info">{t(key + "no_draft")}</Alert>}
          {conflict && <Alert severity="warning">{t(key + "version_changed")}</Alert>}
          <StoreWriteFeedback message={save.message} uncertain={save.uncertain} />
          {confirmation !== "publish" && <StoreWriteFeedback message={publish.message} uncertain={publish.uncertain} />}
        </SectionPanel>
        <DeliveryFields form={form} disabled={blocked || uncertain} timeZone={timeZone} locations={choices} locationFeedback={
          <>
            <StoreReadFeedback error={locations.error} loading={locations.isLoading}
              fetching={locations.isFetching} retry={locations.refetch} />
            {locations.data && choices.length === 0 && <Alert severity="info">{t(key + "no_locations")}</Alert>}
          </>
        } />
        <CardActions>
          {conflict && !uncertain && (
            <Button type="button" variant="outlined" disabled={requestPending} onClick={() => setConfirmation("reload")}>
              {t(key + "reload_draft")}
            </Button>
          )}
          <Button type="submit" variant="contained" loading={save.pending}
            disabled={requestPending || save.disabled || Boolean(query.error) || (!save.uncertain && (blocked || conflict || !dirty))}>
            {t(save.uncertain ? "business:ecommerce.recover_save" : key + "save_draft")}
          </Button>
          <Button type="button" variant="outlined"
            disabled={requestPending || publish.disabled || Boolean(query.error)
              || (!publish.uncertain && (blocked || conflict || dirty || !current.draft))}
            onClick={() => setConfirmation("publish")}>
            {t(publish.uncertain ? "business:ecommerce.recover_save" : key + "publish")}
          </Button>
        </CardActions>
      </Stack>
      {confirmation === "publish" && (
        <ConfirmDialog open autoFocusCancel closeOnEscape
          title={t(key + "confirm_publish_title")} message={t(key + "confirm_publish_message")}
          confirmText={t(publish.uncertain ? "business:ecommerce.recover_save" : key + "publish")}
          cancelText={t("core:cancel")}
          isLoading={publish.pending} confirmDisabled={requestPending || publish.disabled || Boolean(query.error)
            || (!publish.uncertain && (dirty || conflict || !current.draft))}
          onClose={() => setConfirmation(undefined)} onConfirm={apply}>
          <StoreWriteFeedback message={publish.message} uncertain={publish.uncertain} />
        </ConfirmDialog>
      )}
      {confirmation === "reload" && (
        <ConfirmDialog open autoFocusCancel closeOnEscape
          title={t(key + "reload_draft")} message={t(key + "reload_warning")}
          confirmText={t(key + "reload_draft")} cancelText={t("core:cancel")}
          isLoading={query.isFetching} confirmDisabled={requestPending} onClose={() => setConfirmation(undefined)} onConfirm={reload} />
      )}
    </>
  );
}
