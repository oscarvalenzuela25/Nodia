import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useId, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import {
  maxMediaItems, mediaMime,
} from "./editorialSchemas";
import type { ListingMedia, MediaForm, MediaItem, MediaUpload } from "./editorialSchemas";
import type { useListingMediaUpload } from "./hooks/useListingMediaUpload";
import type { ListingScope } from "./infrastructure/editorialServices";
import { EcommerceField } from "./EcommerceField";
import { OrderActions } from "./ListingOptionFields";
import { ListingMediaSourcePicker } from "./ListingMediaSourcePicker";
import { ListingMediaPreview } from "./ListingMediaPreview";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, CategoryCard, SectionPanel } from "./styles";

type UploadState = ReturnType<typeof useListingMediaUpload>;

export function ListingMediaGallery({
  scope, form, media, upload, editable, disabled, conflict, pending, uncertain, error, onSubmit, onReview, onReload,
}: {
  scope: ListingScope;
  form: UseFormReturn<MediaForm>;
  media: ListingMedia;
  upload: UploadState;
  editable: boolean;
  disabled: boolean;
  conflict: boolean;
  pending: boolean;
  uncertain: boolean;
  error?: string;
  onSubmit: (formId: string) => void;
  onReview: () => void;
  onReload: () => void;
}) {
  const { t } = useTranslation("business");
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const fileTarget = useRef<string | undefined>(undefined);
  const [picker, setPicker] = useState(false);
  const [preview, setPreview] = useState<MediaItem>();
  const fields = useFieldArray({ control: form.control, name: "items" });
  const items = useWatch({ control: form.control, name: "items" });
  const { isDirty, submitCount, errors } = form.formState;
  const observed = upload.status.data;
  const attached = new Set(items.map(item => item.mediaId));
  const available = new Map(media.uploads.map(item => [item.uploadId, item]));
  if (observed) available.set(observed.uploadId, observed);
  const uploads = [...available.values()].filter(item => !attached.has(item.uploadId));
  const editsBlocked = disabled || !editable || conflict || pending || uncertain || upload.pending;
  const full = items.length >= maxMediaItems;

  const chooseFile = (uploadId?: string) => {
    fileTarget.current = uploadId;
    input.current?.click();
  };

  const selectedFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selection = event.currentTarget.files?.item(0);
    event.currentTarget.value = "";
    if (selection) void upload.file(selection, fileTarget.current);
  };

  const add = (item: MediaUpload) => {
    if (item.state !== "ready" || !item.dimensions || full || attached.has(item.uploadId) || editsBlocked) return;
    fields.append({ mediaId: item.uploadId, altText: "", ...item.dimensions }, { shouldFocus: false });
  };

  return (
    <Stack spacing={2} aria-busy={pending || upload.pending}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
        <Typography component="h3" variant="h6">{t("business:ecommerce.media_gallery")}</Typography>
        <Typography color="text.secondary" variant="body2">
          {t("business:ecommerce.media_count", { count: items.length, max: maxMediaItems })}
        </Typography>
      </Stack>

      {editable && <>
        {(error || conflict) && <StoreWriteFeedback message={error ?? t("business:ecommerce.version_conflict")} uncertain={uncertain} />}
        {conflict && !uncertain && (
          <Alert severity="warning">
            <Stack spacing={1}>
              {t("business:ecommerce.media_review_help")}
              <CardActions>
                <Button variant="outlined" disabled={disabled || pending} onClick={onReview}>
                  {t("business:ecommerce.media_load_current")}
                </Button>
              </CardActions>
            </Stack>
          </Alert>
        )}
        <Stack spacing={1}>
          <input ref={input} type="file" accept={mediaMime.options.join(",")} hidden disabled={editsBlocked} onChange={selectedFile} />
          <CardActions>
            <Button variant="outlined" disabled={editsBlocked || upload.disabled || upload.canRetry || full}
              onClick={() => chooseFile()}>{t("business:ecommerce.media_upload")}</Button>
            <Button variant="outlined" disabled={editsBlocked || upload.disabled || upload.canRetry || full}
              onClick={() => setPicker(true)}>{t("business:ecommerce.media_reuse_product")}</Button>
            <Button variant="outlined" disabled={disabled || pending || upload.pending || uncertain} onClick={onReload}>
              {t("business:ecommerce.media_refresh_uploads")}
            </Button>
          </CardActions>
          <Typography variant="caption" color="text.secondary">{t("business:ecommerce.media_upload_limits")}</Typography>
          {!picker && <StoreWriteFeedback message={upload.message} uncertain={upload.uncertain} />}
          {!picker && upload.canRetry && <CardActions>
            <Button variant="outlined" disabled={editsBlocked || upload.disabled} loading={upload.pending}
              onClick={() => { void upload.retry(); }}>{t("business:ecommerce.media_retry")}</Button>
          </CardActions>}
        </Stack>
      </>}

      {editable && uploads.length > 0 && (
        <Stack spacing={1.5}>
          <Typography component="h4" variant="subtitle2">{t("business:ecommerce.media_uploads")}</Typography>
          {uploads.map(item => (
            <CategoryCard variant="outlined" key={item.uploadId}>
              <Stack spacing={0.5} sx={{ minWidth: 0, alignItems: "flex-start" }} aria-live="polite">
                <Chip label={t("business:ecommerce.media_state." + item.state)} size="small"
                  color={item.state === "ready" ? "success" : item.state === "rejected" ? "error" : "default"} />
                {item.dimensions && (
                  <Typography variant="caption" color="text.secondary">
                    {t("business:ecommerce.media_dimensions", item.dimensions)}
                  </Typography>
                )}
                {item.errorCode && (
                  <Typography variant="body2" color="error">
                    {t("business:ecommerce.media_issue." + item.errorCode, {
                      defaultValue: t("business:ecommerce.media_prepare_failed"),
                    })}
                  </Typography>
                )}
                {upload.watchId === item.uploadId && upload.status.isError && (
                  <StoreReadFeedback error={upload.status.error} loading={false} fetching={upload.status.isFetching}
                    retry={upload.status.refetch} />
                )}
              </Stack>
              <CardActions>
                {item.state === "ready" ? (
                  <Button variant="outlined" disabled={editsBlocked || full} onClick={() => add(item)}>
                    {t("business:ecommerce.media_add_to_gallery")}
                  </Button>
                ) : (
                  <Button variant="outlined" disabled={disabled || pending || upload.pending
                    || (upload.watchId === item.uploadId && upload.status.isFetching)}
                    onClick={() => upload.watch(item.uploadId)}>{t("business:ecommerce.media_check_status")}</Button>
                )}
                {item.state === "pending" && (
                  <Button variant="outlined" disabled={editsBlocked || upload.disabled || upload.canRetry}
                    onClick={() => chooseFile(item.uploadId)}>{t("business:ecommerce.media_complete_upload")}</Button>
                )}
              </CardActions>
            </CategoryCard>
          ))}
        </Stack>
      )}

      <Stack id={id} component="form" noValidate spacing={1.5} onSubmit={event => { event.preventDefault(); onSubmit(id); }}>
        {!items.length && <Alert severity="info">{t("business:ecommerce.media_empty")}</Alert>}
        {fields.fields.map((item, index) => {
          const label = t(index === 0 ? "business:ecommerce.media_cover" : "business:ecommerce.media_position", { position: index + 1 });
          return (
            <SectionPanel key={item.id} variant="outlined">
              <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography component="h4" variant="subtitle2" sx={{ flexGrow: 1 }}>{label}</Typography>
                {editable && (
                  <OrderActions label={label} disabled={editsBlocked} canMoveUp={index > 0} canMoveDown={index < items.length - 1}
                    canRemove up={() => fields.move(index, index - 1)} down={() => fields.move(index, index + 1)}
                    remove={() => fields.remove(index)} />
                )}
              </Stack>
              {editable
                ? <EcommerceField name={`items.${index}.altText`} control={form.control} required disabled={editsBlocked}
                  label={t("business:ecommerce.media_alt")} />
                : <Typography variant="body2">{items[index].altText}</Typography>}
              <CardActions>
                <Button type="button" variant="outlined" disabled={disabled || pending || upload.pending}
                  onClick={() => setPreview({ ...items[index], position: index + 1 })}>
                  {t("business:ecommerce.media_view_image")}
                </Button>
              </CardActions>
            </SectionPanel>
          );
        })}
        {editable && submitCount > 0 && Boolean(errors.items) &&
          <Alert severity="error">{t("business:ecommerce.media_check_fields")}</Alert>}
        {editable && <CardActions>
          <Button type="submit" variant="contained" disabled={disabled || conflict && !uncertain ||
            upload.pending || pending || (!isDirty && !uncertain)} loading={pending}>
            {t(uncertain ? "business:ecommerce.recover_save" : "business:ecommerce.media_save")}
          </Button>
        </CardActions>}
      </Stack>

      {picker && <ListingMediaSourcePicker scope={scope} disabled={editsBlocked || upload.disabled} pending={upload.pending}
        message={upload.message} uncertain={upload.uncertain} onPick={imageId => {
          void upload.productImage(imageId).then(result => { if (result) setPicker(false); });
        }} onRetry={() => { void upload.retry().then(result => { if (result) setPicker(false); }); }}
        onClose={() => { if (!upload.pending) setPicker(false); }} />}
      {preview && <BaseModal open title={t("business:ecommerce.media_view_image")} onClose={() => setPreview(undefined)}
        actions={<Button onClick={() => setPreview(undefined)}>{t("core:close")}</Button>}>
        <ListingMediaPreview scope={scope} item={preview} />
      </BaseModal>}
    </Stack>
  );

}
