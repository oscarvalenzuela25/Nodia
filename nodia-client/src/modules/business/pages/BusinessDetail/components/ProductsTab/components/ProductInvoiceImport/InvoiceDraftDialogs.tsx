import { Alert, Box, Button, LinearProgress, TablePagination, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useContext, useId } from "react";
import { useTranslation } from "react-i18next";
import { UNSAFE_DataRouterContext, useBlocker } from "react-router";
import BaseModal from "../../../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../../../components/ConfirmDialog";
import InputSearch from "../../../../../../../../components/inputs/InputSearch";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import type { InvoiceDraftMeta } from "./invoiceDrafts";
import { INVOICE_DRAFT_PAGE_SIZE } from "./invoiceDrafts";
import { ReviewDialogActions } from "./invoiceReviewDialogStyles";

type DraftListProps = {
  items: InvoiceDraftMeta[];
  total: number;
  page: number;
  search: string;
  fetching: boolean;
  loading: boolean;
  error: boolean;
  busy: boolean;
  onPage: (page: number) => void;
  onSearch: (search: string) => void;
  onClose: () => void;
  onRetry: () => void;
  onLoad: (draft: InvoiceDraftMeta) => void;
  onDelete: (draft: InvoiceDraftMeta) => void;
};

export function InvoiceDraftList({
  items, total, page, search, fetching, loading, error, busy, onPage, onSearch, onClose, onRetry, onLoad, onDelete,
}: DraftListProps) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const dateTime = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "short", timeStyle: "short" });
  return (
    <BaseModal open onClose={onClose} title={t("business:invoice_manual_draft.load")} size="md"
      disableEscapeKeyDown={busy} showCloseButton={!busy}>
      <Box sx={{ display: "grid", gap: 2 }}>
        <InputSearch value={search} onChange={onSearch} disabled={busy} variant="outlined" autoFocus
          ariaLabel={t("business:invoice_manual_draft.search")} placeholder={t("business:invoice_manual_draft.search")} />
        {fetching && !loading && <LinearProgress aria-label={t("business:invoice_manual_draft.search")} />}
        {error && <Alert severity="error" action={<Button color="inherit" disabled={fetching || busy} onClick={onRetry}>{t("core:retry")}</Button>}>
          {t("business:invoice_manual_draft.list_failed")}
        </Alert>}
        <Skeleton loading={loading}>
          {loading ? <Box sx={{ minHeight: 120 }} /> : items.length > 0 ? (
            <Box component="ul" sx={{ listStyle: "none", borderBottom: 1, borderColor: "divider", m: 0, p: 0 }}>
              {items.map(draft => (
                <Box key={draft.id} component="li" sx={{
                  display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) auto" },
                  gap: { xs: 1, sm: 2 }, alignItems: { sm: "center" },
                  borderTop: 1, borderColor: "divider", py: 1.5, minWidth: 0,
                }}>
                  <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    <Typography variant="subtitle2">{draft.name}</Typography>
                    {draft.provider_name && <Typography variant="body2" color="text.secondary">
                      {draft.provider_name}
                    </Typography>}
                    <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                      {t("business:invoice_manual_draft.updated_at", { date: dateTime.format(new Date(draft.updated_at)) })}
                      {" · "}{t("business:invoice_items_count", { count: draft.product_count })}
                    </Typography>
                  </Box>
                  <Box sx={{
                    display: "grid", gap: 1,
                    gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(2, auto)" },
                    "& button": { minWidth: 0, minHeight: 44, overflowWrap: "anywhere" },
                  }}>
                    <Button variant="outlined" disabled={fetching || busy} onClick={() => onLoad(draft)}
                      aria-label={t("business:invoice_manual_draft.load_named", { name: draft.name })}>
                      {t("business:invoice_manual_draft.load_action")}
                    </Button>
                    <Button variant="outlined" color="error" disabled={fetching || busy} onClick={() => onDelete(draft)}
                      aria-label={t("business:invoice_manual_draft.delete_named", { name: draft.name })}>
                      {t("business:invoice_manual_draft.delete_action")}
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : !error && <Typography color="text.secondary" role="status">{t(search.trim()
            ? "business:invoice_manual_draft.no_results" : "business:invoice_manual_draft.empty")}</Typography>}
        </Skeleton>
        {(page > 0 || total > INVOICE_DRAFT_PAGE_SIZE) && <TablePagination component="div"
          count={total} page={Math.min(page, Math.max(0, Math.ceil(total / INVOICE_DRAFT_PAGE_SIZE) - 1))}
          rowsPerPage={INVOICE_DRAFT_PAGE_SIZE} rowsPerPageOptions={[]}
          labelDisplayedRows={({ from, to, count }) => t("core:displayed_rows", { from, to, count })}
          getItemAriaLabel={type => t(`core:pagination.page_${type}`)}
          onPageChange={(_, next) => onPage(next)} disabled={fetching || busy}
          sx={{ "& .MuiTablePagination-toolbar": { px: 0, flexWrap: "wrap" } }} />}
      </Box>
    </BaseModal>
  );
}

export function InvoiceDraftNameDialog({ name, busy, onChange, onClose, onSave }: {
  name: string;
  busy: boolean;
  onChange: (name: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const formId = useId();
  const length = [...name.trim()].length;
  const valid = length > 0 && length <= 100;
  return <BaseModal open onClose={onClose} title={t("business:invoice_manual_draft.save")} size="xs"
    disableEscapeKeyDown={busy} showCloseButton={!busy}
    actions={<ReviewDialogActions>
      <Button variant="outlined" disabled={busy} onClick={onClose}>{t("core:cancel")}</Button>
      <Button type="submit" form={formId} variant="contained" loading={busy} disabled={!valid}>
        {t("business:invoice_manual_draft.save")}
      </Button>
    </ReviewDialogActions>}>
    <Box component="form" id={formId} onSubmit={event => { event.preventDefault(); if (valid && !busy) onSave(); }}>
      <TextInput autoFocus required disabled={busy} value={name} label={t("business:invoice_manual_draft.name")}
        onChange={event => onChange(event.target.value)} error={length > 100}
        helperText={length > 100 ? t("business:invoice_manual_draft.name_too_long") : undefined} />
    </Box>
  </BaseModal>;
}

function InvoiceDraftRouterBlocker({ enabled, pending }: { enabled: boolean; pending: boolean }) {
  const { t } = useTranslation("business");
  const blocker = useBlocker(({ currentLocation, nextLocation }) => enabled &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search));
  if (blocker.state !== "blocked") return null;
  return <ConfirmDialog open autoFocusCancel closeOnEscape onClose={blocker.reset} onConfirm={blocker.proceed}
    title={t(pending ? "invoice_manual_draft.pending_confirmation" : "invoice_manual_draft.unsaved")}
    message={t(pending ? "invoice_manual_draft.pending_leave" : "invoice_manual_draft.replace_description")}
    confirmText={t("invoice_manual_draft.replace_confirm")}
    cancelText={t("invoice_manual_draft.keep_editing")} />;
}

export function InvoiceDraftRouteGuard(props: { enabled: boolean; pending: boolean }) {
  // The workspace uses a data router. Standalone embeddings can still use the importer's own leave guard.
  const router = useContext(UNSAFE_DataRouterContext);
  return router ? <InvoiceDraftRouterBlocker {...props} /> : null;
}
