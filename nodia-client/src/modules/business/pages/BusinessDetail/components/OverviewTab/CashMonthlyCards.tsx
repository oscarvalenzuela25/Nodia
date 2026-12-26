import { Box, Grid, LinearProgress, Typography } from "@mui/material";
import CallReceivedOutlined from "@mui/icons-material/CallReceivedOutlined";
import CallMadeOutlined from "@mui/icons-material/CallMadeOutlined";
import { Skeleton } from "boneyard-js/react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import useAuth from "../../../../../../hooks/useAuth";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { KpiCardSkeleton } from "../../../../../../components/skeletons";
import { useCashMonthlySummary } from "../../../../infrastructure/useCashServices";
import { formatCashAmount } from "../../../../infrastructure/cashValues";
import { Indicator, IndicatorValue, OverviewCaption, OverviewHeader, OverviewHeading, OverviewPanel } from "./styles";
import { formatOverviewMonth, isOverviewScopeError, overviewLocale } from "./overviewValues";

const cards = [
  { type: "income", title: "business:cash.monthly_income", icon: CallReceivedOutlined, color: "success" },
  { type: "expense", title: "business:cash.monthly_expense", icon: CallMadeOutlined, color: "error" },
] as const;

export default function CashMonthlyCards({ businessId }: { businessId: string }) {
  const { t, i18n } = useTranslation("business");
  const { user, sessionVersion } = useAuth();
  const headingId = useId();
  const query = useCashMonthlySummary({ businessId, actorId: user?.id ?? "", sessionVersion });
  const report = isOverviewScopeError(query.error) ? undefined : query.data;
  const locale = overviewLocale(i18n.resolvedLanguage ?? i18n.language);
  const month = report && formatOverviewMonth(report.period.from.slice(0, 7), locale);

  return (
    <OverviewPanel aria-labelledby={headingId} aria-busy={query.isFetching}>
      <OverviewHeader>
        <OverviewHeading id={headingId}>{t("business:cash.monthly_summary")}</OverviewHeading>
        {month && <OverviewCaption>{month}</OverviewCaption>}
      </OverviewHeader>
      <QueryErrorAlert isError={query.isError} isFetching={query.isFetching} onRetry={query.refetch} />
      {query.isFetching && !query.isLoading && <LinearProgress sx={{ height: 2 }} />}
      <Grid container rowSpacing={3} columnSpacing={2}>
        {cards.map(({ type, title, icon: Icon, color }) => {
          const total = report?.summary[type];
          return (
            <Grid key={type} size={{ xs: 12, md: 6 }}>
              <Skeleton loading={query.isLoading} fallback={<KpiCardSkeleton />}>
                <Indicator>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Icon aria-hidden color={color} fontSize="small" />
                    <Typography component="h3" variant="body2" sx={{ fontWeight: 600 }}>{t(title)}</Typography>
                  </Box>
                  <IndicatorValue>{total ? formatCashAmount(total.total_amount, locale) : "—"}</IndicatorValue>
                  {total && (
                    <OverviewCaption>
                      {t("business:cash.movement_count", {
                        count: total.count,
                        formattedCount: new Intl.NumberFormat(locale).format(total.count),
                      })}
                    </OverviewCaption>
                  )}
                </Indicator>
              </Skeleton>
            </Grid>
          );
        })}
      </Grid>
    </OverviewPanel>
  );
}
