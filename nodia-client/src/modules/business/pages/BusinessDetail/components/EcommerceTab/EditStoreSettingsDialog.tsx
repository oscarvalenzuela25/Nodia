import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Stack, Typography } from "@mui/material";
import { useEffect, useId, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { editableSettings } from "./adminSchemas";
import type { EditableSettings, StoreDetail } from "./adminSchemas";
import { EcommerceField } from "./EcommerceField";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { editSettingsCommand } from "./infrastructure/adminServices";
import { FieldGrid } from "./styles";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import type { StoreScope } from "./types";

function settingsValues(store: StoreDetail): EditableSettings {
  return { displayName: store.displayName, defaultLocale: store.defaultLocale ?? "", timeZone: store.timeZone ?? "" };
}

export function EditStoreSettingsDialog({ scope, store, disabled, readCurrent, onSaved, onClose }: {
  scope: StoreScope;
  store: StoreDetail;
  disabled: boolean;
  readCurrent: () => Promise<StoreDetail | undefined>;
  onSaved: (store: StoreDetail) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const id = useId();
  const [baseline, setBaseline] = useState(store);
  const [reading, setReading] = useState(false);
  const form = useForm<EditableSettings>({
    resolver: zodResolver(editableSettings),
    defaultValues: settingsValues(store),
    mode: "onTouched",
  });
  const { dirtyFields } = form.formState;
  const hasEdits = Object.keys(dirtyFields).length > 0;
  const write = useEcommerceWrite<StoreDetail>(scope, "business:ecommerce.settings_saved");
  const conflict = write.error.code === "VERSION_CONFLICT" || BigInt(store.version) > BigInt(baseline.version);
  const busy = write.pending || reading;
  const blocked = disabled || write.disabled || busy;

  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, id, "changes.");
  }, [form, write.error.fields, id]);

  const review = async () => {
    setReading(true);
    try {
      const current = await readCurrent();
      if (!current?.capabilities.includes("store:manage") || current.state === "retired") return;
      setBaseline(current);
      form.reset(settingsValues(current), { keepDirtyValues: true });
      write.clearError();
    } finally {
      setReading(false);
    }
  };

  const commit = async (values?: EditableSettings) => {
    if (blocked) return;
    let saved: StoreDetail | undefined;
    if (write.uncertain) {
      saved = await write.retry();
    } else if (!conflict && values) {
      const current = settingsValues(baseline);
      const changes = {
        ...(values.displayName !== current.displayName && { displayName: values.displayName }),
        ...(values.defaultLocale !== current.defaultLocale && { defaultLocale: values.defaultLocale }),
        ...(values.timeZone !== current.timeZone && { timeZone: values.timeZone }),
      };
      if (Object.keys(changes).length) {
        saved = await write.save(editSettingsCommand(scope, baseline.version, changes));
      }
    }
    if (saved) onSaved(saved);
  };

  return (
    <BaseModal open title={t("business:ecommerce.edit_settings")} onClose={() => { if (!busy) onClose(); }}
      showCloseButton={!busy} disableEscapeKeyDown={busy}
      actions={<>
        <Button onClick={onClose} disabled={busy}>{t("core:cancel")}</Button>
        {conflict && !write.uncertain ? (
          <Button variant="contained" onClick={() => { void review(); }} loading={reading} disabled={blocked}>
            {t("business:ecommerce.review_current")}
          </Button>
        ) : (
          <Button type="submit" form={id} loading={write.pending} variant="contained"
            disabled={blocked || (!write.uncertain && !hasEdits)}>
            {t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.save_settings")}
          </Button>
        )}
      </>}
    >
      <Stack component="form" id={id} spacing={2} noValidate onSubmit={event => {
        if (write.uncertain) { event.preventDefault(); void commit(); return; }
        void form.handleSubmit(commit, () => focusEcommerceError(id))(event);
      }}>
        <StoreWriteFeedback message={write.message ?? (conflict ? t("business:ecommerce.version_conflict") : undefined)}
          uncertain={write.uncertain} />
        <EcommerceField control={form.control} name="displayName" label={t("business:ecommerce.display_name")}
          disabled={blocked || write.uncertain} required />
        <FieldGrid>
          <EcommerceField control={form.control} name="defaultLocale" label={t("business:ecommerce.locale")}
            helperText={t("business:ecommerce.locale_example")} disabled={blocked || write.uncertain} required />
          <EcommerceField control={form.control} name="timeZone" label={t("business:ecommerce.time_zone")}
            helperText={t("business:ecommerce.time_zone_example")} disabled={blocked || write.uncertain} required />
        </FieldGrid>
        <Typography variant="body2" color="text.secondary">
          {t("business:ecommerce.settings_affect_draft")}
        </Typography>
      </Stack>
    </BaseModal>
  );
}
