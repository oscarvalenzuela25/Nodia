import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack, Tab, Tabs } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import { ListingMediaGallery } from "./ListingMediaGallery";
import { ListingPublicationPanel } from "./ListingPublicationPanel";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { focusEcommerceError } from "./formErrors";
import type { ListingDetail } from "./listingSchemas";
import { mediaForm } from "./editorialSchemas";
import type { ListingMedia, ListingPublication, MediaForm } from "./editorialSchemas";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { useListingMediaUpload } from "./hooks/useListingMediaUpload";
import { saveMediaCommand } from "./infrastructure/editorialServices";
import type { ListingScope } from "./infrastructure/editorialServices";
import { editorialKeys, useListingMedia, useListingPublication } from "./infrastructure/useEditorialServices";
import { useEcommerceListing } from "./infrastructure/useListingServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { ecommerceKeys } from "./infrastructure/useServices";

type EditorialProps = {
  scope: ListingScope;
  busy: boolean;
  mediaWritable: boolean;
  publishWritable: boolean;
  publicUrl?: string;
  onClose: () => void;
};

export function ListingEditorialEntry(props: EditorialProps) {
  const { t } = useTranslation("business");
  const listing = useEcommerceListing(props.scope, props.scope.listingId);
  const media = useListingMedia(props.scope);
  const publication = useListingPublication(props.scope);
  const queries = [listing, media, publication];
  const denied = queries.find(query => isEcommerceAccessError(query.error));
  const error = denied?.error ?? queries.find(query => query.error)?.error;
  const fetching = queries.some(query => query.isFetching);
  const initialFetch = queries.some(query => query.isFetching && !query.isFetchedAfterMount);
  const loading = queries.some(query => query.isLoading);
  const retry = () => {
    for (const query of queries) if (query.isError) void query.refetch();
  };
  const refetch = async () => {
    const [current] = await Promise.all([media.refetch(), publication.refetch(), listing.refetch()]);
    return !current.isError ? current.data : undefined;
  };

  if (!denied && !initialFetch && listing.data && media.data && publication.data) {
    const data = { listing: listing.data, media: media.data, publication: publication.data };
    const sameVersion = data.listing.version === data.media.listingVersion
      && data.listing.version === data.publication.listingVersion;
    return (
      <ListingEditorialWorkspace {...props} {...data} busy={props.busy || fetching || Boolean(error) || !sameVersion} refetch={refetch}
        feedback={<>
          <StoreReadFeedback error={error} loading={false} fetching={fetching} retry={retry} />
          {!sameVersion && !fetching && <Alert severity="warning" action={
            <Button color="inherit" onClick={() => { void refetch(); }}>{t("business:ecommerce.review_current")}</Button>
          }>{t("business:ecommerce.editorial_refresh_version")}</Alert>}
        </>} />
    );
  }

  return (
    <BaseModal open title={t("business:ecommerce.editorial_open")} size="lg" onClose={props.onClose}>
      <StoreReadFeedback error={error} loading={loading} fetching={fetching} retry={retry} />
    </BaseModal>
  );
}

type TabKey = "media" | "publication";

function ListingEditorialWorkspace({
  scope, listing, media, publication, mediaWritable, publishWritable, publicUrl, busy, feedback, refetch, onClose,
}: EditorialProps & {
  listing: ListingDetail;
  media: ListingMedia;
  publication: ListingPublication;
  feedback: ReactNode;
  refetch: () => Promise<ListingMedia | undefined>;
}) {
  const { t } = useTranslation(["business", "core"]);
  const client = useQueryClient();
  const tabsId = useId();
  const [tab, setTab] = useState<TabKey>(mediaWritable ? "media" : "publication");
  const [preview, setPreview] = useState(false);
  const [attributes, setAttributes] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [baseline, setBaseline] = useState(media.listingVersion);
  const [reviewing, setReviewing] = useState(false);
  const editable = mediaWritable && listing.state !== "archived" && publication.storeState !== "retired";
  const write = useEcommerceWrite<ListingMedia>(scope, "business:ecommerce.media_saved");
  const uploadDisabled = busy || !editable || baseline !== media.listingVersion || write.pending || write.uncertain;
  const upload = useListingMediaUpload(scope, baseline, uploadDisabled, tab === "media" && editable);
  const form = useForm<MediaForm>({ resolver: zodResolver(mediaForm), defaultValues: { items: media.items } });
  const dirty = form.formState.isDirty;
  const conflict = BigInt(media.listingVersion) > BigInt(baseline) || write.error.code === "VERSION_CONFLICT";
  const blocking = write.pending || upload.pending || reviewing;

  const resetGallery = (current: ListingMedia) => {
    form.reset({ items: current.items });
    setBaseline(current.listingVersion);
    write.clearError();
  };

  const review = async (discard = false) => {
    setReviewing(true);
    try {
      const current = await refetch();
      if (current && (discard || !dirty)) resetGallery(current);
    } finally {
      setReviewing(false);
    }
  };

  const saved = (result: ListingMedia) => {
    client.setQueryData<ListingMedia>(editorialKeys.media(scope), old =>
      old && BigInt(old.listingVersion) > BigInt(result.listingVersion) ? old : result);
    resetGallery(result);
    void client.invalidateQueries({ queryKey: editorialKeys.publication(scope), exact: true });
    void client.invalidateQueries({ queryKey: ecommerceKeys.listing(scope, scope.listingId), exact: true });
  };

  const save = (formId: string) => {
    if (!editable || busy || blocking || write.disabled || (conflict && !write.uncertain)) return;
    if (write.uncertain) {
      void write.retry().then(result => { if (result) saved(result); });
      return;
    }
    void form.handleSubmit(async ({ items }) => {
      const order = items.map(({ mediaId, altText }, index) => ({ mediaId, altText, position: index + 1 }));
      const result = await write.save(saveMediaCommand(scope, baseline, order));
      if (result) saved(result);
    }, () => focusEcommerceError(formId))();
  };

  const close = () => {
    if (blocking) return;
    if (dirty || write.uncertain) setConfirmClose(true);
    else onClose();
  };

  return (
    <BaseModal open size="lg" title={t("business:ecommerce.editorial_open")} subtitle={listing.title} onClose={close}
      showCloseButton={!blocking} disableEscapeKeyDown={blocking}
      actions={<Button disabled={blocking} onClick={close}>{t("core:close")}</Button>}>
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        {feedback}
        <Tabs value={tab} onChange={(_event, value: TabKey) => setTab(value)} variant="scrollable"
          scrollButtons="auto" aria-label={t("business:ecommerce.editorial_open")}>
          {(["media", "publication"] as const).map(key => (
            <Tab key={key} value={key} label={t("business:ecommerce.editorial_tab." + key)} disabled={blocking}
              id={tabsId + "-" + key} aria-controls={tabsId + "-" + key + "-panel"} />
          ))}
        </Tabs>
        <div hidden={tab !== "media"} role="tabpanel" id={tabsId + "-media-panel"} aria-labelledby={tabsId + "-media"}>
          {tab === "media" && (
            <ListingMediaGallery scope={scope} form={form} media={media} upload={upload} editable={editable}
              disabled={busy || reviewing || write.disabled} pending={write.pending} uncertain={write.uncertain}
              conflict={conflict} error={write.message} onSubmit={save}
              onReview={() => { void review(true); }} onReload={() => { void review(); }} />
          )}
        </div>
        <div hidden={tab !== "publication"} role="tabpanel" id={tabsId + "-publication-panel"}
          aria-labelledby={tabsId + "-publication"}>
          <ListingPublicationPanel scope={scope} publication={publication} writable={publishWritable} archiveWritable={editable}
            publicUrl={publicUrl}
            disabled={busy || blocking || tab !== "publication"} unsavedMedia={dirty || write.uncertain} onPreview={() => setPreview(true)}
            onChanged={() => {
              void client.invalidateQueries({ queryKey: ecommerceKeys.listings(scope) });
              void review();
            }} />
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ mt: 2 }}>
            <Button variant="outlined" disabled={busy || blocking || tab !== "publication"}
              onClick={() => setAttributes(true)}>{t("business:ecommerce.listing_attributes")}</Button>
          </Stack>
        </div>
      </Stack>
      {preview && <ListingPreviewDialog scope={scope} listing={listing} images={media.items} onClose={() => setPreview(false)} />}
      {attributes && <ListingAttributesEntry scope={scope} listing={listing} writable={editable}
        busy={busy || blocking} onClose={() => setAttributes(false)} />}
      {confirmClose && (
        <ConfirmDialog open title={t("business:ecommerce.media_discard_heading")}
          message={t("business:ecommerce.media_discard_help")} confirmText={t("business:ecommerce.discard_and_leave")}
          onClose={() => setConfirmClose(false)} onConfirm={onClose} autoFocusCancel closeOnEscape />
      )}
    </BaseModal>
  );
}

function ListingAttributesEntry(props: {
  scope: ListingScope;
  listing: ListingDetail;
  writable: boolean;
  busy: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "listing-attributes"],
    queryFn: async ({ signal }) => {
      const { ListingAttributesEditor } = await import("./ListingAttributesEditor");
      signal.throwIfAborted();
      return ListingAttributesEditor;
    },
    retry: false, staleTime: Infinity, gcTime: Infinity, networkMode: "always",
  });
  const Editor = entry.data;
  return Editor ? <Editor {...props} /> : (
    <BaseModal open title={t("business:ecommerce.listing_attributes")} onClose={props.onClose}>
      <StoreReadFeedback error={entry.error} loading={entry.isLoading} fetching={entry.isFetching} retry={entry.refetch} />
    </BaseModal>
  );
}

function ListingPreviewDialog({ scope, listing, images, onClose }: {
  scope: ListingScope;
  listing: ListingDetail;
  images: ListingMedia["items"];
  onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "listing-preview"],
    queryFn: async ({ signal }) => {
      const { ListingPreview } = await import("./ListingPreview");
      signal.throwIfAborted();
      return ListingPreview;
    },
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
  });
  const Preview = entry.data;
  return Preview ? <Preview scope={scope} listing={listing} images={images} onClose={onClose} /> : (
    <BaseModal open title={t("business:ecommerce.editorial_preview")} onClose={onClose}>
      <StoreReadFeedback error={entry.error} loading={entry.isLoading} fetching={entry.isFetching} retry={entry.refetch} />
    </BaseModal>
  );
}
