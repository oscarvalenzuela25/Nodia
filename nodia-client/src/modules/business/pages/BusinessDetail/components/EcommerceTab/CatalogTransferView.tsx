import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { CatalogImportForm } from "./CatalogImportForm";
import { CatalogImportReview } from "./CatalogImportReview";
import { isEcommerceAccessError } from "./infrastructure/services";
import { transferKeys, useCatalogDownload, useCatalogImportHistory } from "./infrastructure/useCatalogTransferServices";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

export function CatalogTransferView({ scope, busy }: { scope: StoreScope; busy: boolean }) {
  const { t, i18n } = useTranslation("business");
  const client = useQueryClient();
  const history = useCatalogImportHistory(scope, !busy);
  const denied = isEcommerceAccessError(history.error);
  const [importId, setImportId] = useState<string>();
  const [exportPage, setExportPage] = useState<{ after: string; part: number }>();
  const download = useCatalogDownload(scope);
  const transfers = history.data ?? [];
  const formatDate = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "short", timeStyle: "short" });

  const exportCatalog = async () => {
    const part = exportPage?.part ?? 1;
    const next = await download.run({ kind: "catalog", afterListingId: exportPage?.after }, `catalogo-nodia-${part}.csv`);
    if (typeof next === "string") setExportPage({ after: next, part: part + 1 });
    else if (next === null) setExportPage(undefined);
  };

  if (denied) {
    return <StoreReadFeedback error={history.error} loading={false} fetching={history.isFetching} retry={history.refetch} />;
  }
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <CatalogImportForm scope={scope} busy={busy}
        onAccepted={result => {
          setImportId(result.id);
          void client.invalidateQueries({ queryKey: transferKeys.history(scope), exact: true });
          void client.invalidateQueries({ queryKey: transferKeys.summary(scope, result.id), exact: true });
        }} />

      <SectionPanel variant="outlined" aria-busy={history.isFetching || download.pending}>
        <Typography component="h3" variant="h6">{t("business:ecommerce.transfer_history")}</Typography>
        <StoreReadFeedback error={history.error} loading={history.isLoading} fetching={history.isFetching} retry={history.refetch} />
        {history.data?.length === 0 && <Alert severity="info">{t("business:ecommerce.transfer_history_empty")}</Alert>}
        {transfers.length > 0 && (
          <Box sx={{ maxWidth: { md: 640 } }}>
            <SelectSingleInput label={t("business:ecommerce.transfer_history_label")} clearable={false} searchable={false}
              disabled={busy || history.isFetching}
              value={transfers.some(item => item.id === importId) ? importId ?? null : null}
              onChange={value => { if (value) setImportId(value); }}
              options={transfers.map(item => ({
                value: item.id,
                label: t("business:ecommerce.transfer_history_item", {
                  date: formatDate.format(new Date(item.createdAt)),
                  source: item.sourceAccountKey || t(`business:ecommerce.transfer_format.${item.format}`),
                  state: t(`business:ecommerce.transfer_state.${item.state}`),
                }),
              }))} />
          </Box>
        )}
      </SectionPanel>

      {importId && <CatalogImportReview key={importId} scope={scope} id={importId} busy={busy} />}

      <SectionPanel variant="outlined" aria-busy={download.pending}>
        <Typography component="h3" variant="h6">{t("business:ecommerce.transfer_export_title")}</Typography>
        <Typography color="text.secondary" variant="body2">{t("business:ecommerce.transfer_export_help")}</Typography>
        <CardActions>
          <Button variant="outlined" disabled={busy || download.disabled} loading={download.pending}
            onClick={() => { void exportCatalog(); }}>
            {exportPage ? t("business:ecommerce.transfer_export_next", { part: exportPage.part })
              : t("business:ecommerce.transfer_export_action")}
          </Button>
          {exportPage && (
            <Button variant="outlined" disabled={busy || download.pending || download.disabled}
              onClick={() => setExportPage(undefined)}>{t("business:ecommerce.transfer_export_restart")}</Button>
          )}
        </CardActions>
        <StoreWriteFeedback message={download.message} uncertain={false} />
      </SectionPanel>
    </Stack>
  );
}
