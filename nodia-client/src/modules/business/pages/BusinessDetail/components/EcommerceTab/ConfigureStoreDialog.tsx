import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { EcommerceField } from "./EcommerceField";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { createStoreCommand } from "./infrastructure/services";
import { configurationFields } from "./schemas";
import { FieldGrid } from "./styles";
import type { EcommerceScope, StoreConfiguration } from "./types";

type StoreResult = ReturnType<ReturnType<typeof createStoreCommand>["parse"]>;

type Props = {
  scope: EcommerceScope;
  name: string;
  reference: boolean;
  onClose: () => void;
  onSaved: (result: StoreResult) => void;
  onReload: () => void;
};

export function ConfigureStoreDialog({ scope, name, reference, onClose, onSaved, onReload }: Props) {
  const { t } = useTranslation(["business", "core"]);
  const id = useId();
  const form = useForm<StoreConfiguration>({
    resolver: zodResolver(configurationFields),
    defaultValues: { displayName: name.slice(0, 120), defaultLocale: "", baseCurrency: "", timeZone: "" },
    mode: "onTouched",
  });
  const action = reference ? "business:ecommerce.reference_activate" : "business:ecommerce.configure";
  const write = useEcommerceWrite<StoreResult>(scope, "business:ecommerce.store_created");
  const disabled = write.disabled || write.pending || write.uncertain;
  const close = () => { if (!write.pending) onClose(); };

  const commit = async (request: Promise<StoreResult | undefined>) => {
    const result = await request;
    if (result) onSaved(result);
  };

  // Keep backend field messages beside the existing form values after rejection.
  const fields = write.error.fields;
  useEffect(() => {
    applyEcommerceErrors(form, fields, id);
  }, [fields, form, id]);

  const conflict = write.error.code === "STORE_ALREADY_CONFIGURED";
  return (
    <BaseModal
      open
      title={t(action)}
      onClose={close}
      showCloseButton={!write.pending}
      disableEscapeKeyDown={write.pending}
      actions={<>
        <Button onClick={close} disabled={write.pending}>{t("core:cancel")}</Button>
        {conflict ? (
          <Button variant="contained" onClick={onReload} disabled={write.pending}>{t("business:ecommerce.read_store")}</Button>
        ) : (
          <Button
            variant="contained" type="submit" form={id} loading={write.pending}
            disabled={write.disabled || write.pending}
          >
            {t(write.uncertain ? "business:ecommerce.recover_save" : action)}
          </Button>
        )}
      </>}
    >
      <Stack
        component="form" id={id} spacing={2} noValidate
        onSubmit={event => {
          if (write.uncertain) {
            event.preventDefault();
            void commit(write.retry());
            return;
          }
          void form.handleSubmit(values => commit(write.save(createStoreCommand(scope, values, reference))), () => focusEcommerceError(id))(event);
        }}
      >
        {write.message && <Alert severity={write.uncertain ? "warning" : "error"}>
          {write.uncertain ? t("business:ecommerce.uncertain_write") : write.message}
        </Alert>}
        {!write.disabled && <>
          <EcommerceField control={form.control} name="displayName" label={t("business:ecommerce.display_name")} required disabled={disabled} />
          <FieldGrid>
            <EcommerceField control={form.control} name="defaultLocale" label={t("business:ecommerce.locale")}
              helperText={t("business:ecommerce.locale_example")} required disabled={disabled} />
            <EcommerceField control={form.control} name="baseCurrency" label={t("business:ecommerce.currency")}
              helperText={t("business:ecommerce.currency_example")} required disabled={disabled} />
          </FieldGrid>
          <EcommerceField control={form.control} name="timeZone" label={t("business:ecommerce.time_zone")}
            helperText={t("business:ecommerce.time_zone_example")} required disabled={disabled} />
          <Typography variant="body2" color="text.secondary">{t("business:ecommerce.standard_template")}</Typography>
        </>}
      </Stack>
    </BaseModal>
  );
}
