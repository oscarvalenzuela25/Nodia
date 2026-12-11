import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListingPublication, PublicationAction, PublicationRequest } from "./editorialSchemas";
import type { ListingScope } from "./infrastructure/editorialServices";
import { publicationCommand } from "./infrastructure/editorialServices";
import { archiveListingCommand } from "./infrastructure/listingServices";
import { usePublicationRequest } from "./infrastructure/useEditorialServices";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { CardActions, SectionPanel } from "./styles";

export function ListingPublicationPanel({
  scope, publication, writable, archiveWritable, publicUrl, disabled, unsavedMedia, onPreview, onChanged,
}: {
  scope: ListingScope;
  publication: ListingPublication;
  writable: boolean;
  archiveWritable: boolean;
  publicUrl?: string;
  disabled: boolean;
  unsavedMedia: boolean;
  onPreview: () => void;
  onChanged: () => void;
}) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const [confirm, setConfirm] = useState<{ action: PublicationAction | "archive"; version: string }>();
  const [request, setRequest] = useState<PublicationRequest>();
  const processed = useRef("");
  const status = usePublicationRequest(scope, request?.id ?? "", request?.status === "preparing");
  const result = status.data ?? request;
  const preparing = result?.status === "preparing";
  const current = publication.current;
  const publicListingUrl = publicUrl && current && publication.hasCanonicalDomain
    && (publication.storeState === "active" || publication.storeState === "paused")
    ? publicUrl + "productos/" + encodeURIComponent(current.slug) : undefined;
  const archived = publication.issues.includes("LISTING_ARCHIVED");
  const canArchive = archiveWritable && !current && !archived;
  const publicationAction = confirm?.action === "archive" ? undefined : confirm?.action;
  const pendingDraft = Boolean(current && current.listingVersion !== publication.listingVersion);
  const blocked = disabled || unsavedMedia || preparing;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" });

  useEffect(() => {
    const remote = status.data;
    if (!remote || remote.status === "preparing" || processed.current === remote.id) return;
    processed.current = remote.id;
    onChanged();
  }, [status.data, onChanged]);

  const confirmAction = (action: PublicationAction | "archive") => setConfirm({ action, version: publication.listingVersion });
  const saved = (value: PublicationRequest) => {
    setRequest(value);
    setConfirm(undefined);
    if (value.status !== "preparing") onChanged();
  };

  return (
    <Stack spacing={2}>
      <SectionPanel variant="outlined">
        <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
          <Typography component="h3" variant="h6">{t("business:ecommerce.publication_current")}</Typography>
          <Chip size="small" variant="outlined" color={current ? "success" : "default"}
            label={t(current ? "business:ecommerce.publication_states.published"
              : archived ? "business:ecommerce.listing_status.archived" : "business:ecommerce.publication_draft")} />
        </Stack>
        {current ? (
          <Stack spacing={0.5}>
            <Typography variant="body2">
              {t("business:ecommerce.publication_revision", { revision: current.revision, version: current.listingVersion })}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              /{current.slug} · {date.format(new Date(current.createdAt))}
            </Typography>
          </Stack>
        ) : <Typography variant="body2" color="text.secondary">{t("business:ecommerce.publication_no_current")}</Typography>}
        {pendingDraft && <Alert severity="info">{t("business:ecommerce.publication_draft_pending")}</Alert>}
        {unsavedMedia && <Alert severity="warning">{t("business:ecommerce.publication_save_media_first")}</Alert>}
        {!current && !publication.revisions.length && <Typography variant="body2" color="text.secondary">
          {t("business:ecommerce.publication_eligible_count", { count: publication.eligibleVariants })}
        </Typography>}
        {publication.issues.map(issue => (
          <Alert severity="warning" key={issue}>{t("business:ecommerce.publication_issue." + issue, {
            defaultValue: t("business:ecommerce.publication_ineligible"),
          })}</Alert>
        ))}
        {result && (
          <Alert severity={result.status === "failed" ? "error" : result.status === "published" ? "success" : "info"}>
            {t("business:ecommerce.publication_states." + result.status)}
            {result.errorCode && (
              <Typography component="div" variant="body2">
                {t("business:ecommerce.publication_issue." + result.errorCode, {
                  defaultValue: t("business:ecommerce.publication_ineligible"),
                })}
              </Typography>
            )}
          </Alert>
        )}
        {request?.status === "preparing" && (
          <StoreReadFeedback error={status.error} loading={status.isLoading} fetching={status.isFetching} retry={status.refetch} />
        )}
        <CardActions>
          {publicListingUrl && <Button component="a" href={publicListingUrl} variant="outlined"
            target="_blank" rel="noopener noreferrer" disabled={disabled}>
            {t("business:ecommerce.open_public_listing")}
          </Button>}
          <Button variant="outlined" disabled={disabled} onClick={onPreview}>
            {t("business:ecommerce.editorial_preview")}
          </Button>
          {writable && <>
            <Button variant="contained" disabled={blocked || publication.issues.length > 0}
              onClick={() => confirmAction("publish")}>{t("business:ecommerce.publication_publish")}</Button>
            {current && (
              <Button variant="outlined" color="error" disabled={blocked} onClick={() => confirmAction("withdraw")}>
                {t("business:ecommerce.publication_withdraw")}
              </Button>
            )}
          </>}
          {canArchive && (
            <Button variant="outlined" color="error" disabled={blocked} onClick={() => confirmAction("archive")}>
              {t("business:ecommerce.publication_archive")}
            </Button>
          )}
        </CardActions>
      </SectionPanel>
      <SectionPanel variant="outlined">
        <Typography component="h3" variant="subtitle1">{t("business:ecommerce.publication_history")}</Typography>
        {!publication.revisions.length ? <Typography variant="body2" color="text.secondary">
          {t("business:ecommerce.publication_history_empty")}
        </Typography> : (
          <Stack component="ul" spacing={1} sx={{ m: 0, pl: 2 }}>
            {publication.revisions.map(revision => (
              <Typography component="li" variant="body2" key={revision.id}>
                {t("business:ecommerce.publication_revision", { revision: revision.revision, version: revision.listingVersion })}
                {" · "}{date.format(new Date(revision.createdAt))}
              </Typography>
            ))}
          </Stack>
        )}
      </SectionPanel>
      {confirm && publicationAction && writable && (
        <StoreActionDialog scope={scope} disabled={blocked}
          title={t("business:ecommerce.publication_confirm_" + publicationAction)}
          message={t("business:ecommerce.publication_confirm_" + publicationAction + "_help", { version: confirm.version })}
          confirmText={t("business:ecommerce.publication_" + publicationAction)}
          successMessage="business:ecommerce.publication_request_saved"
          command={reason => publicationCommand(scope, confirm.version, publicationAction, reason)}
          onClose={() => setConfirm(undefined)} onSaved={saved} onReviewCurrent={onChanged} />
      )}
      {confirm?.action === "archive" && archiveWritable && (
        <StoreActionDialog scope={scope} disabled={blocked || !canArchive}
          title={t("business:ecommerce.publication_confirm_archive")}
          message={t("business:ecommerce.publication_confirm_archive_help", { version: confirm.version })}
          confirmText={t("business:ecommerce.publication_archive")}
          successMessage="business:ecommerce.publication_archived"
          command={() => archiveListingCommand(scope, scope.listingId, confirm.version)}
          onClose={() => setConfirm(undefined)} onSaved={() => { setConfirm(undefined); onChanged(); }}
          onReviewCurrent={onChanged} />
      )}
    </Stack>
  );
}
