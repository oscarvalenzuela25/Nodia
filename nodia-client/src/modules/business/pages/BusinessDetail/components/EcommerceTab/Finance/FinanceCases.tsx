import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import DateInput from "../../../../../../../components/inputs/DateInput";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../../../../components/inputs/TextInput";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { operationKeys } from "../infrastructure/operationServices";
import { isEcommerceAccessError } from "../infrastructure/services";
import { dateTime } from "../Operations/format";
import { CursorControls } from "../Operations/CursorControls";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { FinanceCaseDialog } from "./FinanceCaseDialog";
import { FinanceAmount, FinanceFacts, FinanceIssue, FinanceLedger, FinanceSection } from "./FinanceLedger";
import { civilWindow } from "./dates";
import { caseKinds, ledgerReference, orderNumber, reconciliationStatuses } from "./schemas";
import type { ReconciliationCase } from "./schemas";
import { listCases, readCase } from "./services";
import type { CaseQuery } from "./services";
import { FinanceActions, FinanceFilters } from "./styles";
import { TableResults } from "../styles";
import type { FinanceProps } from "./FinanceReportsView";

const blank = { from: "", through: "", order: "", entry: "", status: "", kind: "" };

function CaseFacts({ item, timeZone }: { item: ReconciliationCase; timeZone: string }) {
  const { t, i18n } = useTranslation("business");
  const unknown = t("business:ecommerce.finance_unknown");
  const amount = (n: string | null, currency: string | null) => <FinanceAmount value={n} currency={currency} />;
  const local = (instant: string) => dateTime(instant, i18n.language, timeZone);
  return (
    <>
      <FinanceSection title={t("business:ecommerce.finance_difference")}>
        <FinanceFacts items={[
          { label: t("business:ecommerce.finance_case_kind"), value: t("business:ecommerce.finance_match_" + item.caseKind) },
          { label: t("business:ecommerce.finance_status"), value: t("business:ecommerce.finance_status_" + item.status) },
          { label: t("business:ecommerce.finance_expectation"), value: amount(item.expectedAmount, item.expectedCurrency) },
          { label: t("business:ecommerce.finance_observation"), value: amount(item.observedAmount, item.observedCurrency) },
          { label: t("business:ecommerce.finance_reference"), value: item.entryKey ?? unknown },
          { label: t("business:ecommerce.finance_batch"), value: item.batchId ?? unknown },
          { label: t("business:ecommerce.finance_import"), value: item.importId },
          { label: t("business:ecommerce.finance_row"), value: item.line ?? unknown },
          { label: t("business:ecommerce.finance_order"), value: item.orderNumber ? "#" + item.orderNumber : unknown },
          { label: t("business:ecommerce.finance_opened"), value: local(item.createdAt) },
          ...(item.error ? [{ label: t("business:ecommerce.finance_row_problem"), value: <FinanceIssue code={item.error} /> }] : []),
          { label: t("business:ecommerce.finance_latest_observation"), value: item.lastObservation
            ? t("business:ecommerce.finance_match_" + item.lastObservation) : unknown },
        ]} />
      </FinanceSection>
      <FinanceSection title={t("business:ecommerce.finance_attempt")}>
        {item.attempt ? <FinanceFacts items={[
          { label: t("business:ecommerce.finance_identifier"), value: item.attempt.id },
          { label: t("business:ecommerce.finance_status"), value: t("business:ecommerce.finance_attempt_" + item.attempt.state) },
          { label: t("business:ecommerce.finance_capture"), value: amount(item.attempt.amount, item.attempt.currency) },
          { label: t("business:ecommerce.finance_capture_recorded"), value: item.attempt.capturedAt
            ? local(item.attempt.capturedAt) : unknown },
        ]} /> : <Typography variant="body2" color="text.secondary">{t("business:ecommerce.finance_attempt_missing")}</Typography>}
      </FinanceSection>
      {item.latestDecision && (
        <FinanceSection title={t("business:ecommerce.finance_last_decision")}>
          <FinanceFacts items={[
            { label: t("business:ecommerce.finance_decision"), value: t("business:ecommerce.finance_decision_" + item.latestDecision.decision) },
            { label: t("business:ecommerce.reason"), value: item.latestDecision.reason },
            { label: t("business:ecommerce.finance_evidence"), value: item.latestDecision.evidenceReference ?? unknown },
            { label: t("business:ecommerce.finance_reviewed"), value: local(item.latestDecision.observedAt) },
          ]} />
        </FinanceSection>
      )}
    </>
  );
}

export function FinanceCases({ scope, busy, capabilities, timeZone, importId, clearImport }: FinanceProps & {
  timeZone: string;
  importId?: string;
  clearImport: () => void;
}) {
  const { t, i18n } = useTranslation("business");
  const client = useQueryClient();
  const canRead = capabilities.includes("finance:read");
  const canResolve = capabilities.includes("settlements:resolve");
  const [filters, setFilters] = useState<CaseQuery>({});
  const [draft, setDraft] = useState(blank);
  const [invalid, setInvalid] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>();
  const [openedVersion, setOpenedVersion] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const invalidSummary = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<string | null>(null);
  const filter = { ...filters, importId };
  const cursor = pages.at(-1);
  const cases = useOperationQuery(scope, ["finance", "cases", filter, cursor], canRead && !selected,
    signal => listCases(scope, filter, cursor, signal));
  const read = useOperationQuery(scope, ["finance", "case", selected], canRead && !!selected,
    signal => readCase(scope, selected!, signal));
  const selectedItem = canRead && !isEcommerceAccessError(read.error) ? read.data : undefined;
  const rows = canRead && !isEcommerceAccessError(cases.error) ? cases.data : undefined;

  useLayoutEffect(() => {
    if (selected) heading.current?.focus();
    else if (returnFocus.current && !cases.isFetching) {
      document.getElementById(returnFocus.current)?.focus();
      returnFocus.current = null;
    }
  }, [selected, cases.isFetching]);

  useLayoutEffect(() => {
    if (invalid) invalidSummary.current?.focus();
  }, [invalid]);

  function apply() {
    try {
      const order = draft.order.trim();
      const entry = draft.entry.trim();
      if ((order && !orderNumber.safeParse(order).success) || (entry && !ledgerReference.test(entry))) {
        setInvalid(true);
        return;
      }
      const period = civilWindow(draft.from, draft.through, timeZone);
      setFilters({
        ...period, orderNumber: order || undefined, entryKey: entry || undefined,
        status: reconciliationStatuses.find(value => draft.status === value),
        caseKind: caseKinds.find(value => draft.kind === value),
      });
      setPages([]);
      setInvalid(false);
    } catch {
      setInvalid(true);
    }
  }

  function update() {
    setOpenedVersion(undefined);
    void read.refetch();
    void client.invalidateQueries({ queryKey: operationKeys(scope, "finance", "cases") });
    void client.invalidateQueries({ queryKey: operationKeys(scope, "finance", "report") });
  }

  if (!canRead) return <Alert severity="info">{t("business:ecommerce.finance_read_required")}</Alert>;
  if (selected) {
    return (
      <Stack spacing={2.5}>
        <FinanceActions>
          <Button variant="outlined" onClick={() => setSelected(undefined)} disabled={!!openedVersion}>
            {t("business:ecommerce.finance_back_to_cases")}
          </Button>
        </FinanceActions>
        <Typography ref={heading} component="h4" tabIndex={-1} variant="h6">
          {t("business:ecommerce.finance_case_detail")}
        </Typography>
        <StoreReadFeedback error={read.error} loading={read.isLoading} fetching={read.isFetching} retry={read.refetch} />
        {selectedItem === null && <Alert severity="info">{t("business:ecommerce.finance_case_missing")}</Alert>}
        {selectedItem && (
          <>
            <CaseFacts item={selectedItem} timeZone={timeZone} />
            {canResolve && selectedItem.status === "open" && (
              <FinanceActions>
                <Button variant="contained" disabled={busy || read.isFetching || read.isError} onClick={() => setOpenedVersion(selectedItem.version)}>
                  {t("business:ecommerce.finance_review_case")}
                </Button>
              </FinanceActions>
            )}
            {openedVersion && (
              <FinanceCaseDialog scope={scope} item={selectedItem} openedVersion={openedVersion}
                disabled={busy || !canResolve || read.isFetching || read.isError}
                refresh={async () => {
                  const result = await read.refetch();
                  return result.isSuccess ? result.data ?? undefined : undefined;
                }}
                onClose={() => setOpenedVersion(undefined)} onSaved={update} />
            )}
          </>
        )}
      </Stack>
    );
  }

  const blocked = busy || cases.isFetching;
  const unknown = t("business:ecommerce.finance_unknown");
  const columns = [
    { label: t("business:ecommerce.finance_reference"), value: (item: ReconciliationCase) => item.entryKey ?? item.caseId },
    { label: t("business:ecommerce.finance_order"), value: (item: ReconciliationCase) => item.orderNumber ? "#" + item.orderNumber : unknown },
    { label: t("business:ecommerce.finance_difference"), value: (item: ReconciliationCase) => t("business:ecommerce.finance_match_" + item.caseKind) },
    { label: t("business:ecommerce.finance_status"), value: (item: ReconciliationCase) => (
      <Chip size="small" variant="outlined" label={t("business:ecommerce.finance_status_" + item.status)}
        color={item.status === "open" ? "warning" : "success"} />
    ) },
    { label: t("business:ecommerce.finance_opened"), value: (item: ReconciliationCase) => dateTime(item.createdAt, i18n.language, timeZone) },
  ];
  return (
    <Stack spacing={2}>
      <Stack component="form" spacing={2} noValidate onSubmit={event => { event.preventDefault(); if (!blocked) apply(); }}>
        <FinanceFilters>
          <TextInput label={t("business:ecommerce.finance_order_number")} value={draft.order} inputMode="numeric"
            onChange={event => setDraft({ ...draft, order: event.target.value })} disabled={blocked} />
          <TextInput label={t("business:ecommerce.finance_row_reference")} value={draft.entry}
            onChange={event => setDraft({ ...draft, entry: event.target.value })} disabled={blocked} />
          <SelectSingleInput label={t("business:ecommerce.finance_status")} value={draft.status || null} disabled={blocked}
            options={reconciliationStatuses.map(value => ({ value, label: t("business:ecommerce.finance_status_" + value) }))}
            onChange={value => setDraft({ ...draft, status: value ?? "" })} searchable={false} />
          <SelectSingleInput label={t("business:ecommerce.finance_case_kind")} value={draft.kind || null} disabled={blocked}
            options={caseKinds.map(value => ({ value, label: t("business:ecommerce.finance_match_" + value) }))}
            onChange={value => setDraft({ ...draft, kind: value ?? "" })} searchable={false} />
          <DateInput label={t("business:ecommerce.finance_from")} value={draft.from}
            onChange={from => setDraft({ ...draft, from })} disabled={blocked} />
          <DateInput label={t("business:ecommerce.finance_through")} value={draft.through}
            onChange={through => setDraft({ ...draft, through })} disabled={blocked} />
        </FinanceFilters>
        <Typography variant="body2" color="text.secondary">
          {t("business:ecommerce.finance_zone", { timeZone })}
        </Typography>
        {invalid && <Alert severity="error" tabIndex={-1} ref={invalidSummary}>{t("business:ecommerce.finance_case_filters_invalid")}</Alert>}
        <FinanceActions>
          <Button type="submit" variant="contained" disabled={blocked}>{t("business:ecommerce.finance_apply")}</Button>
          <Button variant="outlined" disabled={blocked} onClick={() => {
            setFilters({}); setDraft(blank); setPages([]); setInvalid(false);
          }}>{t("business:ecommerce.finance_clear")}</Button>
        </FinanceActions>
      </Stack>
      {importId && <Chip label={t("business:ecommerce.finance_only_import", { reference: importId })}
        onDelete={() => { setPages([]); clearImport(); }} disabled={blocked}
        sx={{ alignSelf: "flex-start", maxWidth: "100%" }} />}
      <StoreReadFeedback error={cases.error} loading={cases.isLoading} fetching={cases.isFetching} retry={cases.refetch} />
      {rows?.items.length === 0 && <Alert severity="info">{t("business:ecommerce.finance_no_cases")}</Alert>}
      <TableResults>
        {rows && rows.items.length > 0 && (
          <FinanceLedger rows={rows.items} rowId={item => item.caseId} columns={columns} title={t("business:ecommerce.finance_cases")}
            action={item => (
              <Button id={"case-" + item.caseId} variant="outlined" size="small" disabled={blocked}
                onClick={() => { returnFocus.current = "case-" + item.caseId; setSelected(item.caseId); }}>
                {t("business:ecommerce.finance_view_case")}
              </Button>
            )} />
        )}
        {rows && <CursorControls page={pages.length + 1} next={Boolean(rows.nextCursor)} busy={blocked}
          onPrevious={() => setPages(previous => previous.slice(0, -1))}
          onNext={() => { if (rows.nextCursor) setPages(previous => [...previous, rows.nextCursor!]); }} />}
      </TableResults>
    </Stack>
  );
}
