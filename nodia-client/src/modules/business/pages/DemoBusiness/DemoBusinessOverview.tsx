import { useId, useLayoutEffect, useRef, useState } from "react";
import { Alert, Box, Button, Grid, IconButton, LinearProgress, ListItemIcon, Menu, MenuItem, Skeleton as MuiSkeleton, Stack, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { KpiCardSkeleton } from "../../../../components/skeletons";
import { demoStorageErrorKey } from "../../../../demo/demoQuerySync";
import { formatCashAmount } from "../../infrastructure/cashValues";
import { readDemoBusinessOverview } from "../../infrastructure/demoBusinessOverview";
import { DemoInvoicePreview } from "../BusinessDetail/components/InvoicesTab/components/InvoicePreviewModal/InvoicePreviewModal";
import { KpiCard, KpiTitle, KpiValue, SectionCard } from "../BusinessDetail/styles";
import {
  DemoInvoiceSummaryRow, DemoOverviewColumns, DemoOverviewRows, DemoOverviewSection,
  DemoOverviewStats, DemoOverviewSurface,
} from "./styles";

type InvoiceSummary = Awaited<ReturnType<typeof readDemoBusinessOverview>>["recentInvoices"][number];
type Props = {
  businessId: string;
  onOpenInvoices: () => void;
  onCreateInvoice?: () => void;
  onCreateProvider?: () => void;
  editorial?: boolean;
};
const overviewAction = { minHeight: 44, width: { xs: "100%", sm: "auto" } };

export default function DemoBusinessOverview({ businessId, onOpenInvoices, onCreateInvoice, onCreateProvider, editorial = false }: Props) {
  const { t, i18n } = useTranslation("business");
  const locale = i18n.language.startsWith("en") ? "en-US" : "es-CL";
  const overview = useQuery({ queryKey: ["demo", "business", "overview", businessId],
    queryFn: ({ signal }) => readDemoBusinessOverview(businessId, signal), networkMode: "always", retry: false,
    meta: { errorNotification: "handled-locally" } });
  const [selectedPeriod, setSelectedPeriod] = useState<string>();
  const [menu, setMenu] = useState<{ invoice: InvoiceSummary; anchor: HTMLButtonElement }>();
  const [preview, setPreview] = useState<{ invoice: InvoiceSummary; open: boolean }>();
  const previewOrigin = useRef<HTMLButtonElement>(null);
  const retryOrigin = useRef<HTMLButtonElement>(null);
  const invoiceHeading = useRef<HTMLHeadingElement>(null);
  const overviewId = useId();
  const data = overview.data;
  const months = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const monthLabel = (period: string) => months
    .format(new Date(`${period}-01T00:00:00Z`));
  const month = data && monthLabel(data.month);
  const counts = new Intl.NumberFormat(locale);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const metrics = [
    { title: "kpi_products_label", value: data && counts.format(data.productsCount) },
    { title: "kpi_providers_label", value: data && counts.format(data.providersCount) },
    { title: "market_lists.title", value: data && counts.format(data.listsCount) },
    { title: "kpi_invoices_label", value: data && formatCashAmount(data.monthlyBilled, locale), month },
    { title: "cash.monthly_income", value: data && formatCashAmount(data.monthlyIncome, locale), month },
    { title: "cash.monthly_expense", value: data && formatCashAmount(data.monthlyExpense, locale), month },
  ] as const;
  const error = overview.isError ? demoStorageErrorKey(overview.error) : undefined;

  useLayoutEffect(() => {
    const origin = retryOrigin.current;
    if (!origin || overview.isFetching) return;
    retryOrigin.current = null;
    if (origin.ownerDocument.activeElement !== origin.ownerDocument.body) return;
    (origin.isConnected && !origin.disabled ? origin : invoiceHeading.current)?.focus({ preventScroll: true });
  }, [overview.dataUpdatedAt, overview.errorUpdatedAt, overview.isFetching]);

  if (editorial) {
    const invoiceMonth = data?.billedByMonth.find(({ period }) => period === selectedPeriod)
      ?? data?.billedByMonth.find(({ period }) => period === data.month);
    const menuId = `${overviewId}-recent-menu`;
    const invoiceTitleId = `${overviewId}-invoice-title`;
    return (
      <DemoOverviewSurface aria-label={t("tab_overview")} aria-busy={overview.isFetching}>
        {error && <Alert severity="error" action={<Button
          variant="outlined" color="inherit" disabled={overview.isFetching}
          onClick={event => {
            if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) retryOrigin.current = event.currentTarget;
            void overview.refetch();
          }}>{t("core:retry")}</Button>}>{t(error)}</Alert>}
        {overview.isFetching && data && <LinearProgress sx={{ height: 2 }} />}
        {overview.isLoading && (
          <Skeleton loading fallback={
            <Stack spacing={3} aria-hidden="true">
              <DemoOverviewStats data-summary-counts>
                {metrics.slice(0, 3).map(({ title }) => (
                  <div key={title}>
                    <MuiSkeleton animation={false} component="dt" width="65%" height={22} />
                    <MuiSkeleton animation={false} component="dd" width={24} height={22} />
                  </div>
                ))}
              </DemoOverviewStats>
              <DemoOverviewColumns>
                {[0, 1].map((index) => (
                  <DemoOverviewSection key={index}>
                    <MuiSkeleton animation={false} width="60%" height={28} />
                    <MuiSkeleton animation={false} width="45%" height={24} />
                    <MuiSkeleton animation={false} width="32%" height={36} />
                  </DemoOverviewSection>
                ))}
              </DemoOverviewColumns>
            </Stack>
          }>
            <Box sx={{ minHeight: 120 }} />
          </Skeleton>
        )}
        {data && <>
          <DemoOverviewStats data-summary-counts>
            {metrics.slice(0, 3).map(metric => (
              <div key={metric.title}><dt>{t(metric.title)}</dt><dd>{metric.value}</dd></div>
            ))}
          </DemoOverviewStats>
          <DemoOverviewColumns>
            <DemoOverviewSection aria-labelledby={`${overviewId}-billing`}>
              <h2 id={`${overviewId}-billing`}>{t("kpi_invoices_label")}</h2>
              {invoiceMonth && <>
                {data.billedByMonth.length > 1 && <SelectSingleInput
                  label={t("kpi_invoices_month_label")}
                  value={invoiceMonth.period}
                  options={data.billedByMonth.map(({ period }) => ({ value: period, label: monthLabel(period) }))}
                  onChange={period => { if (period) setSelectedPeriod(period); }}
                  clearable={false}
                  disabled={overview.isFetching}
                />}
                <Typography color="text.secondary" variant="body2">
                  {t("kpi_invoices_month_caption", { month: monthLabel(invoiceMonth.period) })}
                </Typography>
                <Typography component="p" variant="h5" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                  {formatCashAmount(invoiceMonth.amount, locale)}
                </Typography>
              </>}
            </DemoOverviewSection>
            <DemoOverviewSection aria-labelledby={`${overviewId}-cash`}>
              <h2 id={`${overviewId}-cash`}>{t("tab_cash")}</h2>
              <Typography color="text.secondary" variant="body2">{month}</Typography>
              <DemoOverviewStats>
                {metrics.slice(4).map(metric => (
                  <div key={metric.title}><dt>{t(metric.title)}</dt><dd>{metric.value}</dd></div>
                ))}
              </DemoOverviewStats>
            </DemoOverviewSection>
          </DemoOverviewColumns>
          <DemoOverviewColumns>
            <DemoOverviewSection aria-labelledby={`${overviewId}-providers`}>
              <h2 id={`${overviewId}-providers`}>{t("key_providers_title")}</h2>
              {data.activeProviders.length > 0 ? (
                <DemoOverviewRows>
                  {data.activeProviders.map(provider => <li key={provider.id}>
                    <Typography sx={{ overflowWrap: "anywhere" }}>{provider.name}</Typography>
                  </li>)}
                </DemoOverviewRows>
              ) : <Typography color="text.secondary">{t("no_active_providers")}</Typography>}
              {onCreateProvider && <Box><Button variant="outlined" startIcon={<AddOutlined />}
                onClick={onCreateProvider} disabled={overview.isFetching} sx={overviewAction}>
                {t("new_provider_btn")}
              </Button></Box>}
            </DemoOverviewSection>
            <DemoOverviewSection aria-labelledby={invoiceTitleId}>
              <h2 id={invoiceTitleId} ref={invoiceHeading} tabIndex={-1}>{t("recent_invoices_title")}</h2>
              {data.recentInvoices.length > 0 ? (
                <DemoOverviewRows>
                  {data.recentInvoices.map(invoice => (
                    <DemoInvoiceSummaryRow key={invoice.id}>
                      <Box data-invoice-identity sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600 }}>{invoice.code || invoice.id}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {dates.format(new Date(`${invoice.date}T00:00:00Z`))}
                        </Typography>
                        {invoice.providerName && <Typography variant="body2" color="text.secondary">{invoice.providerName}</Typography>}
                      </Box>
                      <Typography data-invoice-amount>{formatCashAmount(invoice.amount, locale)}</Typography>
                      {invoice.attachmentName && (
                        <IconButton
                          aria-label={`${t("core:actions")} · ${invoice.code || invoice.id}`}
                          aria-haspopup="menu"
                          aria-expanded={menu?.invoice.id === invoice.id}
                          aria-controls={menu?.invoice.id === invoice.id ? menuId : undefined}
                          disabled={overview.isFetching}
                          onClick={event => setMenu({ invoice, anchor: event.currentTarget })}
                        >
                          <MoreVertOutlined />
                        </IconButton>
                      )}
                    </DemoInvoiceSummaryRow>
                  ))}
                </DemoOverviewRows>
              ) : <Typography color="text.secondary">{t("invoices_empty_desc")}</Typography>}
              <Stack direction={{ xs: "column", sm: "row" }} sx={{ flexWrap: "wrap", gap: 1, alignItems: { sm: "center" } }}>
                <Button variant="outlined" endIcon={<ArrowForwardOutlined />} onClick={onOpenInvoices}
                  disabled={overview.isFetching} sx={overviewAction}>{t("view_all_invoices")}</Button>
                {onCreateInvoice && <Button variant="contained" startIcon={<AddOutlined />} onClick={onCreateInvoice}
                  disabled={overview.isFetching} sx={overviewAction}>{t("new_invoice_btn")}</Button>}
              </Stack>
            </DemoOverviewSection>
          </DemoOverviewColumns>
        </>}
        <Menu open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(undefined)}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          slotProps={{ list: { id: menuId, "aria-label": t("core:actions"), sx: { "& .MuiMenuItem-root": { minHeight: 44 } } } }}>
          <MenuItem disabled={overview.isFetching} onClick={() => {
            if (!menu) return;
            previewOrigin.current = menu.anchor;
            setPreview({ invoice: menu.invoice, open: true });
            setMenu(undefined);
          }}>
            <ListItemIcon><VisibilityOutlined fontSize="small" /></ListItemIcon>
            {t("invoice_view_file_tooltip")}
          </MenuItem>
        </Menu>
        {preview && <DemoInvoicePreview businessId={businessId} invoice={preview.invoice} open={preview.open}
            onClose={() => setPreview({ ...preview, open: false })} onExited={() => {
              const origin = previewOrigin.current;
              previewOrigin.current = null;
              setPreview(undefined);
              (origin?.isConnected && !origin.disabled ? origin : invoiceHeading.current)?.focus({ preventScroll: true });
            }} />}
      </DemoOverviewSurface>
    );
  }

  return <Stack spacing={3} aria-busy={overview.isFetching}>
    {error && <Alert severity="error" action={<Button disabled={overview.isFetching} onClick={() => void overview.refetch()}>
      {t("core:retry")}
    </Button>}>{t(error)}</Alert>}
    {overview.isFetching && !overview.isPending && <LinearProgress sx={{ height: 2 }} />}
    {(overview.isPending || data) && <Grid container rowSpacing={3} columnSpacing={2}>
      {metrics.map(metric => <Grid key={metric.title} size={{ xs: 12, sm: 6, lg: 4 }}>
        <Skeleton loading={overview.isPending} fallback={<KpiCardSkeleton />}>
          <KpiCard as="article">
            <KpiTitle as="h2">{t(metric.title)}</KpiTitle>
            {"month" in metric && metric.month && <Typography variant="caption" color="text.secondary">{metric.month}</Typography>}
            <KpiValue as="p" sx={{ overflowWrap: "anywhere" }}>{metric.value}</KpiValue>
          </KpiCard>
        </Skeleton>
      </Grid>)}
    </Grid>}
    {data && <SectionCard as="section" aria-label={t("recent_invoices_title")}>
      <Stack spacing={2}>
        <Typography component="h2" variant="h6">{t("recent_invoices_title")}</Typography>
        {data.recentInvoices.length ? <Stack component="ul" spacing={1} sx={{ m: 0, pl: 2.5 }}>
          {data.recentInvoices.map(invoice => <Typography component="li" key={invoice.id} sx={{ overflowWrap: "anywhere" }}>
            {t("demo_recent_invoice", { code: invoice.code || invoice.id,
              date: dates.format(new Date(`${invoice.date}T00:00:00Z`)),
              amount: formatCashAmount(invoice.amount, locale) })}
          </Typography>)}
        </Stack> : <Typography color="text.secondary">{t("invoices_empty_desc")}</Typography>}
        <Button variant="outlined" onClick={onOpenInvoices} disabled={overview.isFetching}
          sx={{ alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 44 }}>{t("view_all_invoices")}</Button>
      </Stack>
    </SectionCard>}
  </Stack>;
}
