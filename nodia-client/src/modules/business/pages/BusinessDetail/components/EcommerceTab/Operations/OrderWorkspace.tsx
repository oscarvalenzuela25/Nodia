import { Alert, Box, Button, Chip, Stack, Tab, Tabs, Typography, useMediaQuery, useTheme } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { z } from "zod";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import { isTimezone } from "../../../../../../../utils/civilDates";
import { OrderAftercare } from "../Aftercare";
import { StoreReadFeedback } from "../StoreReadFeedback";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { operationKeys, operationRead } from "../infrastructure/operationServices";
import { isEcommerceAccessError, storePath } from "../infrastructure/services";
import { CardActions, SectionPanel, TableResults } from "../styles";
import type { StoreScope } from "../types";
import { CursorControls } from "./CursorControls";
import { browserTimeZone, dateTime } from "./format";
import { FulfillmentPanel } from "./FulfillmentPanel";
import { OrderFilters } from "./OrderFilters";
import { OrderFiscal } from "./OrderFiscal";
import { OrderHistory } from "./OrderHistory";
import { OrderList } from "./OrderList";
import { OrderNotices } from "./OrderNotices";
import { OrderSummary } from "./OrderSummary";
import { emptyOrderFilters, type OrderFilterForm, type orderFilters } from "./orderFilterValues";
import { orderDetail, orderPage } from "./orderSchemas";

type Props = { scope: StoreScope; busy: boolean; capabilities: readonly string[]; timeZone?: string | null };
const detailSections = ["summary", "delivery", "aftercare", "notices", "fiscal", "history"] as const;
type Section = typeof detailSections[number];

function OrderDetails({ scope, orderId, busy, capabilities, timeZone, back }: Props & { orderId: string; back: () => void }) {
  const { t, i18n } = useTranslation("business");
  const [requested, setRequested] = useState<Section>("summary");
  const id = useId();
  const heading = useRef<HTMLHeadingElement | null>(null);
  const desktop = useMediaQuery(useTheme().breakpoints.up("sm"));
  const path = storePath(scope) + "/orders/" + orderId;
  const client = useQueryClient();
  const query = useOperationQuery(scope, ["order", orderId], capabilities.includes("orders:read"), async signal => {
    const result = await operationRead(scope, path, {}, signal, orderDetail);
    if (result.orderId !== orderId) throw new Error("Order projection belongs to another order");
    return result;
  }, order => order.paymentState === "pending" ||
    Boolean(order.refunds?.some(refund => ["requested", "submitting", "pending"].includes(refund.status))));
  const order = isEcommerceAccessError(query.error) ? undefined : query.data;
  const disabled = busy || query.isFetching || query.isError;
  const sections = detailSections.filter(section => {
    if (section === "notices") return capabilities.includes("notifications:read");
    if (section === "fiscal") return capabilities.includes("fiscal:read");
    return true;
  });
  const selected = sections.includes(requested) ? requested : "summary";
  const onChanged = async () => {
    const [result] = await Promise.all([
      query.refetch(),
      client.invalidateQueries({ queryKey: operationKeys(scope, "orders") }),
    ]);
    return result.isError ? null : result.data ?? null;
  };
  const pick = (value: string | null) => {
    const next = sections.find(section => section === value);
    if (next) setRequested(next);
  };
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <Stack spacing={2} aria-busy={query.isFetching}>
      <CardActions>
        <Button variant="outlined" startIcon={<ArrowBackOutlined />} onClick={back}>{t("business:ecommerce.orders_back")}</Button>
      </CardActions>
      <SectionPanel variant="outlined">
        <Stack spacing={1}>
          <Typography component="h3" variant="h5" ref={heading} tabIndex={-1}>
            {order ? t("business:ecommerce.order_number", { number: order.orderNumber }) : t("business:ecommerce.orders_detail")}
          </Typography>
          {order && <>
            <Typography variant="body2" color="text.secondary">{dateTime(order.createdAt, i18n.language, timeZone)}</Typography>
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
              {(["orderState", "paymentState", "fulfillmentState"] as const).map(key =>
                <Chip key={key} size="small" variant="outlined" label={t("business:ecommerce.order_status." + order[key])} />)}
            </Stack>
          </>}
        </Stack>
        <CardActions>
          <Button variant="outlined" disabled={busy || query.isFetching} onClick={() => { void onChanged(); }}>
            {t("business:ecommerce.operations_refresh")}
          </Button>
        </CardActions>
      </SectionPanel>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={onChanged} />
      {order && <>
        {desktop ? (
          <Tabs value={selected} onChange={(_event, value: Section) => pick(value)} variant="scrollable"
            aria-label={t("business:ecommerce.orders_detail")} sx={{ borderBottom: 1, borderColor: "divider" }}>
            {sections.map(section => (
              <Tab key={section} value={section} id={id + section} aria-controls={id + "panel"}
                label={t("business:ecommerce.order_section." + section)} />
            ))}
          </Tabs>
        ) : (
          <SelectSingleInput id={id + "section"} label={t("business:ecommerce.orders_detail")} value={selected}
            options={sections.map(section => ({ value: section, label: t("business:ecommerce.order_section." + section) }))}
            clearable={false} searchable={false} onChange={pick} />
        )}
        <div role={desktop ? "tabpanel" : "region"} id={id + "panel"}
          aria-labelledby={desktop ? id + selected : undefined}
          aria-label={desktop ? undefined : t("business:ecommerce.order_section." + selected)}>
          {selected === "summary" && <OrderSummary order={order} timeZone={timeZone ?? browserTimeZone()} capabilities={capabilities} />}
          {selected === "delivery" && <FulfillmentPanel scope={scope} order={order} busy={disabled} capabilities={capabilities} onChanged={onChanged} />}
          {selected === "aftercare" && <OrderAftercare scope={scope} order={order} busy={disabled} capabilities={capabilities} onChanged={onChanged} />}
          {selected === "notices" && <OrderNotices scope={scope} order={order} busy={disabled} capabilities={capabilities} onChanged={onChanged} />}
          {selected === "fiscal" && <OrderFiscal scope={scope} order={order} busy={disabled} capabilities={capabilities} onChanged={onChanged} />}
          {selected === "history" && <OrderHistory order={order} timeZone={timeZone ?? browserTimeZone()}
            canReadPrivate={capabilities.includes("orders:read_private")} />}
        </div>
      </>}
    </Stack>
  );
}

export function OrdersView({ scope, busy, capabilities, timeZone }: Props) {
  const { t } = useTranslation("business");
  const [params, setParams] = useSearchParams();
  const desktop = useMediaQuery(useTheme().breakpoints.up("sm"));
  const [applied, setApplied] = useState<{ values: OrderFilterForm; filters: ReturnType<typeof orderFilters> }>({
    values: emptyOrderFilters, filters: {},
  });
  const [cursors, setCursors] = useState<string[]>([]);
  const keyPrefix = useId();
  const heading = useRef<HTMLHeadingElement | null>(null);
  const returnFocus = useRef(false);
  const lastOpened = useRef<string | null>(null);
  const zone = isTimezone(timeZone) ? timeZone : browserTimeZone();
  const raw = params.get("ecommerceOrder");
  const parsed = z.uuid().safeParse(raw);
  const selected = parsed.success ? parsed.data.toLowerCase() : undefined;
  const setOrder = (orderId?: string) => {
    if (!orderId) returnFocus.current = true;
    setParams(previous => {
      const revised = new URLSearchParams(previous);
      if (orderId) revised.set("ecommerceOrder", orderId);
      else revised.delete("ecommerceOrder");
      return revised;
    }, { preventScrollReset: true, replace: !orderId });
  };
  const cursor = cursors.at(-1);
  const list = useOperationQuery(scope, ["orders", applied.filters, cursor], raw === null && capabilities.includes("orders:read"),
    signal => operationRead(scope, storePath(scope) + "/orders", { ...applied.filters, cursor, limit: 25 }, signal, orderPage));
  const page = isEcommerceAccessError(list.error) ? undefined : list.data;
  const controlsBusy = busy || list.isFetching;
  const focusId = (orderId: string) => keyPrefix + orderId;
  useEffect(() => {
    if (raw !== null) {
      returnFocus.current = true;
      if (selected) lastOpened.current = selected;
      return;
    }
    if (controlsBusy || !returnFocus.current) return;
    returnFocus.current = false;
    const previous = lastOpened.current ? document.getElementById(keyPrefix + lastOpened.current) : null;
    (previous ?? heading.current)?.focus();
  }, [raw, selected, controlsBusy, keyPrefix]);
  const apply = (values: OrderFilterForm, filters: ReturnType<typeof orderFilters>) => {
    setApplied({ values, filters });
    setCursors([]);
  };

  return (
    <>
      <div hidden={raw !== null}>
        <Stack spacing={2} aria-busy={list.isFetching}>
          <Typography component="h3" variant="h6" ref={heading} tabIndex={-1}>{t("business:ecommerce.orders")}</Typography>
          <Box component="details" open={desktop} sx={{
            "& > summary": { cursor: "pointer", fontWeight: 600, py: 1.5 },
            "& > summary:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
          }}>
            <Typography component="summary" variant="body2">{t("business:ecommerce.orders_filters")}</Typography>
            <OrderFilters initial={applied.values} timeZone={zone} busy={controlsBusy} apply={apply}
              reset={() => apply(emptyOrderFilters, {})} />
          </Box>
          <StoreReadFeedback error={list.error} loading={list.isLoading} fetching={list.isFetching} retry={list.refetch} />
          <TableResults>
            {page && <OrderList items={page.items} timeZone={zone} disabled={controlsBusy || list.isError} open={setOrder} focusId={focusId} />}
            <CursorControls page={1 + cursors.length} next={Boolean(page?.nextCursor)} busy={controlsBusy || list.isError}
              onPrevious={() => setCursors(value => value.slice(0, -1))}
              onNext={() => { if (page?.nextCursor) setCursors([...cursors, page.nextCursor]); }} />
          </TableResults>
        </Stack>
      </div>
      {selected && <OrderDetails key={selected} scope={scope} orderId={selected} busy={busy} capabilities={capabilities} timeZone={zone}
        back={() => setOrder()} />}
      {raw !== null && !selected && (
        <Stack spacing={2}>
          <Alert severity="error">{t("business:ecommerce.orders_invalid_reference")}</Alert>
          <CardActions><Button variant="outlined" onClick={() => setOrder()}>{t("business:ecommerce.orders_back")}</Button></CardActions>
        </Stack>
      )}
    </>
  );
}
