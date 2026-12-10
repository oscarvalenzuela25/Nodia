import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Stack } from "@mui/material";
import { useEffect, useId } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { domainForm } from "./adminSchemas";
import type { DomainRecord } from "./adminSchemas";
import { EcommerceField } from "./EcommerceField";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { registerDomainCommand } from "./infrastructure/adminServices";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import type { StoreScope } from "./types";

export function RegisterDomainDialog({ scope, disabled, onSaved, onClose }: {
  scope: StoreScope;
  disabled: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const id = useId();
  const form = useForm<{ hostname: string }>({
    resolver: zodResolver(domainForm),
    defaultValues: { hostname: "" },
    mode: "onTouched",
  });
  const write = useEcommerceWrite<DomainRecord>(scope, "business:ecommerce.domain_registered");
  const blocked = disabled || write.pending || write.disabled;

  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, id);
  }, [form, write.error.fields, id]);

  const submit = async (hostname?: string) => {
    if (blocked) return;
    const saved = write.uncertain ? await write.retry() : hostname && await write.save(registerDomainCommand(scope, hostname));
    if (saved) onSaved();
  };

  const close = () => { if (!write.pending) onClose(); };
  return (
    <BaseModal open title={t("business:ecommerce.add_domain")} onClose={close} showCloseButton={!write.pending}
      disableEscapeKeyDown={write.pending} actions={<>
        <Button onClick={close} disabled={write.pending}>{t("core:cancel")}</Button>
        <Button variant="contained" type="submit" form={id} loading={write.pending} disabled={blocked}>
          {t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.add_domain")}
        </Button>
      </>}>
      <Stack component="form" id={id} spacing={2} noValidate onSubmit={event => {
        if (write.uncertain) { event.preventDefault(); void submit(); return; }
        void form.handleSubmit(({ hostname }) => submit(hostname), () => focusEcommerceError(id))(event);
      }}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        <EcommerceField control={form.control} name="hostname" label={t("business:ecommerce.domain_hostname")}
          helperText={t("business:ecommerce.domain_hostname_hint")} required disabled={blocked || write.uncertain} />
      </Stack>
    </BaseModal>
  );
}
