import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { EcommerceField } from "./EcommerceField";
import { ListingOptionFields } from "./ListingOptionFields";
import { ListingVariantFields } from "./ListingVariantFields";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { saveListingCommand } from "./infrastructure/listingServices";
import { useEcommerceListing } from "./infrastructure/useListingServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { listingFormValues } from "./listingDraft";
import { listingForm } from "./listingSchemas";
import type { ListingDetail, ListingForm, SkuCandidate } from "./listingSchemas";
import { CardActions, FieldGrid } from "./styles";
import type { StoreScope } from "./types";

type EditorProps = {
  scope: StoreScope;
  disabled: boolean;
  writable: boolean;
  onClose: () => void;
  onSaved: (listing: ListingDetail) => void;
};

export function ListingEditorEntry({ listingId, ...props }: EditorProps & { listingId?: string }) {
  return listingId ? <ExistingListingEditor {...props} listingId={listingId} /> : <ListingEditor {...props} />;
}

function ExistingListingEditor({ listingId, ...props }: EditorProps & { listingId: string }) {
  const { t } = useTranslation("business");
  const current = useEcommerceListing(props.scope, listingId);
  const denied = isEcommerceAccessError(current.error);
  if (!current.data || denied) return (
    <BaseModal open title={t("business:ecommerce.web_listing")} onClose={props.onClose} size="lg">
      <StoreReadFeedback error={current.error} loading={current.isLoading} fetching={current.isFetching} retry={current.refetch} />
    </BaseModal>
  );
  return <ListingEditor {...props} listing={current.data} disabled={props.disabled || current.isFetching || current.isError}
    writable={props.writable && current.data.state === "draft"}
    readFeedback={<StoreReadFeedback error={current.error} loading={false} fetching={current.isFetching} retry={current.refetch} />}
    readCurrent={async () => {
      const result = await current.refetch();
      return result.isSuccess ? result.data : undefined;
    }} />;
}

function listingProducts(listing?: ListingDetail): Record<string, SkuCandidate> {
  return Object.fromEntries(listing?.variants.map(variant => [variant.productId, variant.product]) ?? []);
}

function ListingEditor({ scope, listing, disabled, writable, readFeedback, readCurrent, onClose, onSaved }: EditorProps & {
  listing?: ListingDetail;
  readFeedback?: ReactNode;
  readCurrent?: () => Promise<ListingDetail | undefined>;
}) {
  const { t } = useTranslation(["business", "core"]);
  const id = useId();
  const [baseline, setBaseline] = useState(listing);
  const [review, setReview] = useState<ListingDetail>();
  const [reading, setReading] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<Record<string, SkuCandidate>>({});
  const products = { ...listingProducts(baseline), ...listingProducts(listing), ...selectedProducts };
  const write = useEcommerceWrite<ListingDetail>(scope, "business:ecommerce.listing_saved");
  const form = useForm<ListingForm>({
    resolver: zodResolver(listingForm),
    defaultValues: listingFormValues(listing),
    mode: "onTouched",
  });
  const { isDirty, errors, submitCount } = form.formState;
  const conflict = write.error.code === "VERSION_CONFLICT"
    || Boolean(baseline && listing && BigInt(listing.version) > BigInt(baseline.version));
  const busy = write.pending || reading;
  const blocked = disabled || write.disabled || busy || !writable;
  const fieldsDisabled = blocked || write.uncertain;
  const loadingCurrent = reading || (disabled && Boolean(review));

  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, id);
  }, [form, write.error.fields, id]);

  const reviewCurrent = async () => {
    if (!readCurrent || blocked) return;
    setReading(true);
    try {
      const current = await readCurrent();
      if (current) setReview(current);
    } finally {
      setReading(false);
    }
  };
  const loadReviewed = () => {
    if (!review || loadingCurrent || review.id !== baseline?.id
      || (listing && BigInt(review.version) < BigInt(listing.version))) return;
    setBaseline(review);
    setSelectedProducts({});
    form.reset(listingFormValues(review));
    setReview(undefined);
    write.clearError();
  };
  const commit = async (values?: ListingForm) => {
    if (blocked) return;
    const saved = write.uncertain ? await write.retry()
      : (!conflict && values ? await write.save(saveListingCommand(scope, values, baseline)) : undefined);
    if (saved) onSaved(saved);
  };

  return (
    <BaseModal open size="lg" title={t(!listing ? "business:ecommerce.create_listing"
      : writable ? "business:ecommerce.edit_listing" : "business:ecommerce.read_listing")}
      onClose={() => { if (!busy) onClose(); }} showCloseButton={!busy} disableEscapeKeyDown={busy}
      actions={<>
        <Button onClick={onClose} disabled={busy}>{t(writable ? "core:cancel" : "core:close")}</Button>
        {writable && (conflict && !write.uncertain
          ? <Button variant="contained" disabled={blocked} loading={reading} onClick={() => { void reviewCurrent(); }}>
            {t("business:ecommerce.review_current")}
          </Button>
          : <Button variant="contained" type="submit" form={id} loading={write.pending}
            disabled={blocked || Boolean(baseline && !isDirty && !write.uncertain)}>
            {t(write.uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.save_listing")}
          </Button>)}
      </>}>
      <Stack component="form" id={id} noValidate spacing={2.5} onSubmit={event => {
        if (write.uncertain) { event.preventDefault(); void commit(); return; }
        void form.handleSubmit(commit, () => focusEcommerceError(id))(event);
      }}>
        {readFeedback}
        <StoreWriteFeedback message={write.message ?? (conflict ? t("business:ecommerce.version_conflict") : undefined)}
          uncertain={write.uncertain} />
        {submitCount > 0 && Object.keys(errors).length > 0 && <Alert severity="error">
          {t("business:ecommerce.listing_check_fields")}
        </Alert>}
        {review && <Alert severity="warning">
          <Stack spacing={1}>
            <Typography variant="body2">{t("business:ecommerce.listing_review_details", {
              version: review.version, title: review.title,
            })}</Typography>
            <CardActions><Button type="button" variant="outlined" disabled={loadingCurrent
              || Boolean(listing && BigInt(review.version) < BigInt(listing.version))} onClick={loadReviewed}>
              {t("business:ecommerce.listing_replace_with_review")}
            </Button></CardActions>
          </Stack>
        </Alert>}
        <FieldGrid>
          <EcommerceField control={form.control} name="title" label={t("business:ecommerce.listing_title")}
            required autoFocus={writable} disabled={fieldsDisabled} />
          <EcommerceField control={form.control} name="slug" label={t("business:ecommerce.listing_slug")}
            helperText={t("business:ecommerce.listing_slug_help")} required disabled={fieldsDisabled} />
        </FieldGrid>
        <EcommerceField control={form.control} name="summary" label={t("business:ecommerce.listing_summary")}
          disabled={fieldsDisabled} />
        <EcommerceField control={form.control} name="descriptionMarkdown" label={t("business:ecommerce.listing_description")}
          helperText={t("business:ecommerce.listing_description_help")} multiline minRows={3} maxRows={8} disabled={fieldsDisabled} />

        <Stack spacing={1.5}>
          <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{t("business:ecommerce.listing_seo")}</Typography>
          <FieldGrid>
            <EcommerceField control={form.control} name="seoTitle" label={t("business:ecommerce.listing_seo_title")}
              disabled={fieldsDisabled} />
            <EcommerceField control={form.control} name="seoDescription" label={t("business:ecommerce.listing_seo_description")}
              disabled={fieldsDisabled} />
          </FieldGrid>
        </Stack>
        <ListingOptionFields control={form.control} disabled={fieldsDisabled} />
        <ListingVariantFields scope={scope} control={form.control} setValue={form.setValue} disabled={fieldsDisabled}
          products={products} onSkuSelected={sku => setSelectedProducts(previous => ({ ...previous, [sku.id]: sku }))} />
      </Stack>
    </BaseModal>
  );
}
