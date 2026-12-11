import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Stack, Typography } from "@mui/material";
import { useId, useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { catalogTransferFormat, catalogTransferUpload } from "./catalogTransferSchemas";
import type { CatalogTransferUpload, PrepareCatalogImportReply } from "./catalogTransferSchemas";
import { EcommerceField } from "./EcommerceField";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { prepareCatalogImportCommand } from "./infrastructure/catalogTransferServices";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

export function CatalogImportForm({ scope, busy, onAccepted }: {
  scope: StoreScope;
  busy: boolean;
  onAccepted: (result: PrepareCatalogImportReply) => void;
}) {
  const { t } = useTranslation("business");
  const fileInput = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const fileNoteId = useId();
  const form = useForm<CatalogTransferUpload>({
    resolver: zodResolver(catalogTransferUpload),
    defaultValues: { format: "nodia_catalog_v1", sourceAccountKey: "" },
    mode: "onTouched",
  });
  const [format, file] = useWatch({ control: form.control, name: ["format", "file"] });
  const fileError = form.formState.errors.file?.message;
  const write = useEcommerceWrite<PrepareCatalogImportReply>(scope, "business:ecommerce.transfer_upload_success");
  const blocked = busy || write.disabled || write.pending;
  const editingDisabled = blocked || write.uncertain;
  const submit = async (values?: CatalogTransferUpload) => {
    if (blocked) return;
    const result = write.uncertain ? await write.retry()
      : values ? await write.save(prepareCatalogImportCommand(scope, values)) : undefined;
    if (!result) return;
    form.reset({ format, sourceAccountKey: form.getValues("sourceAccountKey") });
    onAccepted(result);
  };

  return (
    <Stack component="form" noValidate aria-busy={write.pending}
      onSubmit={event => {
        event.preventDefault();
        if (write.uncertain) void submit();
        else void form.handleSubmit(submit, errors => {
          if (errors.file && !errors.sourceAccountKey) chooseButton.current?.focus();
        })(event);
      }}>
      <SectionPanel variant="outlined">
        <Typography component="h3" variant="h6">{t("business:ecommerce.transfer_upload_title")}</Typography>
        <FieldGrid>
          <Controller name="format" control={form.control} render={({ field }) => (
            <SelectSingleInput label={t("business:ecommerce.transfer_format_label")} searchable={false} clearable={false}
              disabled={editingDisabled} value={field.value}
              options={catalogTransferFormat.options.map(value => ({
                value, label: t(`business:ecommerce.transfer_format.${value}`),
              }))}
              onChange={value => { if (value) field.onChange(value); }} />
          )} />
          <EcommerceField control={form.control} name="sourceAccountKey" disabled={editingDisabled}
            required={format === "shopify_products_v1"} label={t("business:ecommerce.transfer_source_label")}
            helperText={t("business:ecommerce.transfer_source_help")} />
        </FieldGrid>

        <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <input type="file" accept=".csv,text/csv" aria-label={t("business:ecommerce.transfer_file_label")}
            hidden ref={fileInput} disabled={editingDisabled} onChange={event => {
              const selected = event.currentTarget.files?.item(0);
              event.currentTarget.value = "";
              if (selected) {
                write.clearError();
                form.setValue("file", selected, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
              }
            }} />
          <CardActions>
            <Button type="button" ref={chooseButton} variant="outlined" disabled={editingDisabled}
              aria-describedby={fileNoteId} aria-invalid={Boolean(fileError)}
              onClick={() => fileInput.current?.click()}>{t("business:ecommerce.transfer_choose_csv")}</Button>
            <Button type="submit" variant="contained" disabled={blocked} loading={write.pending}>
              {t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.transfer_prepare")}
            </Button>
          </CardActions>
          <Typography id={fileNoteId} variant="body2" color={fileError ? "error" : "text.secondary"}>
            {fileError ? t(fileError) : t("business:ecommerce.transfer_file_help")}
          </Typography>
          {file && <Typography variant="body2" role="status">{file.name}</Typography>}
        </Stack>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
      </SectionPanel>
    </Stack>
  );
}
