import { Alert, Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { ownsEcommerceSession, ecommerceKeys, useActiveEcommerce } from "./infrastructure/useServices";
import { ecommerceError, isEcommerceAccessError } from "./infrastructure/services";
import { contentPublicationKey, useBrandImages, useContentPreview, useContentPublications } from "./infrastructure/useContentServices";
import { publishContentCommand } from "./infrastructure/contentServices";
import type { ContentPublicationIntent } from "./infrastructure/contentServices";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { storefrontHref } from "./contentSchemas";
import type { ContentPublicationResult } from "./contentSchemas";
import type { StoreDetail } from "./adminSchemas";
import type { StoreScope } from "./types";
import { BrandImagePreview, ContentPreviewPanel } from "./ContentPreviewPanel";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, SectionPanel } from "./styles";

export function BrandImagePicker({ scope, currentId, onChoose, onClose }: {
  scope: StoreScope; currentId: string | null; onChoose: (id: string) => void; onClose: () => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const active = useActiveEcommerce(scope);
  const [history, setHistory] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState(currentId);
  const query = useBrandImages(scope, history.at(-1));
  const rows = active && !isEcommerceAccessError(query.error) ? query.data?.items : undefined;
  const item = rows?.find(image => image.id === selectedId);
  const next = query.data?.nextCursor;
  const busy = !active || query.isFetching || Boolean(query.error) || query.isPlaceholderData;

  const choose = () => {
    if (!busy && item && ownsEcommerceSession(scope)) onChoose(item.id);
  };
  return (
    <BaseModal open size="md" title={t("business:ecommerce.brand_image_picker")} onClose={onClose}
      actions={<>
        <Button onClick={onClose} variant="outlined">{t("core:cancel")}</Button>
        <Button onClick={choose} variant="contained" disabled={busy || !item}>{t("business:ecommerce.choose_brand_image")}</Button>
      </>}>
      <Stack spacing={2} aria-busy={query.isFetching}>
        <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
        {rows?.length === 0 && <Typography>{t("business:ecommerce.brand_images_empty")}</Typography>}
        {Boolean(rows?.length) && <CardActions role="group" aria-label={t("business:ecommerce.brand_image_picker")}>
          {rows?.map(image => (
            <Button key={image.id} variant={selectedId === image.id ? "contained" : "outlined"}
              aria-pressed={selectedId === image.id} disabled={busy} onClick={() => setSelectedId(image.id)}
              sx={{ whiteSpace: "normal", overflowWrap: "anywhere", minWidth: 0, textAlign: "left" }}>
              {image.listingTitle}{image.altText && " · " + image.altText}
            </Button>
          ))}
        </CardActions>}
        {item && !query.isPlaceholderData && <BrandImagePreview scope={scope} item={item} />}
        {(history.length > 0 || next) && <CardActions>
          <Button variant="outlined" disabled={busy || history.length === 0}
            onClick={() => setHistory(value => value.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
          <Button variant="outlined" disabled={busy || !next}
            onClick={() => { if (next) setHistory(value => [...value, next]); }}>{t("business:ecommerce.next")}</Button>
        </CardActions>}
      </Stack>
    </BaseModal>
  );
}

type ContentConfirmation = { intent: ContentPublicationIntent; revision: string };

export function ContentReviewDialog({
  scope, store, draftVersion, hasLocalChanges, onClose, onReviewCurrent,
}: {
  scope: StoreScope; store: StoreDetail; draftVersion: string; hasLocalChanges: boolean;
  onClose: () => void; onReviewCurrent: () => void;
}) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const client = useQueryClient();
  const active = useActiveEcommerce(scope);
  const [confirmation, setConfirmation] = useState<ContentConfirmation>();
  const enabled = active && store.state !== "retired" && store.capabilities.includes("content:publish");
  const publication = useContentPublications(scope, enabled);
  const preview = useContentPreview(scope, draftVersion, store.version, enabled);
  const write = useEcommerceWrite<ContentPublicationResult>(scope, "business:ecommerce.content_published");
  const scopeDenied = isEcommerceAccessError(publication.error) || isEcommerceAccessError(preview.error) || write.disabled;
  const publicState = enabled && !scopeDenied ? publication.data : undefined;
  const candidate = enabled && !scopeDenied ? preview.data : undefined;
  const current = publicState?.current;
  const changed = Boolean(publicState && (publicState.draftVersion !== draftVersion || publicState.storeVersion !== store.version));
  const conflict = changed || write.error.code === "VERSION_CONFLICT" || ecommerceError(preview.error).code === "VERSION_CONFLICT";
  const confirmedRevisionChanged = confirmation?.intent.expectedPublicationRevision !== (current?.revision ?? "0");
  const refreshing = publication.isFetching || preview.isFetching;
  const ready = Boolean(publicState && !scopeDenied && !publication.error && !refreshing && !conflict);
  const canPublish = Boolean(ready && candidate && !preview.error && !Object.keys(candidate.issues).length);
  const publicUrl = enabled && !scopeDenied && storefrontHref({ ...store, hasPublication: Boolean(current) });
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, { dateStyle: "medium", timeStyle: "short" });

  const begin = (target?: { id: string; revision: string }) => {
    if (!ready || write.pending || write.uncertain || (!target && !canPublish)) return;
    const versions = { expectedVersion: draftVersion, expectedStoreVersion: store.version, expectedPublicationRevision: current?.revision ?? "0" };
    setConfirmation(target
      ? { intent: { ...versions, action: "restore", targetRevisionId: target.id }, revision: target.revision }
      : { intent: { ...versions, action: "publish" }, revision: draftVersion });
  };

  const commit = async () => {
    if (!confirmation || !enabled || scopeDenied || write.pending) return;
    if (!write.uncertain && (!ready || confirmedRevisionChanged || (confirmation.intent.action === "publish" && !canPublish))) return;
    const saved = write.uncertain ? await write.retry() : await write.save(publishContentCommand(scope, confirmation.intent));
    if (!saved) return;
    setConfirmation(undefined);
    await Promise.all([
      client.invalidateQueries({ queryKey: contentPublicationKey(scope), exact: true }),
      client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true }),
    ]);
  };

  const restore = confirmation?.intent.action === "restore";
  const close = () => { if (!write.pending) onClose(); };
  return (
    <BaseModal open size="lg" title={t("business:ecommerce.content_review_title")}
      subtitle={t("business:ecommerce.content_preview_revision", { version: draftVersion })}
      onClose={close} disableEscapeKeyDown={write.pending} showCloseButton={!write.pending}
      actions={<>
        <Button onClick={confirmation && !write.uncertain
          ? () => { setConfirmation(undefined); write.clearError(); }
          : close} disabled={write.pending} variant="outlined">
          {t(confirmation && !write.uncertain ? "core:cancel" : "core:close")}
        </Button>
        {confirmation ? <Button onClick={() => { void commit(); }} variant="contained" loading={write.pending}
          disabled={!enabled || scopeDenied || (!write.uncertain && (!ready || confirmedRevisionChanged
            || (!restore && !canPublish)))}>
          {t(write.uncertain ? "business:ecommerce.recover_save"
            : restore ? "business:ecommerce.restore_content" : "business:ecommerce.publish_content")}
        </Button> : <Button onClick={() => begin()} variant="contained" disabled={!canPublish}>
          {t("business:ecommerce.publish_content")}
        </Button>}
      </>}>
      <Stack spacing={2} aria-busy={refreshing || write.pending}>
        {(!enabled || scopeDenied) && <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>}
        {enabled && !scopeDenied && <>
          <StoreReadFeedback error={publication.error} loading={publication.isLoading} fetching={publication.isFetching} retry={publication.refetch} />
          <StoreReadFeedback error={conflict ? undefined : preview.error} loading={preview.isLoading}
            fetching={preview.isFetching} retry={preview.refetch} />
          {hasLocalChanges && <Alert severity="info">{t("business:ecommerce.preview_saved_only")}</Alert>}
          {(conflict || (confirmation && confirmedRevisionChanged)) && !write.uncertain && (
            <Alert severity="warning" action={
              <Button onClick={onReviewCurrent} disabled={write.pending}>{t("business:ecommerce.review_current")}</Button>
            }>{t("business:ecommerce.version_conflict")}</Alert>
          )}
          <StoreWriteFeedback message={conflict ? undefined : write.message} uncertain={write.uncertain} />
          <ContentFieldIssues fields={write.error.fields} />
          {confirmation && <Alert severity="warning">{t(restore
            ? "business:ecommerce.restore_content_confirm" : "business:ecommerce.publish_content_confirm",
          { revision: confirmation.revision })}</Alert>}
          {candidate && <>
            <ContentFieldIssues fields={candidate.issues} />
            <ContentPreviewPanel scope={scope} projection={candidate.projection} catalog={candidate.catalog} />
          </>}
          {publicState && (
            <SectionPanel variant="outlined">
              <Typography component="h3" variant="h6">{t("business:ecommerce.publication_history")}</Typography>
              <Typography variant="body2">
                {current ? t("business:ecommerce.content_current_revision", { revision: current.revision })
                  : t("business:ecommerce.store_publication_missing")}
              </Typography>
              {publicUrl && <Button component="a" href={publicUrl} target="_blank" rel="noopener noreferrer" variant="outlined"
                sx={{ alignSelf: { sm: "start" } }}>{t("business:ecommerce.open_storefront")}</Button>}
              {publicState.history.length ? <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: "none" }}>
                {publicState.history.map(item => (
                  <Stack component="li" key={item.id} direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1}
                    sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, minWidth: 0 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography component="p" variant="body2">
                        {t("business:ecommerce.version_label", { version: item.revision })} · {date.format(new Date(item.publishedAt))}
                      </Typography>
                      {item.id === current?.id && <Chip size="small" label={t("business:ecommerce.content_current")} />}
                    </Box>
                    {item.id !== current?.id && (
                      <Button variant="outlined" disabled={!ready || Boolean(confirmation) || write.pending}
                        onClick={() => begin(item)}>
                        {t("business:ecommerce.restore_content")} {item.revision}
                      </Button>
                    )}
                  </Stack>
                ))}
              </Stack> : <Typography color="text.secondary" variant="body2">{t("business:ecommerce.content_history_empty")}</Typography>}
            </SectionPanel>
          )}
        </>}
      </Stack>
    </BaseModal>
  );
}

function ContentFieldIssues({ fields }: { fields?: Record<string, string> }) {
  const { t } = useTranslation("business");
  const entries = Object.entries(fields ?? {});
  if (!entries.length) return null;
  return (
    <Alert severity="warning">
      <Typography component="p" sx={{ fontWeight: 600 }}>{t("business:ecommerce.content_needs_review")}</Typography>
      <Box component="ul" sx={{ my: 0.5, pl: 2 }}>
        {entries.map(([path, code]) => {
          const [, group, field] = path.split(".");
          const appearanceField = path.startsWith("appearance.") ? group : undefined;
          const key = appearanceField
            ? `business:ecommerce.appearance_fields.${appearanceField}`
            : field ? `business:ecommerce.sections.${group}` : "business:ecommerce.content";
          const label = t(key, { defaultValue: t("business:ecommerce.content") });
          return <li key={path}>{label} · {t(code, { defaultValue: t("business:ecommerce.invalid_input") })}</li>;
        })}
      </Box>
    </Alert>
  );
}
