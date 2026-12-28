import { useEffect, useRef, useState } from "react";
import { hashKey, useQuery } from "@tanstack/react-query";
import { Alert, Box, Button, LinearProgress, Table, TableBody, TableCell, TableHead, TableRow, Typography, useMediaQuery, useTheme } from "@mui/material";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import useAuth from "../../../../../../hooks/useAuth";
import { TableToolbar } from "../../../../../../components/TableToolbar";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import MobileRecordCard from "../../../../../../components/MobileRecordCard";
import DateInput from "../../../../../../components/inputs/DateInput";
import Filter from "../../../../../../components/Filter";
import FilterChips from "../../../../../../components/Filter/components/FilterChips";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { RecordCardSkeleton, TableSkeleton } from "../../../../../../components/skeletons";
import BusinessPagination from "../../../../components/BusinessPagination";
import { getSales } from "../../../../infrastructure/salesServices";
import { demoSaleQueryOptions, notifySaleError, useDemoSalePort } from "../../../../infrastructure/demoSalePort";
import { formatClp } from "../../../../infrastructure/salesPolicies";
import type { Sale } from "../../../../infrastructure/salesTypes";
import { emptySalesRecordFilters, isSalesRecordPaymentMethod, isSalesRecordStatus, SALES_RECORD_PAYMENT_METHODS, SALES_RECORD_STATUSES, salesRecordFilterParams, salesRecordsRegionId } from "./salesRecordFilters";
import { AppliedFilterRow, FilterDates, FilteredTotal, FilteredTotalAmount, RecordsLayout, RecordsPanel, RecordsScroll, SaleStatusLabel } from "./salesRecordsStyles";

interface Props { businessId: string; onOpen: (sale: Sale, triggerId: string) => void }

const PAGE_SIZE = 25;
const ALL_PAYMENT_METHODS = "all";
type FocusDestination = "filters" | "retry" | "next" | "previous";

export default function SalesRecords(props: Props) {
  const demo = useDemoSalePort();
  const { isSessionActive, user, sessionVersion } = useAuth();
  const actorId = user?.id ?? "";
  // Changing actor/business remounts local filters; old observer data cannot become another scope's placeholder.
  return <ScopedSalesRecords key={JSON.stringify([actorId, sessionVersion, props.businessId])} {...props} actorId={actorId} sessionVersion={sessionVersion}
    enabled={Boolean(props.businessId && (demo ? demo.isCurrent() : isSessionActive && actorId))} />;
}

function ScopedSalesRecords({ businessId, onOpen, actorId, sessionVersion, enabled }: Props & { actorId: string; sessionVersion: number; enabled: boolean }) {
  const demo = useDemoSalePort();
  const { t, i18n } = useTranslation(["business", "core"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState(emptySalesRecordFilters);
  const [draft, setDraft] = useState(emptySalesRecordFilters);
  const regionId = salesRecordsRegionId(businessId);
  const recordsArea = useRef<HTMLElement>(null);
  const searchArea = useRef<HTMLDivElement>(null);
  const filterArea = useRef<HTMLDivElement>(null);
  const errorArea = useRef<HTMLDivElement>(null);
  const paginationArea = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<FocusDestination | null>(null);
  const criteria = { limit: PAGE_SIZE, search: search.trim() || undefined, ...salesRecordFilterParams(applied) };
  const queryKey = [...(demo ? ["demo"] : []), "business-sales", businessId, "list", actorId, sessionVersion, criteria, page + 1] as const;
  const query = useQuery({
    queryKey,
    queryFn: (context) => {
      const params = { ...criteria, page: page + 1 };
      return demo ? demo.getSales(businessId, params, context.signal) : getSales(businessId, params);
    },
    enabled,
    ...(demo && demoSaleQueryOptions),
    // A new page can reuse the aggregate. New criteria cannot reuse it.
    placeholderData: (data, previous) =>
      previous && hashKey(previous.queryKey.slice(0, -1)) === hashKey(queryKey.slice(0, -1)) ? data : undefined,
  });
  useEffect(() => { if (demo && query.error) notifySaleError(demo, query.error); }, [demo, query.error]);
  const busy = query.isFetching || query.isPlaceholderData || !enabled;
  const data = enabled ? query.data : undefined;
  const filteredTotal = data?.meta.total_amount;
  const lastPage = Math.max(0, Math.ceil((data?.meta.total ?? 0) / PAGE_SIZE) - 1);
  if (data && !query.isPlaceholderData && !query.isFetching && page > lastPage) setPage(lastPage);

  // Keep keyboard context when a focused chip disappears or a read disables its trigger.
  useEffect(() => {
    const region = recordsArea.current;
    const destination = restoreFocus.current;
    if (busy || !region || !destination) return;
    restoreFocus.current = null;
    const doc = region.ownerDocument;
    if (doc.activeElement !== doc.body && doc.activeElement !== paginationArea.current) return;

    const filter = filterArea.current?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    const retry = errorArea.current?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    const searchInput = searchArea.current?.querySelector<HTMLInputElement>("input:not(:disabled)");
    const pageButton = (direction: "next" | "previous") => {
      const button = doc.getElementById(`${regionId}-page-${direction}`);
      return button instanceof HTMLButtonElement && !button.disabled ? button : undefined;
    };
    const target = destination === "filters" ? filter : destination === "retry" ? retry ?? searchInput
      : pageButton(destination) ?? pageButton(destination === "next" ? "previous" : "next") ?? retry;
    const pagination = destination === "next" || destination === "previous";
    (target ?? region).focus({ preventScroll: !pagination });
  }, [applied, busy, page, query.isError, regionId]);

  function removeFilter(patch: Partial<typeof applied>) {
    restoreFocus.current = "filters";
    setApplied((current) => ({ ...current, ...patch }));
    setPage(0);
  }
  let invalidDraftPeriod = false;
  try { salesRecordFilterParams(draft); } catch { invalidDraftPeriod = true; }
  const hasPeriod = Boolean(applied.from || applied.through);
  const count = Number(applied.status !== null) + Number(applied.paymentMethod !== null) + Number(hasPeriod);
  const paymentLabel = (method: Sale["payment_method"]) =>
    t(`business:pos.payment_${method === "debit_card" || method === "credit_card" ? "card" : method}`);
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, {
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    timeZone: "America/Santiago",
  });
  const rows = (data?.data ?? []).map((sale) => {
    const timestamp = sale.completed_at ?? sale.created_at;
    return {
      sale,
      triggerId: `${regionId}-open-${sale.record_payment?.id ?? sale.id}`,
      timestamp,
      date: dateFormatter.format(new Date(timestamp)),
      payment: paymentLabel(sale.record_payment?.payment_method ?? sale.payment_method),
      amount: formatClp(sale.record_payment?.amount ?? sale.total_amount, i18n.language),
    };
  });
  const columns = [
    { header: t("business:pos.date") },
    { header: t("business:pos.sale_status") }, { header: t("business:pos.payment_method") },
    { header: t("business:pos.total"), align: "right" as const }, { header: t("core:actions"), align: "right" as const },
  ];
  const openLabel = t("business:pos.open_sale");
  const recordsLabel = t("business:pos.sales_history");
  const status = (value: Sale["status"]) => <SaleStatusLabel data-status={value}>{t(`business:pos.status_${value}`)}</SaleStatusLabel>;
  return <RecordsLayout id={regionId} ref={recordsArea} tabIndex={-1} aria-label={recordsLabel}>
    <TableToolbar
      filter={(
        <Box ref={filterArea}>
          <Filter title={t("business:pos.sales_filter_title")} disabled={busy} activeCount={count} applyDisabled={invalidDraftPeriod}
            onOpen={() => setDraft({ ...applied })}
            onFilter={() => { if (!invalidDraftPeriod) { setApplied({ ...draft }); setPage(0); } }}
            onClear={() => { const empty = emptySalesRecordFilters(); setDraft(empty); setApplied(empty); setPage(0); }}>
            <SelectSingleInput label={t("business:pos.sale_status")} placeholder={t("business:pos.sales_status_default")} value={draft.status} disabled={busy}
              options={SALES_RECORD_STATUSES.map((value) => ({ value, label: t(`business:pos.status_${value}`) }))}
              onChange={(value) => { if (value === null || isSalesRecordStatus(value)) setDraft((current) => ({ ...current, status: value })); }} />
            <SelectSingleInput
              label={t("business:pos.payment_method")}
              value={draft.paymentMethod ?? ALL_PAYMENT_METHODS}
              options={[
                { value: ALL_PAYMENT_METHODS, label: t("business:pos.payment_all") },
                ...SALES_RECORD_PAYMENT_METHODS.map((method) => ({ value: method, label: paymentLabel(method) })),
              ]}
              clearable={false}
              searchable={false}
              disabled={busy}
              onChange={(value) => {
                if (value === ALL_PAYMENT_METHODS || isSalesRecordPaymentMethod(value)) {
                  setDraft((current) => ({ ...current, paymentMethod: value === ALL_PAYMENT_METHODS ? null : value }));
                }
              }}
            />
            <FilterDates>
              <DateInput label={t("business:pos.from")} value={draft.from} onChange={(from) => setDraft((current) => ({ ...current, from }))} disabled={busy} error={invalidDraftPeriod} />
              <DateInput label={t("business:pos.sales_through")} value={draft.through} onChange={(through) => setDraft((current) => ({ ...current, through }))} disabled={busy} error={invalidDraftPeriod} />
            </FilterDates>
            <Typography variant="caption" color="text.secondary">{t("business:pos.sales_period_help")}</Typography>
            {invalidDraftPeriod && <Alert severity="error">{t("business:pos.invalid_period")}</Alert>}
          </Filter>
        </Box>
      )}
      selectedFilters={count > 0 && (
        <AppliedFilterRow>
          {applied.status !== null && <FilterChips label={t("business:filter_chips_status", { value: t(`business:pos.status_${applied.status}`) })} disabled={busy}
            onAction={() => removeFilter({ status: null })} />}
          {applied.paymentMethod !== null && <FilterChips label={t("business:pos.payment_filter", { value: paymentLabel(applied.paymentMethod) })} disabled={busy}
            onAction={() => removeFilter({ paymentMethod: null })} />}
          {hasPeriod && <FilterChips label={t("business:pos.sales_period_filter", { from: applied.from, through: applied.through })} disabled={busy}
            onAction={() => removeFilter({ from: "", through: "" })} />}
        </AppliedFilterRow>
      )}
      search={<Box ref={searchArea}><InputSearch value={search} onChange={(value) => { setSearch(value); setPage(0); }} disabled={busy}
        ariaLabel={t("business:pos.sales_search_label")} placeholder={t("business:pos.sales_search_placeholder")} /></Box>}
      actions={filteredTotal !== undefined && <FilteredTotal role="status">
        <Typography variant="body2" color="text.secondary">{t("business:pos.filtered_total")}</Typography>
        <FilteredTotalAmount>{formatClp(filteredTotal, i18n.language)}</FilteredTotalAmount>
      </FilteredTotal>}
    />
    {query.isError && <Box ref={errorArea}>
      <QueryErrorAlert isError isFetching={busy} onRetry={() => {
        if (!busy) {
          restoreFocus.current = "retry";
          return query.refetch();
        }
      }} />
    </Box>}
    <RecordsPanel>
      {query.isFetching && !query.isLoading && <LinearProgress sx={{ position: "absolute", top: 0, left: 0, right: 0, height: 2 }} />}
      <Skeleton loading={query.isLoading} fallback={mobile ? <RecordCardSkeleton /> : <TableSkeleton columns={columns} rows={6} paperSx={{ border: 0, borderRadius: 0, boxShadow: "none" }} />}>
        {mobile ? <Box sx={{ minWidth: 0 }}>
          {rows.map(({ sale, triggerId, date, payment, amount }) => (
            <MobileRecordCard key={triggerId} title={date} accessibleTitle={`${date} · ${payment}`} status={status(sale.status)} disabled={busy}
              fields={[{ key: "payment", label: t("business:pos.payment_method"), value: payment }, { key: "total", label: t("business:pos.total"), value: amount }]}
              primaryActionId={triggerId}
              primaryAction={{ key: "open", label: openLabel, icon: <VisibilityOutlined fontSize="small" />, onClick: () => onOpen(sale, triggerId) }}
              sx={{ "& .MuiButton-root": { bgcolor: "transparent", borderRadius: 0, border: "1px solid", borderColor: "divider" } }} />
          ))}
          {!query.isLoading && !query.isError && rows.length === 0 && <Alert severity="info">{t("business:pos.sales_empty")}</Alert>}
        </Box> : <RecordsScroll tabIndex={0} role="region" aria-label={t("business:pos.sales_results")}>
          <Table sx={{ minWidth: 650 }} aria-label={recordsLabel}><TableHead><TableRow>
          {columns.map((column, index) => <TableCell key={column.header} scope="col" align={column.align} data-sale-actions={index === columns.length - 1 || undefined}>{column.header}</TableCell>)}
        </TableRow></TableHead><TableBody>
          {!query.isLoading && !query.isError && rows.length === 0 && <TableRow><TableCell colSpan={columns.length} align="center" sx={{ py: 6 }}><Typography color="text.secondary">{t("business:pos.sales_empty")}</Typography></TableCell></TableRow>}
          {rows.map(({ sale, triggerId, timestamp, date, payment, amount }) => (
            <TableRow key={triggerId} hover>
              <TableCell component="th" scope="row"><time dateTime={timestamp}>{date}</time></TableCell>
              <TableCell>{status(sale.status)}</TableCell>
              <TableCell>{payment}</TableCell><TableCell align="right" sx={{ fontWeight: 600 }}>{amount}</TableCell>
              <TableCell align="right" data-sale-actions>
                <Button id={triggerId} startIcon={<VisibilityOutlined fontSize="small" />} disabled={busy}
                  onClick={() => onOpen(sale, triggerId)}>{openLabel}</Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody></Table></RecordsScroll>}
      </Skeleton>
      {data && <BusinessPagination component="div" ref={paginationArea} tabIndex={-1} role="group"
        aria-label={t("business:pos.sales_pagination")} aria-busy={busy}
        page={page} rowsPerPage={PAGE_SIZE} rowsPerPageOptions={[]} count={data.meta.total}
        onPageChange={(event, value) => {
          if (!busy) {
            restoreFocus.current = value > page ? "next" : "previous";
            // Keep a keyboard destination before both arrows become disabled.
            if (event?.currentTarget === paginationArea.current?.ownerDocument.activeElement) {
              paginationArea.current?.focus({ preventScroll: true });
            }
            setPage(value);
          }
        }}
        disabled={busy}
        slotProps={{ actions: { nextButton: { id: `${regionId}-page-next` }, previousButton: { id: `${regionId}-page-previous` } } }}
        sx={{
          "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
          "& .MuiTablePagination-toolbar": { paddingInline: 0 },
          "& .MuiTablePagination-actions button": { width: 44, height: 44 },
        }}
        labelDisplayedRows={({ from, to, count: total }) => t("business:pos.pagination", { from, to, count: total })} />}
    </RecordsPanel>
  </RecordsLayout>;
}
