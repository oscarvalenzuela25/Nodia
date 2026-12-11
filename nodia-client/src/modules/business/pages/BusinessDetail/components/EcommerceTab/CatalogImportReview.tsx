import { Alert, Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import { CatalogImportGroups, CatalogImportIssues } from "./CatalogImportGroups";
import { maxCatalogSelection } from "./catalogTransferSchemas";
import type { CatalogGroupState, CatalogTransferGroup, CatalogTransferSummary, ConfirmCatalogImportReply } from "./catalogTransferSchemas";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { confirmCatalogImportCommand } from "./infrastructure/catalogTransferServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { transferKeys, useCatalogDownload, useCatalogImport, useCatalogImportGroups } from "./infrastructure/useCatalogTransferServices";
import { ecommerceKeys } from "./infrastructure/useServices";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

type Selection = {
  version: string;
  digest: string;
  items: ReadonlyMap<string, string>;
};

const canReview = (state?: CatalogTransferSummary["state"]) =>
  state === "review" || state === "completed" || state === "blocked_authority";

export function CatalogImportReview({ scope, id, busy }: { scope: StoreScope; id: string; busy: boolean }) {
  const { t, i18n } = useTranslation("business");
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [selection, setSelection] = useState<Selection>();
  const [confirmation, setConfirmation] = useState<Selection>();
  const [receipt, setReceipt] = useState<string>();
  const [filter, setFilter] = useState<CatalogGroupState>();
  const [cursors, setCursors] = useState<string[]>([]);
  const read = useCatalogImport(scope, id, !busy);
  const download = useCatalogDownload(scope);
  const write = useEcommerceWrite<ConfirmCatalogImportReply>(scope, "business:ecommerce.transfer_confirm_accepted");
  const summary = isEcommerceAccessError(read.error) ? undefined : read.data;
  const digest = summary?.reviewDigest;
  const totals = summary?.totals;
  const state = summary?.state;
  const marker = [summary?.reviewVersion, state, totals?.selectedGroups, totals?.committedGroups, totals?.conflictGroups].join(":");
  const canReadGroups = Boolean(digest) && state !== "expired" && state !== "failed";
  const groups = useCatalogImportGroups(scope, id, filter, cursors.at(-1), marker, canReadGroups && !busy);
  const denied = isEcommerceAccessError(read.error) || isEcommerceAccessError(groups.error);
  const selected = selection && selection.version === summary?.reviewVersion && selection.digest === digest
    ? selection.items : undefined;
  const blocked = busy || denied || write.disabled || write.pending || read.isFetching || Boolean(read.error);
  const selectableTotal = (totals?.validGroups ?? 0) + (state === "blocked_authority" ? totals?.selectedGroups ?? 0 : 0);
  const canConfirm = Boolean(digest) && canReview(state) && selectableTotal > 0;
  const selectionFull = (selected?.size ?? 0) >= maxCatalogSelection;
  const conflict = write.error.code === "IMPORT_REVIEW_CHANGED" || write.error.code === "IMPORT_GROUP_NOT_SELECTABLE"
    || Boolean(confirmation && (confirmation.version !== summary?.reviewVersion || confirmation.digest !== digest));
  const groupsUnavailable = groups.isFetching || groups.isPlaceholderData || Boolean(groups.error);
  const links = new URLSearchParams(params);
  links.set("section", "products");
  links.delete("ecommerceView");
  const productsUrl = "?" + links.toString();

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  const { actorId, businessId, storeId, sessionVersion, delegated } = scope;
  useEffect(() => {
    if (denied) {
      const currentScope = { actorId, businessId, storeId, sessionVersion, delegated };
      void queryClient.invalidateQueries({ queryKey: ecommerceKeys.detail(currentScope), exact: true });
    }
  }, [denied, queryClient, actorId, businessId, storeId, sessionVersion, delegated]);

  const select = (group: CatalogTransferGroup, checked: boolean) => {
    if (!summary || !digest || !canConfirm || blocked || groupsUnavailable) return;
    const items = new Map(selected);
    if (checked && !selectionFull) items.set(group.key, group.title || group.slug || group.key);
    if (!checked) items.delete(group.key);
    setSelection({ version: summary.reviewVersion, digest, items });
  };
  const openConfirmation = () => {
    if (!selection || !selected?.size || blocked || groupsUnavailable || !canConfirm) return;
    write.clearError();
    setConfirmation(selection);
  };
  const confirm = async () => {
    if (!confirmation || !summary || blocked || denied) return;
    if (conflict && !write.uncertain) {
      await read.refetch();
      await queryClient.invalidateQueries({ queryKey: transferKeys.groups(scope, id) });
      setConfirmation(undefined);
      setSelection(undefined);
      return;
    }
    const result = write.uncertain ? await write.retry() : await write.save(confirmCatalogImportCommand(
      scope, { id, reviewVersion: confirmation.version }, confirmation.digest, [...confirmation.items.keys()],
    ));
    if (!result) return;
    setReceipt(result.confirmationId);
    setConfirmation(undefined);
    setSelection(undefined);
    queryClient.setQueryData<CatalogTransferSummary>(transferKeys.summary(scope, id), previous =>
      previous && { ...previous, state: result.state });
    void queryClient.invalidateQueries({ queryKey: transferKeys.summary(scope, id), exact: true });
    void queryClient.invalidateQueries({ queryKey: transferKeys.history(scope), exact: true });
    void queryClient.invalidateQueries({ queryKey: ecommerceKeys.listings(scope) });
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };
  const summaryAt = (iso: string) => new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: "medium", timeStyle: "short",
  }).format(new Date(iso));

  return (
    <Stack spacing={2}>
      <SectionPanel variant="outlined" aria-busy={read.isFetching}>
        <Typography component="h3" variant="h6" ref={titleRef} tabIndex={-1}>
          {t("business:ecommerce.transfer_review_title")}
        </Typography>
        <StoreReadFeedback error={read.error ?? (denied ? groups.error : undefined)} loading={read.isLoading}
          fetching={read.isFetching} retry={read.refetch} />
        {!denied && summary && (
          <>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }} role="status">
              <Chip label={t(`business:ecommerce.transfer_state.${summary.state}`)} size="small" />
              <Chip label={t(`business:ecommerce.transfer_format.${summary.format}`)} size="small" variant="outlined" />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t("business:ecommerce.transfer_expires", { date: summaryAt(summary.expiresAt) })}
            </Typography>
            {summary.failureCode && <Alert severity="error">
              <CatalogImportIssues issues={[{ code: summary.failureCode }]} />
            </Alert>}
            {summary.state === "blocked_authority" && <Alert severity="warning">
              {t("business:ecommerce.transfer_authority_help")}
            </Alert>}
            {summary.state === "expired" && <Alert severity="info">{t("business:ecommerce.transfer_expired_help")}</Alert>}
            {summary.state === "validating" && <Alert severity="info">{t("business:ecommerce.transfer_validating_help")}</Alert>}
            {summary.state === "applying" && <Alert severity="info">{t("business:ecommerce.transfer_applying_help")}</Alert>}
            {digest && <>
              <Typography variant="body2">
                {t("business:ecommerce.transfer_totals", { ...summary.totals })}
              </Typography>
              {summary.warnings.length > 0 && <Alert severity="warning"><CatalogImportIssues issues={summary.warnings} /></Alert>}
              {(summary.format === "shopify_products_v1" || summary.totals.invalidGroups > 0) && (
                <Stack spacing={1}>
                  <Typography variant="body2" color="text.secondary">
                    {t(summary.format === "shopify_products_v1"
                      ? "business:ecommerce.transfer_shopify_products_help" : "business:ecommerce.transfer_products_help")}
                  </Typography>
                  <CardActions>
                    {summary.format === "shopify_products_v1" && (
                      <Button variant="outlined" disabled={blocked || download.disabled} loading={download.pending}
                        onClick={() => { void download.run({ kind: "products", importId: id }, "productos-shopify.csv"); }}>
                        {t("business:ecommerce.transfer_products_csv")}
                      </Button>
                    )}
                    <Button variant="outlined" component={Link} to={productsUrl} disabled={blocked || download.pending}>
                      {t("business:ecommerce.transfer_open_products")}
                    </Button>
                  </CardActions>
                  <StoreWriteFeedback message={download.message} uncertain={false} />
                </Stack>
              )}
            </>}
            {receipt && <Typography variant="body2" color="text.secondary" role="status">
              {t("business:ecommerce.transfer_receipt", { id: receipt })}
            </Typography>}
          </>
        )}
      </SectionPanel>

      {!denied && summary && canReadGroups && (
        <>
          <CatalogImportGroups summary={summary} query={groups} filter={filter} cursors={cursors}
            onFilter={next => { setFilter(next); setCursors([]); }} onPage={setCursors}
            busy={blocked} canConfirm={canConfirm} selected={selected}
            selectionFull={selectionFull} onToggle={select} />
          {canConfirm && (
            <CardActions sx={{ alignItems: { sm: "center" } }}>
              <Typography variant="body2" color="text.secondary" role="status">
                {t("business:ecommerce.transfer_selection_count", { count: selected?.size ?? 0, max: maxCatalogSelection })}
              </Typography>
              <Button variant="contained" disabled={blocked || groupsUnavailable || !selected?.size} onClick={openConfirmation}>
                {t("business:ecommerce.transfer_review_selection")}
              </Button>
            </CardActions>
          )}
        </>
      )}

      {!denied && confirmation && (
        <ConfirmDialog open autoFocusCancel closeOnEscape
          onClose={() => setConfirmation(undefined)} onConfirm={confirm}
          title={t("business:ecommerce.transfer_confirm_title")}
          message={t("business:ecommerce.transfer_confirm_body", { count: confirmation.items.size })}
          cancelDisabled={write.uncertain} isLoading={write.pending}
          confirmDisabled={blocked || (groupsUnavailable && !conflict && !write.uncertain) || (!canConfirm && !conflict && !write.uncertain)}
          confirmText={t(write.uncertain ? "business:ecommerce.recover_save" : conflict
            ? "business:ecommerce.review_current" : "business:ecommerce.transfer_confirm_action")}>
          <Stack spacing={1.5}>
            <Box component="ul" sx={{ my: 0, pl: 2, maxHeight: 140, overflowY: "auto", overflowWrap: "anywhere" }}>
              {[...confirmation.items].map(([key, title]) => <Typography component="li" variant="body2" key={key}>{title}</Typography>)}
            </Box>
            <StoreWriteFeedback message={write.message ?? (conflict ? t("business:ecommerce.import_review_changed") : undefined)}
              uncertain={write.uncertain} />
          </Stack>
        </ConfirmDialog>
      )}
    </Stack>
  );
}
