import { Alert, Button, Stack, Typography } from "@mui/material";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import { useTranslation } from "react-i18next";
import { useLayoutEffect, useRef, useState } from "react";
import DateInput from "../../../../../../../components/inputs/DateInput";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { dateTime } from "../Operations/format";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { isEcommerceAccessError } from "../infrastructure/services";
import { SectionPanel } from "../styles";
import type { StoreScope } from "../types";
import { browserZone, civilWindow, reportDays } from "./dates";
import { FinanceAmount, FinanceLedger, FinanceSection } from "./FinanceLedger";
import { axes, reportCurrency } from "./schemas";
import type { FinancialSummary, ReportCriteria } from "./schemas";
import { readSummary } from "./services";
import { FinanceActions, FinanceFilters } from "./styles";
import { useFinanceExport } from "./useFinanceExport";

export type FinanceProps = { scope: StoreScope; busy: boolean; capabilities: readonly string[]; timeZone?: string | null };

const webMetrics = ["orders", "captures", "refunds", "pendingPayments", "pendingRefunds"] as const;
const statementMetrics = ["settlements", "settlementCaptures", "settlementRefunds", "reversals", "adjustments",
  "fees", "withholdings", "net", "payouts"] as const;
type MetricName = typeof webMetrics[number] | typeof statementMetrics[number];

function ReportMetrics({ result }: { result: FinancialSummary }) {
  const { t, i18n } = useTranslation("business");
  const columns = [
    { label: t("business:ecommerce.finance_metric"), value: (key: MetricName) => t("business:ecommerce.finance_metric_" + key) },
    { label: t("business:ecommerce.finance_count"), value: (key: MetricName) => new Intl.NumberFormat(i18n.language).format(result[key].count), numeric: true },
    { label: t("business:ecommerce.finance_amount"), value: (key: MetricName) => <FinanceAmount value={result[key].amount} currency={result.currency} />, numeric: true },
  ];
  const web = webMetrics.filter(key => key !== "orders" || result.axis === "ordersCreated");
  return (
    <>
      {result.axis !== "settlementsPosted" && (
        <FinanceSection title={t("business:ecommerce.finance_metrics_web")}>
          <FinanceLedger rows={web} rowId={key => key} columns={columns} title={t("business:ecommerce.finance_metrics_web")} />
        </FinanceSection>
      )}
      <FinanceSection title={t("business:ecommerce.finance_metrics_statement")}>
        <FinanceLedger rows={[...statementMetrics]} rowId={key => key} columns={columns}
          title={t("business:ecommerce.finance_metrics_statement")} />
      </FinanceSection>
    </>
  );
}

export function FinanceReportsView({ scope, capabilities, busy, timeZone }: FinanceProps) {
  const { t, i18n } = useTranslation("business");
  const zone = timeZone ?? browserZone();
  const canRead = capabilities.includes("finance:read");
  const canExport = capabilities.includes("finance:export");
  const [days, setDays] = useState(() => reportDays(zone));
  const [axis, setAxis] = useState<ReportCriteria["axis"]>("ordersCreated");
  const [currency, setCurrency] = useState<typeof reportCurrency>(reportCurrency);
  const [criteria, setCriteria] = useState<ReportCriteria>();
  const [invalid, setInvalid] = useState(false);
  const invalidSummary = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (invalid) invalidSummary.current?.focus();
  }, [invalid]);
  const report = useOperationQuery(scope, ["finance", "report", criteria], canRead && !!criteria,
    signal => readSummary(scope, criteria!, signal));
  const download = useFinanceExport(scope, canExport);
  const blocked = busy || report.isFetching || download.pending;
  const result = canRead && !isEcommerceAccessError(report.error) ? report.data : undefined;

  const apply = () => {
    setInvalid(false);
    try {
      const { from, to } = civilWindow(days.from, days.through, zone);
      if (!from || !to) throw new Error("Incomplete financial period");
      const next = { from, to, axis, currency };
      const unchanged = criteria?.from === from && criteria.to === to && criteria.axis === axis && criteria.currency === currency;
      if (canRead && unchanged) void report.refetch();
      else setCriteria(next);
    } catch {
      setInvalid(true);
    }
  };
  const currentFilterText = result && t("business:ecommerce.finance_active_criteria", {
    axis: t("business:ecommerce.finance_axis_" + result.axis),
    from: dateTime(result.from, i18n.language, zone),
    to: dateTime(result.to, i18n.language, zone),
    currency: result.currency,
  });

  return (
    <SectionPanel variant="outlined" aria-busy={report.isFetching}>
      <Typography component="h3" variant="h6">{t("business:ecommerce.finance_reports_heading")}</Typography>
      <Stack component="form" spacing={2} noValidate onSubmit={event => { event.preventDefault(); if (!blocked) apply(); }}>
        <FinanceFilters>
          <SelectSingleInput label={t("business:ecommerce.finance_axis")}
            value={axis} options={axes.map(value => ({ value, label: t("business:ecommerce.finance_axis_" + value) }))}
            onChange={value => {
              const selected = axes.find(option => option === value);
              if (selected) setAxis(selected);
            }} searchable={false} clearable={false} disabled={blocked} required />
          <SelectSingleInput label={t("business:ecommerce.finance_currency")} value={currency}
            options={[reportCurrency]} onChange={value => { if (value === reportCurrency) setCurrency(value); }}
            searchable={false} clearable={false} disabled={blocked} required />
          <DateInput label={t("business:ecommerce.finance_from")} value={days.from} onChange={from => setDays({ ...days, from })}
            required disabled={blocked} error={invalid} />
          <DateInput label={t("business:ecommerce.finance_through")} value={days.through} onChange={through => setDays({ ...days, through })}
            required disabled={blocked} error={invalid} />
        </FinanceFilters>
        <Typography variant="body2" color="text.secondary">{t("business:ecommerce.finance_zone", { timeZone: zone })}</Typography>
        {invalid && <Alert severity="error" tabIndex={-1} ref={invalidSummary}>{t("business:ecommerce.finance_period_invalid")}</Alert>}
        <FinanceActions>
          <Button type="submit" variant="contained" disabled={blocked}>
            {t(canRead ? "business:ecommerce.finance_run_report" : "business:ecommerce.finance_apply")}
          </Button>
          {canExport && (
            <Button variant="outlined" startIcon={<DownloadOutlined />} loading={download.pending}
              disabled={!criteria || blocked || download.disabled} onClick={() => { if (criteria) void download.save(criteria); }}>
              {t("business:ecommerce.finance_download_csv")}
            </Button>
          )}
        </FinanceActions>
      </Stack>
      {download.message && <Alert severity="error">{download.message}</Alert>}
      {criteria && canRead && (
        <StoreReadFeedback error={report.error} loading={report.isLoading} fetching={report.isFetching} retry={report.refetch} />
      )}
      {!canRead && criteria && (
        <Typography role="status" variant="body2" color="text.secondary">{t("business:ecommerce.finance_active_criteria", {
          axis: t("business:ecommerce.finance_axis_" + criteria.axis), currency: criteria.currency,
          from: dateTime(criteria.from, i18n.language, zone), to: dateTime(criteria.to, i18n.language, zone),
        })}</Typography>
      )}
      {result && (
        <Stack spacing={2.5}>
          <Typography color="text.secondary" variant="body2">{currentFilterText}</Typography>
          <Typography color="text.secondary" variant="body2">
            {t("business:ecommerce.finance_report_asof", { date: dateTime(result.asOf, i18n.language, zone) })}
          </Typography>
          <ReportMetrics result={result} />
        </Stack>
      )}
    </SectionPanel>
  );
}
