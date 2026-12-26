import { useEffect, useId, useMemo, useRef } from "react";
import { Alert, Box, Button, IconButton, LinearProgress, Stack, Typography, useTheme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import { isAxiosError } from "axios";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import QueryErrorAlert from "../../../../../../../../components/QueryErrorAlert";
import type { ProductEntity } from "../../../../../../infrastructure/types";
import { useProductHistory } from "../../../../../../infrastructure/useProductHistory";
import { isMeasurementUnit } from "../../../../../../infrastructure/measurementUnits";
import { formatQuantity } from "../../../../../../infrastructure/saleQuantities";
import { formatClp } from "../../../../../../infrastructure/salesPolicies";
import { groupProductHistory, HISTORY_TIME_ZONE } from "./history";
import {
  ChangeList, DayHeading, EventCard, EventGlyph, EventList, EventRow, HistoryBody,
  HistoryDrawer, HistoryEmblem, HistoryFooter, HistoryHeader, ValueCell, ValueComparison,
} from "./styles";

type Props = {
  product: Pick<ProductEntity, "id" | "business_id" | "name">;
  onClose: () => void;
};

const eventIcons = {
  create: AddOutlined,
  update: EditOutlined,
  price_rule: LinkOutlined,
  publication: EditOutlined,
  image_saved: ImageOutlined,
  image_removed: ImageOutlined,
  image_record: ImageOutlined,
  record: HistoryOutlined,
};

const moneyFields = ["cost_price", "cost_price_tax", "sale_price", "offer_price"];
type Change = ReturnType<typeof groupProductHistory>[number]["events"][number]["changes"][number];

export default function ProductHistoryDrawer({ product, onClose }: Props) {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const { editorial } = useTheme();
  const headingId = useId();
  const productId = useId();
  const scope = `${product.business_id}:${product.id}`;
  const paper = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const eventHeadings = useRef(new Map<string, HTMLElement>());
  const pageAdvance = useRef<{ scope: string; last: string; trigger: HTMLButtonElement }>(null);
  const history = useProductHistory(product.business_id, product.id);
  const denied = isAxiosError(history.error) && [401, 403, 404].includes(history.error.response?.status ?? 0);
  const days = useMemo(
    () => denied ? [] : groupProductHistory(history.data?.pages.flatMap(({ data }) => data) ?? [], history.hasNextPage),
    [denied, history.data, history.hasNextPage],
  );
  const language = i18n.resolvedLanguage ?? i18n.language;
  const locale = language.startsWith("en") ? "en-CL" : "es-CL";
  const { dayFormat, timeFormat, numberFormat } = useMemo(() => ({
    dayFormat: new Intl.DateTimeFormat(locale, {
      timeZone: HISTORY_TIME_ZONE, weekday: "long", day: "numeric", month: "long", year: "numeric",
    }),
    timeFormat: new Intl.DateTimeFormat(locale, {
      timeZone: HISTORY_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }),
    numberFormat: new Intl.NumberFormat(locale, { maximumFractionDigits: 12 }),
  }), [locale]);

  function valueText(field: Change["field"], value: Change["after"]): string {
    if (value === undefined) return t("business:product_history.unavailable");
    if (value === null || value === "") return t("business:product_history.no_value");
    if (typeof value === "boolean") {
      if (field === "is_publish") return t(value ? "business:publication.published" : "business:publication.unpublished");
      return t(value ? "business:product_history.yes" : "business:product_history.no");
    }
    if (typeof value === "number") {
      if (moneyFields.includes(field)) return formatClp(String(value), language);
      if (field === "stock") return formatQuantity(value, language);
      if (field === "ocr_stock_multiplier") return value.toLocaleString(locale, { maximumSignificantDigits: 21 });
      return numberFormat.format(value);
    }
    if (typeof value === "object") {
      const fields = value.fields.map((name) => t(`business:product_history.fields.${name}`)).join(", ");
      return "divisor" in value
        ? t("business:product_history.ocr_summary", { divisor: numberFormat.format(value.divisor), fields })
        : t("business:product_history.rule_summary", { id: value.target_product_id, fields });
    }
    if (field === "measurement_unit" && isMeasurementUnit(value)) return t(`product:units.${value}`);
    return value;
  }

  const pagingError = history.isFetchNextPageError && !denied;
  const blocked = history.isPaused && !history.data;
  const loadMore = (trigger?: HTMLButtonElement) => {
    const last = days.at(-1)?.events.at(-1)?.id;
    if (editorial && last && trigger && trigger === trigger.ownerDocument.activeElement) {
      pageAdvance.current = { scope, last, trigger };
    }
    return history.fetchNextPage({ cancelRefetch: false });
  };

  useEffect(() => {
    const advance = pageAdvance.current;
    if (!advance || history.isFetching) return;
    pageAdvance.current = null;
    if (advance.scope !== scope) return;
    const { activeElement, body } = advance.trigger.ownerDocument;
    if (activeElement !== advance.trigger && activeElement !== paper.current && activeElement !== body) return;
    const ordered = days.flatMap(({ events }) => events);
    const previousEnd = ordered.findIndex(({ id }) => id === advance.last);
    const olderEvent = !pagingError && previousEnd >= 0 ? ordered[previousEnd + 1] : undefined;
    const heading = olderEvent ? eventHeadings.current.get(olderEvent.id) : undefined;
    (heading ?? moreButton.current ?? closeButton.current)?.focus();
  }, [days, history.isFetching, pagingError, scope]);

  return (
    <HistoryDrawer
      anchor="right"
      open
      onClose={onClose}
      slotProps={{ paper: { ref: paper, role: "dialog", "aria-modal": true, "aria-labelledby": headingId, "aria-describedby": productId } }}
    >
      <HistoryHeader>
        {!editorial && <HistoryEmblem aria-hidden="true"><HistoryOutlined /></HistoryEmblem>}
        <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
          <Typography component="h2" variant="h6" id={headingId} sx={{ fontWeight: 700, lineHeight: 1.3 }}>
            {t("business:product_history.title")}
          </Typography>
          <Typography variant="body2" color="text.secondary" id={productId} sx={{ mt: 0.35 }}>
            {product.name}
          </Typography>
        </Box>
        <IconButton ref={closeButton} autoFocus aria-label={t("core:close")} onClick={onClose} sx={{ width: 44, height: 44, mt: -0.25 }}>
          <CloseOutlined />
        </IconButton>
      </HistoryHeader>
      <Box sx={{ height: 2, flexShrink: 0 }}>
        {history.isFetching && !history.isLoading && <LinearProgress aria-label={t("business:product_history.loading")} sx={{ height: 2 }} />}
      </Box>
      <HistoryBody role="region" aria-label={t("business:product_history.timeline")} aria-busy={history.isFetching} tabIndex={0}>
        <QueryErrorAlert isError={(history.isError && !pagingError) || blocked} isFetching={history.isFetching} onRetry={() => history.refetch()} />
        <Skeleton loading={history.isLoading} fallback={
          <Stack spacing={1.5} aria-hidden="true">
            <Box sx={{ height: 20, width: "55%", borderRadius: 1, bgcolor: "action.hover" }} />
            {[116, 146, 116].map((height, index) => <Box key={index} sx={{ ml: 5, height, borderRadius: 2, bgcolor: "action.hover" }} />)}
          </Stack>
        }>
          {!history.isError && history.data && days.length === 0 && (
            <Stack spacing={0.75} sx={{ alignItems: "center", textAlign: "center", py: 6, px: 2 }}>
              <HistoryEmblem aria-hidden="true"><HistoryOutlined /></HistoryEmblem>
              <Typography component="h3" variant="subtitle1" sx={{ mt: 0.75, fontWeight: 700 }}>
                {t("business:product_history.empty_title")}
              </Typography>
              <Typography variant="body2" color="text.secondary">{t("business:product_history.empty_description")}</Typography>
            </Stack>
          )}
          {days.length > 0 && <Stack spacing={3} sx={{ mt: history.isError && !pagingError ? 2 : 0 }}>
            {days.map(({ key, day, events }) => (
              <Box component="section" key={key} id={editorial ? `${headingId}-${key}` : undefined}>
                <DayHeading>
                  <CalendarTodayOutlined sx={{ fontSize: 16, color: "text.secondary" }} />
                  <time dateTime={key}>{dayFormat.format(new Date(day))}</time>
                </DayHeading>
                <EventList role="list">
                  {events.map((event) => {
                    const Icon = eventIcons[event.kind];
                    return <EventRow key={event.id}>
                      <EventGlyph aria-hidden="true" sx={event.kind === "create" || event.kind === "price_rule" ? { color: "primary.main" } : undefined}>
                        <Icon sx={{ fontSize: 16 }} />
                      </EventGlyph>
                      <EventCard>
                        <Stack direction="row" sx={{ gap: 1, justifyContent: "space-between", alignItems: "baseline" }}>
                          <Typography
                            component="h4" variant="subtitle2" tabIndex={editorial ? -1 : undefined}
                            ref={editorial ? (heading) => {
                              if (heading) eventHeadings.current.set(event.id, heading);
                              else eventHeadings.current.delete(event.id);
                            } : undefined}
                            sx={{ fontWeight: 750, scrollMarginBlock: 8 }}
                          >
                            {t(`business:product_history.events.${event.kind}`)}
                          </Typography>
                          <Typography component="time" dateTime={event.created_at} variant="caption" color="text.secondary" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                            {timeFormat.format(new Date(event.created_at))}
                          </Typography>
                        </Stack>
                        {event.changes.length > 0 ? <ChangeList>
                          {event.changes.map(({ field, before, after }) => <div key={field}>
                            <Typography component="dt" variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                              {t(`business:product_history.fields.${field}`)}
                            </Typography>
                            <Typography component="dd" variant="body2">
                              {before === undefined ? <Box component="span" sx={{ display: "block", mt: 0.25, fontVariantNumeric: "tabular-nums" }}>
                                {valueText(field, after)}
                              </Box> : <ValueComparison>
                                <ValueCell>
                                  <Typography component="span" variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                    {t("business:product_history.before")}
                                  </Typography>
                                  <Box component="span">{valueText(field, before)}</Box>
                                </ValueCell>
                                <ArrowForwardOutlined aria-hidden="true" sx={{ fontSize: 16 }} />
                                <ValueCell>
                                  <Typography component="span" variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                    {t("business:product_history.after")}
                                  </Typography>
                                  <Box component="span" sx={{ fontWeight: 700 }}>{valueText(field, after)}</Box>
                                </ValueCell>
                              </ValueComparison>}
                            </Typography>
                          </div>)}
                        </ChangeList> : (event.kind === "update" || event.kind === "price_rule" || event.kind === "publication" || event.kind === "record") && (
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                            {t("business:product_history.no_detail")}
                          </Typography>
                        )}
                        {event.previousPageNeeded && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                            {t("business:product_history.previous_page")}
                          </Typography>
                        )}
                      </EventCard>
                    </EventRow>;
                  })}
                </EventList>
              </Box>
            ))}
            {!editorial && pagingError && <QueryErrorAlert isError isFetching={history.isFetching} onRetry={loadMore} />}
            {!editorial && history.hasNextPage && !pagingError && (
              <Button variant="outlined" startIcon={<ExpandMoreOutlined />} disabled={history.isFetching}
                onClick={() => { void loadMore(); }} sx={{ minHeight: 44, alignSelf: { xs: "stretch", sm: "center" } }}>
                {t("business:product_history.older")}
              </Button>
            )}
          </Stack>}
        </Skeleton>
      </HistoryBody>
      {editorial && (history.hasNextPage || pagingError) && !denied && (
        <HistoryFooter>
          {pagingError && <Alert severity="error">{t("core:server_error_alert")}</Alert>}
          <Button
            ref={moreButton}
            variant="outlined"
            startIcon={<ExpandMoreOutlined />}
            disabled={history.isFetching}
            onClick={(event) => { void loadMore(event.currentTarget); }}
            sx={{ minHeight: 44 }}
          >
            {pagingError ? t("core:retry") : t("business:product_history.older")}
          </Button>
        </HistoryFooter>
      )}
    </HistoryDrawer>
  );
}
