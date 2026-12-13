import { Alert, Button, Grid, LinearProgress, Stack, Typography } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { KpiCardSkeleton } from "../../../../components/skeletons";
import { demoStorageErrorKey } from "../../../../demo/demoQuerySync";
import { formatCashAmount } from "../../infrastructure/cashValues";
import { readDemoBusinessOverview } from "../../infrastructure/demoBusinessOverview";
import { KpiCard, KpiTitle, KpiValue, SectionCard } from "../BusinessDetail/styles";

export default function DemoBusinessOverview({ businessId, onOpenInvoices }: { businessId: string; onOpenInvoices: () => void }) {
  const { t, i18n } = useTranslation("business");
  const locale = i18n.language.startsWith("en") ? "en-US" : "es-CL";
  const overview = useQuery({ queryKey: ["demo", "business", "overview", businessId],
    queryFn: ({ signal }) => readDemoBusinessOverview(businessId, signal), networkMode: "always", retry: false,
    meta: { errorNotification: "handled-locally" } });
  const data = overview.data;
  const month = data && new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${data.month}-01T00:00:00Z`));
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
