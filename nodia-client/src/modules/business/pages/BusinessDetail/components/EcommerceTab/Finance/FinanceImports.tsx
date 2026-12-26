import { Alert, AlertTitle, Button, Chip, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { operationKeys } from "../infrastructure/operationServices";
import { isEcommerceAccessError } from "../infrastructure/services";
import { dateTime } from "../Operations/format";
import { CursorControls } from "../Operations/CursorControls";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { FinanceLedger, FinanceAmount, FinanceFacts, FinanceIssue, FinanceSection } from "./FinanceLedger";
import type { SettlementImport, SettlementReceipt, StatementRow } from "./schemas";
import { listImports, readImport } from "./services";
import { FinanceActions } from "./styles";
import { TableResults } from "../styles";
import type { FinanceProps } from "./FinanceReportsView";
import { FinanceUploadDialog } from "./FinanceUploadDialog";

function active(item: SettlementImport) {
  return item.status === "queued" || item.status === "parsing";
}

function ImportStatus({ status }: Pick<SettlementImport, "status">) {
  const { t } = useTranslation("business");
  return <Chip size="small" variant="outlined" label={t("business:ecommerce.finance_import_" + status)}
    color={status === "failed" ? "error" : status === "applied" ? "success" : "warning"} />;
}

const rowCountKeys = ["rows", "matched", "invalid", "issues", "duplicates", "unmatchedLocal"] as const;

export function FinanceImports({ scope, capabilities, busy, timeZone, openCases }: FinanceProps & {
  timeZone: string;
  openCases: (importId: string) => void;
}) {
  const { t, i18n } = useTranslation("business");
  const client = useQueryClient();
  const canRead = capabilities.includes("finance:read");
  const canImport = capabilities.includes("settlements:import");
  const [pages, setPages] = useState<string[]>([]);
  const [rowPages, setRowPages] = useState<string[]>([]);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [receipt, setReceipt] = useState<SettlementReceipt>();
  const [openUpload, setOpenUpload] = useState(false);
  const [selected, setSelected] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<string | null>(null);
  const cursor = pages.at(-1);
  const rowsCursor = rowPages.at(-1);
  const list = useOperationQuery(scope, ["finance", "imports", cursor], canRead && !selected,
    signal => listImports(scope, cursor, signal), data => data.items.some(active));
  const read = useOperationQuery(scope, ["finance", "import", selected, issuesOnly, rowsCursor], canRead && !!selected,
    signal => readImport(scope, selected!, { issuesOnly, cursor: rowsCursor }, signal), active);
  const items = canRead && !isEcommerceAccessError(list.error) ? list.data : undefined;
  const detail = canRead && !isEcommerceAccessError(read.error) ? read.data : undefined;
  const unknown = t("business:ecommerce.finance_unknown");
  const local = (instant: string) => dateTime(instant, i18n.language, timeZone);

  useLayoutEffect(() => {
    if (selected) heading.current?.focus();
    else if (returnFocus.current && !list.isFetching) {
      document.getElementById(returnFocus.current)?.focus();
      returnFocus.current = null;
    }
  }, [selected, list.isFetching]);

  const open = (id: string) => {
    setRowPages([]);
    setIssuesOnly(false);
    setSelected(id);
  };
  const admitted = (value: SettlementReceipt) => {
    setReceipt(value);
    setOpenUpload(false);
    void client.invalidateQueries({ queryKey: operationKeys(scope, "finance", "imports") });
    void client.invalidateQueries({ queryKey: operationKeys(scope, "finance", "cases") });
    void client.invalidateQueries({ queryKey: operationKeys(scope, "finance", "import", value.importId) });
    if (canRead) open(value.importId);
  };

  if (selected && canRead) return (
    <Stack spacing={2.5}>
      <FinanceActions>
        <Button variant="outlined" onClick={() => setSelected(undefined)}>{t("business:ecommerce.finance_back_to_imports")}</Button>
        {detail && (detail.counts?.issues ?? 0) > 0 && (
          <Button variant="outlined" disabled={busy || read.isFetching} onClick={() => openCases(selected)}>
            {t("business:ecommerce.finance_show_import_cases")}
          </Button>
        )}
      </FinanceActions>
      <Typography ref={heading} tabIndex={-1} component="h4" variant="h6">{t("business:ecommerce.finance_import_detail")}</Typography>
      <StoreReadFeedback error={read.error} loading={read.isLoading} fetching={read.isFetching} retry={read.refetch} />
      {detail && (
        <>
          <FinanceFacts items={[
            { label: t("business:ecommerce.finance_import"), value: detail.importId },
            { label: t("business:ecommerce.finance_status"), value: <ImportStatus status={detail.status} /> },
            { label: t("business:ecommerce.finance_account"), value: detail.connectionId },
            { label: t("business:ecommerce.finance_format"), value: detail.detectedVersion ?? detail.formatVersion },
            { label: t("business:ecommerce.finance_opened"), value: local(detail.createdAt) },
            { label: t("business:ecommerce.finance_finished"), value: detail.finishedAt ? local(detail.finishedAt) : unknown },
            ...(detail.windowFrom ? [{ label: t("business:ecommerce.finance_from"), value: local(detail.windowFrom) }] : []),
            ...(detail.windowTo ? [{ label: t("business:ecommerce.finance_before"), value: local(detail.windowTo) }] : []),
          ]} />
          {detail.error && (
            <Alert severity="error">
              <AlertTitle>{t("business:ecommerce.finance_import_failed")}</AlertTitle>
              <FinanceIssue code={detail.error} />
            </Alert>
          )}
          {active(detail) && (
            <Alert severity="info" action={
              <Button size="small" color="inherit" disabled={busy || read.isFetching} onClick={() => { void read.refetch(); }}>
                {t("business:ecommerce.finance_import_refresh")}
              </Button>
            }>{t("business:ecommerce.finance_import_wait")}</Alert>
          )}
          {detail.counts && (
            <FinanceSection title={t("business:ecommerce.finance_import_totals")}>
              <FinanceFacts items={rowCountKeys.map(key => ({
                label: t("business:ecommerce.finance_count_" + key), value: detail.counts?.[key],
              }))} />
            </FinanceSection>
          )}
          {!active(detail) && detail.status !== "failed" && (
            <FinanceSection title={t("business:ecommerce.finance_rows")}>
              <FormControlLabel
                control={<Switch checked={issuesOnly} disabled={busy || read.isFetching}
                  onChange={event => { setIssuesOnly(event.target.checked); setRowPages([]); }} />}
                label={t("business:ecommerce.finance_only_issues")} />
              <TableResults>
                <ImportRows rows={detail.items} timeZone={timeZone} />
                <CursorControls page={rowPages.length + 1} next={Boolean(detail.nextCursor)} busy={busy || read.isFetching}
                  onPrevious={() => setRowPages(previous => previous.slice(0, -1))}
                  onNext={() => { if (detail.nextCursor) setRowPages(previous => [...previous, detail.nextCursor!]); }} />
              </TableResults>
            </FinanceSection>
          )}
        </>
      )}
    </Stack>
  );

  return (
    <Stack spacing={2}>
      {canImport && (
        <FinanceActions>
          <Button variant="contained" disabled={busy || list.isFetching} onClick={() => setOpenUpload(true)}>
            {t("business:ecommerce.finance_import_title")}
          </Button>
        </FinanceActions>
      )}
      {!canRead && receipt && (
        <Alert severity="info">{t("business:ecommerce.finance_receipt_read", { reference: receipt.importId })}</Alert>
      )}
      {!canRead && !receipt && <Alert severity="info">{t("business:ecommerce.finance_read_required")}</Alert>}
      {canRead && (
        <>
          <StoreReadFeedback error={list.error} loading={list.isLoading} fetching={list.isFetching} retry={list.refetch} />
          {items?.items.length === 0 && <Alert severity="info">{t("business:ecommerce.finance_no_imports")}</Alert>}
          <TableResults>
            {items && items.items.length > 0 && (
              <FinanceLedger rows={items.items} rowId={item => item.importId} title={t("business:ecommerce.finance_imports")}
                columns={[
                  { label: t("business:ecommerce.finance_import"), value: item => item.importId },
                  { label: t("business:ecommerce.finance_status"), value: item => <ImportStatus status={item.status} /> },
                  { label: t("business:ecommerce.finance_opened"), value: item => local(item.createdAt) },
                  { label: t("business:ecommerce.finance_count_issues"), value: item => item.counts?.issues ?? unknown, numeric: true },
                ]}
                action={item => (
                  <Button id={"import-" + item.importId} variant="outlined" size="small" disabled={busy || list.isFetching}
                    onClick={() => { returnFocus.current = "import-" + item.importId; open(item.importId); }}>
                    {t("business:ecommerce.finance_view_import")}
                  </Button>
                )} />
            )}
            {items && (
              <CursorControls page={pages.length + 1} next={Boolean(items.nextCursor)} busy={busy || list.isFetching}
                onPrevious={() => setPages(previous => previous.slice(0, -1))}
                onNext={() => { if (items.nextCursor) setPages(previous => [...previous, items.nextCursor!]); }} />
            )}
          </TableResults>
        </>
      )}
      {openUpload && <FinanceUploadDialog scope={scope} disabled={busy || !canImport}
        onClose={() => setOpenUpload(false)} onSaved={admitted} />}
    </Stack>
  );
}

function ImportRows({ rows, timeZone }: { rows: StatementRow[]; timeZone: string }) {
  const { t, i18n } = useTranslation("business");
  const unknown = t("business:ecommerce.finance_unknown");
  const local = (instant: string | null) => instant ? dateTime(instant, i18n.language, timeZone) : unknown;
  return rows.length ? (
    <FinanceLedger rows={rows} rowId={row => String(row.line)} title={t("business:ecommerce.finance_rows")}
      columns={[
        { label: t("business:ecommerce.finance_row"), value: row => row.line },
        { label: t("business:ecommerce.finance_batch"), value: row => row.batchId ?? unknown },
        { label: t("business:ecommerce.finance_reference"), value: row => row.entryKey ?? unknown },
        { label: t("business:ecommerce.finance_kind"), value: row => row.kind
          ? t("business:ecommerce.finance_kind_" + row.kind) : unknown },
        { label: t("business:ecommerce.finance_amount"), value: row => <FinanceAmount value={row.amount} currency={row.currency} />, numeric: true },
        { label: t("business:ecommerce.finance_metric_net"), value: row => <FinanceAmount value={row.net} currency={row.currency} />, numeric: true },
        { label: t("business:ecommerce.finance_posted"), value: row => local(row.postedAt) },
        { label: t("business:ecommerce.finance_status"), value: row => t("business:ecommerce.finance_match_" + row.matchKind) },
        { label: t("business:ecommerce.finance_row_problem"), value: row => <FinanceIssue code={row.error} /> },
      ]} />
  ) : <Alert severity="info">{t("business:ecommerce.finance_no_rows")}</Alert>;
}
