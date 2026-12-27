import type { FC } from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Button, Chip, Grid, LinearProgress, MenuItem, Select, Typography } from "@mui/material";
import Inventory2Outlined from "@mui/icons-material/Inventory2Outlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { Skeleton } from "boneyard-js/react";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { IndicatorSkeleton, KeyProvidersSkeleton } from "./OverviewLoading";
import { cashToday } from "../../../../infrastructure/cashValues";
import { useInvoices, useProductAvailability, useProducts, useProviders } from "../../../../infrastructure/useServices";
import type { InvoiceEntity } from "../../../../infrastructure/types";
import { ScrollablePanelContent } from "../../styles";
import CashMonthlyCards from "./CashMonthlyCards";
import RecentInvoices from "./RecentInvoices";
import { formatOverviewMonth, isOverviewScopeError, overviewLocale } from "./overviewValues";
import { Indicator, IndicatorValue, OverviewCaption, OverviewCard, OverviewHeader, OverviewHeading } from "./styles";

interface Props {
  businessId: string;
  onOpenInvoices?: () => void;
  onOpenNewProvider?: () => void;
  onOpenNewProduct?: () => void;
  onOpenNewInvoice?: () => void;
}

function invoiceMonth(invoice: InvoiceEntity): string | undefined {
  const value = invoice.data?.issue_date || invoice.created_at;
  if (typeof value !== "string" || !value) return;
  const isoMonth = /^(\d{4}-(?:0[1-9]|1[0-2]))-\d{2}/.exec(value)?.[1];
  if (isoMonth) return isoMonth;
  const parsed = new Date(value);
  if (Number.isFinite(parsed.valueOf())) return cashToday(parsed.valueOf()).slice(0, 7);
}

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export const OverviewTab: FC<Props> = ({
  businessId,
  onOpenInvoices,
  onOpenNewProvider,
  onOpenNewProduct,
  onOpenNewInvoice,
}) => {
  const { t, i18n } = useTranslation(["business", "core"]);
  const locale = overviewLocale(i18n.resolvedLanguage ?? i18n.language);
  const [currentMonth] = useState(() => cashToday().slice(0, 7));
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const availability = useProductAvailability(businessId);
  const products = useProducts({ limit: 1, q: { business_id_eq: businessId, s: "created_at desc" } });
  const providers = useProviders({ all: true, q: { business_id_eq: businessId, s: "created_at desc" } });
  const invoices = useInvoices({ all: true, q: { business_id_eq: businessId, s: "created_at desc" } });

  const productData = isOverviewScopeError(products.error) ? undefined : products.data;
  const providerData = isOverviewScopeError(providers.error) ? undefined : providers.data;
  const invoiceData = isOverviewScopeError(invoices.error) ? undefined : invoices.data;
  const stock = isOverviewScopeError(availability.error) ? undefined : availability.data;
  const productCount = productData?.meta?.total_items;
  const hasProductCount = typeof productCount === "number" && Number.isSafeInteger(productCount) &&
    productCount >= 0 && Array.isArray(productData?.data) &&
    productData.data.every((product) => product?.business_id === businessId);
  const providerRecords = Array.isArray(providerData?.data)
    ? providerData.data.filter((provider) => provider?.business_id === businessId)
    : [];
  const activeProviders = providerRecords.filter((provider) => provider.is_active);
  const inactiveCount = providerRecords.filter((provider) => !provider.is_active).length;
  const providersComplete = Array.isArray(providerData?.data) &&
    providerData.data.length === providerRecords.length &&
    providerData.meta?.total_items === providerRecords.length;
  const invoicesComplete = Array.isArray(invoiceData?.data) &&
    invoiceData.meta?.total_items === invoiceData.data.length &&
    invoiceData.data.every((invoice) => invoice?.business_id === businessId);

  // Aggregate across the exact invoice query and keep the selected civil month after a revalidation.
  const monthlyInvoices = useMemo(() => {
    const amounts = new Map<string, bigint | null>();
    for (const invoice of Array.isArray(invoiceData?.data) ? invoiceData.data : []) {
      if (invoice?.business_id !== businessId) continue;
      const month = invoiceMonth(invoice);
      if (!month) continue;
      const accumulated = amounts.get(month);
      amounts.set(month, accumulated === null || !Number.isSafeInteger(invoice.total_amount)
        ? null
        : (accumulated ?? 0n) + BigInt(invoice.total_amount));
    }
    return amounts;
  }, [businessId, invoiceData]);
  const availableMonths = [...new Set([currentMonth, selectedMonth, ...monthlyInvoices.keys()])].sort().reverse();
  const selectedAmount = monthlyInvoices.get(selectedMonth);
  const hasInvoiceTotal = invoicesComplete && selectedAmount !== null;
  const inStock = stock?.in_stock;
  const outOfStock = stock?.out_of_stock;
  const untracked = stock?.untracked;
  const hasStock = isCount(inStock) && isCount(outOfStock) && isCount(untracked);
  const loadingSummary = products.isLoading || providers.isLoading || invoices.isLoading;
  const refreshingSummary = products.isFetching || providers.isFetching || invoices.isFetching || availability.isFetching;
  const summaryError = products.isError || providers.isError || invoices.isError || availability.isError;
  const retrySummary = () => {
    for (const query of [products, providers, invoices, availability]) {
      if (query.isError) void query.refetch({ cancelRefetch: false });
    }
  };

  return (
    <Box sx={{ display: "grid", gap: 3, minWidth: 0 }}>
      <QueryErrorAlert isError={summaryError} isFetching={refreshingSummary} onRetry={retrySummary} />
      {refreshingSummary && !loadingSummary && <LinearProgress sx={{ height: 2 }} />}
      {!loadingSummary && (!hasProductCount || !providersComplete || !hasInvoiceTotal) && (
        <OverviewCaption role="status">{t("business:aggregates_unavailable")}</OverviewCaption>
      )}

      {/* Desktop rows: catalog/performance, cash, registered/key providers, recent invoices. */}
      <Grid container rowSpacing={3} columnSpacing={2} sx={{ minWidth: 0 }}>
        {/* KPI 1: Catálogo de Productos */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Skeleton loading={products.isLoading} fallback={<IndicatorSkeleton />}>
            <Indicator>
              <OverviewHeader>
                <OverviewHeading>{t("business:kpi_products_label")}</OverviewHeading>
                <Inventory2Outlined aria-hidden color="primary" fontSize="small" />
              </OverviewHeader>
              <IndicatorValue>
                {hasProductCount ? productCount.toLocaleString(locale) : "—"}
                {" "}<Typography component="span" variant="subtitle2" color="text.secondary">
                  {t("business:kpi_products_unit")}
                </Typography>
              </IndicatorValue>
              {availability.isError && <OverviewCaption>{t("business:pos.availability_error")}</OverviewCaption>}
              {hasStock && (
                <>
                  <OverviewCaption>{t("business:stock_tracking.summary")}</OverviewCaption>
                  <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                    <Chip size="small" color="success" variant="outlined" sx={{ color: "text.primary" }}
                      label={`${t("business:stock_tracking.in_stock")}: ${inStock.toLocaleString(locale)}`} />
                    <Chip size="small" color="error" variant="outlined" sx={{ color: "text.primary" }}
                      label={`${t("business:stock_tracking.out_of_stock")}: ${outOfStock.toLocaleString(locale)}`} />
                    <Chip size="small" variant="outlined" label={`${t("business:stock_tracking.untracked")}: ${untracked.toLocaleString(locale)}`} />
                  </Box>
                </>
              )}
              {onOpenNewProduct && (
                <Button variant="outlined" startIcon={<AddOutlined />} onClick={onOpenNewProduct}
                  disabled={products.isLoading || products.isFetching || products.isError}
                  sx={{ minHeight: 44, mt: 0.75, alignSelf: { xs: "stretch", sm: "flex-start" } }}>
                  {t("business:quick_action_new_product")}
                </Button>
              )}
            </Indicator>
          </Skeleton>
        </Grid>

        {/* Commercial performance beside the product catalog */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Skeleton loading={invoices.isLoading} fallback={<IndicatorSkeleton />}>
            <Indicator>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: "0.045em" }}>
                {t("business:kpi_invoices_title")}
              </Typography>
              <OverviewHeader>
                <OverviewHeading>{t("business:kpi_invoices_label")}</OverviewHeading>
                <Select
                  size="small"
                  disabled={invoices.isFetching || invoices.isError}
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  inputProps={{ "aria-label": t("business:kpi_invoices_month_label") }}
                  SelectDisplayProps={{ style: { boxSizing: "border-box", minHeight: 44 } }}
                  data-testid="kpi-invoices-month-select"
                  sx={{ height: "auto", minHeight: 44, maxWidth: "100%", width: { xs: "100%", sm: "auto" },
                    "& .MuiSelect-select": { display: "flex", alignItems: "center" } }}
                >
                  {availableMonths.map((month) => (
                    <MenuItem key={month} value={month} sx={{ minHeight: 44 }}>
                      {formatOverviewMonth(month, locale)}
                    </MenuItem>
                  ))}
                </Select>
              </OverviewHeader>
              <OverviewCaption data-testid="kpi-invoices-month-caption">
                {t("business:kpi_invoices_month_caption", { month: formatOverviewMonth(selectedMonth, locale) })}
              </OverviewCaption>
              <IndicatorValue data-testid="kpi-invoiced-current-month">
                {hasInvoiceTotal ? `$${(selectedAmount ?? 0n).toLocaleString(locale)}` : "—"}
              </IndicatorValue>
            </Indicator>
          </Skeleton>
        </Grid>

        <Grid size={12}>
          <CashMonthlyCards businessId={businessId} />
        </Grid>

        {/* Registered providers beside key providers */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Skeleton loading={providers.isLoading} fallback={<IndicatorSkeleton />}>
            <Indicator>
              <OverviewHeader>
                <OverviewHeading>{t("business:kpi_providers_label")}</OverviewHeading>
                <StorefrontOutlined aria-hidden color="primary" fontSize="small" />
              </OverviewHeader>
              {providersComplete ? (
                <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                  <Chip size="small" color="success" variant="outlined" sx={{ color: "text.primary" }} data-testid="kpi-providers-active-chip"
                    label={t(activeProviders.length === 1 ? "business:kpi_providers_active_single" : "business:kpi_providers_active_plural", { count: activeProviders.length })} />
                  <Chip size="small" variant="outlined" data-testid="kpi-providers-inactive-chip"
                    label={t(inactiveCount === 1 ? "business:kpi_providers_inactive_single" : "business:kpi_providers_inactive_plural", { count: inactiveCount })} />
                </Box>
              ) : <OverviewCaption>—</OverviewCaption>}
              {onOpenNewProvider && (
                <Button variant="outlined" startIcon={<AddOutlined />} onClick={onOpenNewProvider}
                  disabled={providers.isLoading || providers.isFetching || providers.isError}
                  sx={{ minHeight: 44, mt: 0.75, alignSelf: { xs: "stretch", sm: "flex-start" } }}>
                  {t("business:quick_action_new_provider")}
                </Button>
              )}
            </Indicator>
          </Skeleton>
        </Grid>

        {/* Key Providers Widget */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Skeleton loading={providers.isLoading} fallback={<KeyProvidersSkeleton />}>
            <OverviewCard aria-labelledby="overview-key-providers" aria-busy={providers.isFetching}>
              <OverviewHeading id="overview-key-providers">{t("business:key_providers_title")}</OverviewHeading>
              <OverviewCaption data-testid="key-providers-explanation">{t("business:pos.providers_explanation")}</OverviewCaption>
              {activeProviders.length > 0 ? (
                <ScrollablePanelContent role="region" aria-labelledby="overview-key-providers" tabIndex={0} data-testid="key-providers-scroll-panel">
                  {activeProviders.map((provider) => (
                    <Box key={provider.id} data-testid={`key-provider-progress-${provider.id}`}
                      sx={{ display: "flex", justifyContent: "space-between", gap: 1, minWidth: 0, py: 1.25,
                        borderTop: "1px solid", borderColor: "divider" }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>{provider.name}</Typography>
                      <OverviewCaption sx={{ flexShrink: 0 }}>{t("business:status_active")}</OverviewCaption>
                    </Box>
                  ))}
                </ScrollablePanelContent>
              ) : providersComplete && <OverviewCaption>{t("business:no_active_providers")}</OverviewCaption>}
            </OverviewCard>
          </Skeleton>
        </Grid>

        <Grid size={12}>
          <RecentInvoices businessId={businessId} onOpenInvoices={onOpenInvoices} onOpenNewInvoice={onOpenNewInvoice} />
        </Grid>
      </Grid>
    </Box>
  );
};

export default OverviewTab;
