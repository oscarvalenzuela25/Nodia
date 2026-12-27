import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  LinearProgress,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import ChevronLeft from "@mui/icons-material/ChevronLeft";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { useCalendarController } from "@fullcalendar/react";
import type { DatesSetInfo } from "@fullcalendar/react";
import EventCalendarViews from "@fullcalendar/mui/monarch/EventCalendarViews";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import esLocale from "@fullcalendar/react/locales/es";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/mui/monarch/theme.css";
import type { RentalProperty } from "../../types";
import {
  useRentalCalendar,
  useRentalBusy,
} from "../../infrastructure/useServices";
import {
  addCivilDays,
  todayInZone,
  formatRentalInstant,
} from "../../utils/dates";
import {
  calendarAgenda,
  calendarEvents,
  calendarWeekWindow,
  initialCalendarWindow,
} from "./calendar";
import ReservationPreview from "../ReservationPreview";
import {
  CalendarLayout,
  CalendarPanel,
  Toolbar,
  Wrapper,
  Agenda,
  AgendaCard,
  ContextPanel,
  Legend,
  CalendarViewControls,
  PeriodNavigation,
  CalendarTitle,
  CalendarGrid,
  CalendarLoading,
} from "./styles";

export type RentalCalendarView = {
  date: string;
  mode: "month" | "week" | "agenda";
  agendaPeriod?: "month" | "week";
};

export type RentalCalendarProps = {
  property: RentalProperty;
  onOpenReservation: (id: string) => void;
  onOpenTurnover: (id: string) => void;
  onManageBlocks: (trigger?: HTMLElement) => void;
  blocksExpanded?: boolean;
  blocksRegionId?: string;
  onCreateReservation?: (stay: {
    check_in_on: string;
    check_out_on: string;
  }) => void;
  onQuickPayment?: (id: string) => void;
  selectedReservationId?: string;
  onSelectReservation?: (id: string | undefined) => void;
  initialCalendarView?: RentalCalendarView;
  onCalendarViewChange?: (view: RentalCalendarView) => void;
};
const plugins = [dayGridPlugin, interactionPlugin];
const locales = [esLocale];

function calendarPeriod({ mode, agendaPeriod }: RentalCalendarView) {
  return mode === "agenda" ? agendaPeriod ?? "week" : mode;
}

function calendarWindow(view: RentalCalendarView) {
  return calendarPeriod(view) === "month"
    ? initialCalendarWindow(view.date)
    : calendarWeekWindow(view.date);
}

export default function RentalCalendar({
  property,
  onOpenReservation,
  onOpenTurnover,
  onManageBlocks,
  blocksExpanded,
  blocksRegionId,
  onCreateReservation,
  onQuickPayment,
  selectedReservationId,
  onSelectReservation,
  initialCalendarView,
  onCalendarViewChange,
}: RentalCalendarProps) {
  const { t, i18n } = useTranslation();
  const agendaId = useId();
  const periodId = useId();
  const wrapperRef = useRef<HTMLElement>(null);
  const periodHeading = useRef<HTMLHeadingElement>(null);
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const today = todayInZone(property.timezone);
  const [view, setView] = useState<RentalCalendarView>(
    () => initialCalendarView ?? { date: today, mode: "month" },
  );
  const { date, mode } = view;
  const monthly = calendarPeriod(view) === "month";
  const updateView = (next: RentalCalendarView) => {
    setView(next);
    onCalendarViewChange?.(next);
  };
  const [range, commitRange] = useState(() => calendarWindow(view));
  const rangeRef = useRef(range);
  const setRange = useCallback((next: typeof range) => {
    if (rangeRef.current.from === next.from && rangeRef.current.to === next.to)
      return;
    rangeRef.current = next;
    commitRange(next);
  }, []);
  const [internalSelection, setInternalSelection] = useState<string>();
  const selected = onSelectReservation
    ? selectedReservationId
    : internalSelection;
  const setSelected = onSelectReservation ?? setInternalSelection;
  const selectionOrigin = useRef<HTMLElement>(null);
  const selectionToRestore = useRef<string | undefined>(undefined);
  const selectReservation = (id: string, trigger: HTMLElement) => {
    selectionOrigin.current = trigger;
    setSelected(id);
  };
  const closePreview = () => {
    selectionToRestore.current = selected;
    setSelected(undefined);
  };
  const [nonOccupying, setNonOccupying] = useState(false);
  const controller = useCalendarController();
  const datesSet = useCallback(
    (info: DatesSetInfo) => {
      const from = info.startStr.slice(0, 10),
        to = info.endStr.slice(0, 10);
      setRange({ from, to });
    },
    [setRange],
  );
  const query = useRentalCalendar(property.id, {
    from_on: range.from,
    to_on: range.to,
    include_non_occupying: nonOccupying,
  });
  const busy = useRentalBusy(property.id) || query.isFetching;
  const data = query.data;
  const list = mode === "agenda" || mobile;
  const loadingHeight = list ? 160 : monthly ? 500 : 170;
  const canCreate = Boolean(onCreateReservation && !busy && !query.isError && property.is_active);
  const createOn = (checkIn: string, checkOut = addCivilDays(checkIn, 1)) => {
    if (canCreate) onCreateReservation?.({ check_in_on: checkIn, check_out_on: checkOut });
  };
  useEffect(() => {
    const id = selectionToRestore.current;
    if (selected || !id || busy) return;
    selectionToRestore.current = undefined;
    const origin = selectionOrigin.current;
    selectionOrigin.current = null;
    const doc = wrapperRef.current?.ownerDocument;
    if (doc?.activeElement && doc.activeElement !== doc.body) return;
    const equivalent = Array.from(
      wrapperRef.current?.querySelectorAll<HTMLElement>("[data-rental-preview-trigger]") ?? [],
    ).find((element) => element.dataset.rentalPreviewTrigger === id);
    const trigger = origin?.isConnected && origin.dataset.rentalPreviewTrigger === id
      ? origin
      : equivalent;
    (trigger ?? periodHeading.current)?.focus();
  }, [selected, busy]);
  const navigate = (offset: number) => {
    if (list) {
      const [year, month] = date.split("-").map(Number);
      const next =
        monthly
          ? new Date(Date.UTC(year, month - 1 + offset, 1))
              .toISOString()
              .slice(0, 10)
          : addCivilDays(range.from, offset * 7);
      const nextView = { ...view, date: next };
      updateView(nextView);
      setRange(calendarWindow(nextView));
    } else {
      if (offset < 0) controller.prev();
      else controller.next();
      const next = controller.getDate();
      if (next) updateView({ date: next.toISOString().slice(0, 10), mode });
    }
  };
  const changeMode = (next: typeof mode) => {
    if (next === mode) return;
    const nextView: RentalCalendarView = next === "agenda"
      ? { date, mode: next, agendaPeriod: calendarPeriod(view) }
      : { date, mode: next };
    updateView(nextView);
    setRange(calendarWindow(nextView));
  };
  const monthTitle = new Intl.DateTimeFormat(i18n.language, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const visibleDates = dateFormatter.formatRange(
    new Date(range.from + "T12:00:00Z"),
    new Date(addCivilDays(range.to, -1) + "T12:00:00Z"),
  );
  const displayDate = (day: string) =>
    dateFormatter.format(new Date(day + "T12:00:00Z"));
  const events = useMemo(
    () => data && !list
      ? calendarEvents(data, property.timezone, t, theme.palette, selected)
      : [],
    [data, list, property.timezone, selected, t, theme.palette],
  );
  const agenda = useMemo(
    () => (data && list ? calendarAgenda(data, property.timezone) : []),
    [data, list, property.timezone],
  );
  return (
    <Wrapper ref={wrapperRef}>
      <CalendarLayout>
        {(!mobile || !selected) && (
          <CalendarPanel aria-busy={query.isFetching || undefined}>
            <Toolbar>
              <PeriodNavigation>
                <IconButton
                  sx={{ minWidth: 44, minHeight: 44 }}
                  aria-label={t("rental:previous_window")}
                  disabled={busy}
                  onClick={() => navigate(-1)}
                >
                  <ChevronLeft />
                </IconButton>
                <CalendarTitle id={periodId} ref={periodHeading} tabIndex={-1} aria-live="polite">
                  {mode === "month" ? monthTitle : visibleDates}
                </CalendarTitle>
                <IconButton
                  sx={{ minWidth: 44, minHeight: 44 }}
                  aria-label={t("rental:next_window")}
                  disabled={busy}
                  onClick={() => navigate(1)}
                >
                  <ChevronRight />
                </IconButton>
              </PeriodNavigation>
              <CalendarViewControls>
                <Button
                  variant="outlined"
                  disabled={busy}
                  onClick={() => {
                    const todayView = { ...view, date: today };
                    updateView(todayView);
                    if (list) setRange(calendarWindow(todayView));
                    else controller.gotoDate(today);
                  }}
                >
                  {t("rental:calendar_today")}
                </Button>
                <ToggleButtonGroup
                  exclusive
                  value={mode}
                  size="small"
                  aria-label={t("rental:calendar_view")}
                  onChange={(_, next: typeof mode | null) => {
                    if (next) changeMode(next);
                  }}
                >
                  <ToggleButton value="month" disabled={busy}>
                    {t("rental:calendar_month")}
                  </ToggleButton>
                  <ToggleButton value="week" disabled={busy}>
                    {t("rental:calendar_week")}
                  </ToggleButton>
                  <ToggleButton value="agenda" disabled={busy}>
                    {t("rental:show_agenda")}
                  </ToggleButton>
                </ToggleButtonGroup>
              </CalendarViewControls>
            </Toolbar>
            {mode === "month" && (
              <Typography variant="body2" color="text.secondary">
                {visibleDates}
              </Typography>
            )}
            <Toolbar>
              <FormControlLabel
                label={t("rental:include_non_occupying")}
                control={
                  <Checkbox
                    disabled={busy}
                    checked={nonOccupying}
                    onChange={(_, checked) => setNonOccupying(checked)}
                  />
                }
              />
              <Button
                variant="outlined"
                disabled={busy}
                aria-expanded={blocksExpanded}
                aria-controls={blocksExpanded ? blocksRegionId : undefined}
                onClick={(event) => onManageBlocks(event.currentTarget)}
              >
                {t("rental:manage_blocks")}
              </Button>
            </Toolbar>
            {query.isFetching && !query.isLoading && (
              <LinearProgress
                aria-label={t("rental:calendar_refreshing")}
                sx={{ height: 2 }}
              />
            )}
            {query.isError && (
              <Alert
                severity="error"
                action={
                  <Button
                    disabled={query.isFetching}
                    onClick={() => query.refetch()}
                  >
                    {t("rental:retry")}
                  </Button>
                }
              >
                {t(monthly ? "rental:calendar_window_error" : "rental:load_error")}
                {monthly && (
                  <Button
                    disabled={query.isFetching}
                    onClick={() => changeMode("week")}
                  >
                    {t("rental:reduce_window")}
                  </Button>
                )}
              </Alert>
            )}
            <Skeleton
              loading={query.isLoading}
              fallback={<CalendarLoading aria-hidden="true" data-grid-layout={!list || undefined} sx={{ minHeight: loadingHeight }} />}
            >
              <Box sx={{ minWidth: 0 }}>
                {data && !query.isError &&
                  (list ? agenda.length === 0 : events.length === 0) && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                      {t("rental:empty_calendar")}
                    </Alert>
                  )}
                {!list && (
                  <CalendarGrid role="region" aria-labelledby={periodId} tabIndex={0}>
                    <EventCalendarViews
                      key={mode}
                      controller={controller}
                      plugins={plugins}
                      initialDate={date}
                      initialView={
                        mode === "week" ? "dayGridWeek" : "dayGridMonth"
                      }
                      timeZone="UTC"
                      now={today + "T12:00:00Z"}
                      firstDay={1}
                      locales={locales}
                      locale={i18n.language.startsWith("es") ? "es" : "en"}
                      eventDidMount={(info) => {
                        info.el.title = [
                          info.event.title,
                          info.event.extendedProps.description,
                        ]
                          .filter(Boolean)
                          .join(" · ");
                        if (info.event.id.startsWith("reservation:"))
                          info.el.dataset.rentalPreviewTrigger = info.event.id.slice("reservation:".length);
                      }}
                      height="auto"
                      fixedWeekCount={false}
                      dayMaxEvents={4}
                      events={events}
                      editable={false}
                      eventInteractive={!busy}
                      selectable={canCreate}
                      navLinks={canCreate}
                      navLinkHint={t("rental:calendar_create_on", { date: "$0" })}
                      navLinkDayClick={(day) => createOn(day.toISOString().slice(0, 10))}
                      datesSet={datesSet}
                      dateClick={(info) => createOn(info.dateStr)}
                      select={(info) => createOn(info.startStr, info.endStr)}
                      eventClick={(info) => {
                        if (busy) return;
                        const [kind, id] = info.event.id.split(":");
                        if (kind === "reservation") selectReservation(id, info.el);
                        else if (kind === "turnover") onOpenTurnover(id);
                        else onManageBlocks(info.el);
                      }}
                    />
                  </CalendarGrid>
                )}
                {list && agenda.length > 0 && (
                  <Agenda>
                    {agenda.map((entry) => {
                      if (entry.kind === "reservation") {
                        const row = entry.row;
                        const datesId = `${agendaId}-${row.id}`;
                        return (
                          <li key={row.id}>
                            <AgendaCard
                              disabled={busy}
                              data-rental-preview-trigger={row.id}
                              onClick={(event) => selectReservation(row.id, event.currentTarget)}
                              aria-pressed={selected === row.id}
                              aria-describedby={datesId}
                              aria-label={
                                row.guest_name +
                                " · " +
                                t("rental:status_" + row.status)
                              }
                            >
                              <Box component="span">
                                <Typography
                                  component="span"
                                  variant="subtitle1"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {row.guest_name}
                                </Typography>
                                <Typography
                                  id={datesId}
                                  component="span"
                                  variant="body2"
                                  sx={{ display: "block", color: "text.secondary" }}
                                >
                                  <Box
                                    component="time"
                                    dateTime={`${row.check_in_on}T${row.check_in_time}`}
                                    sx={{ display: "inline-block" }}
                                  >
                                    {displayDate(row.check_in_on)} {row.check_in_time}
                                  </Box>
                                  {" – "}
                                  <Box
                                    component="time"
                                    dateTime={`${row.check_out_on}T${row.check_out_time}`}
                                    sx={{ display: "inline-block" }}
                                  >
                                    {displayDate(row.check_out_on)} {row.check_out_time}
                                  </Box>
                                </Typography>
                              </Box>
                              <Typography
                                component="span"
                                variant="body2"
                                color="text.secondary"
                              >
                                {t("rental:status_" + row.status)}
                                {!row.is_active && ` · ${t("rental:inactive")}`}
                              </Typography>
                            </AgendaCard>
                          </li>
                        );
                      }
                      if (entry.kind === "block") {
                        const block = entry.row;
                        return (
                          <li key={`block:${block.id}`}>
                            <AgendaCard
                              disabled={busy}
                              onClick={(event) => onManageBlocks(event.currentTarget)}
                            >
                              <Box component="span">
                                <Typography component="span" sx={{ display: "block", fontWeight: 700 }}>
                                  {t("rental:block")}: {block.reason}
                                </Typography>
                                <Typography component="span" variant="body2" color="text.secondary">
                                  {formatRentalInstant(
                                    block.starts_at,
                                    property.timezone,
                                    i18n.language,
                                  )}{" "}
                                  –{" "}
                                  {formatRentalInstant(
                                    block.ends_at,
                                    property.timezone,
                                    i18n.language,
                                  )}
                                </Typography>
                              </Box>
                            </AgendaCard>
                          </li>
                        );
                      }
                      const row = entry.row;
                      return (
                        <li key={`turnover:${row.id}`}>
                          <AgendaCard
                            disabled={busy}
                            onClick={() => onOpenTurnover(row.id)}
                          >
                            <Typography component="span" sx={{ fontWeight: 700 }}>
                              {t("rental:preparation")} · {entry.guestName ?? `#${row.id}`}
                            </Typography>
                            <Typography component="span" variant="body2" color="text.secondary">
                              {t("rental:cleaning_" + row.cleaning_status)}
                            </Typography>
                          </AgendaCard>
                        </li>
                      );
                    })}
                  </Agenda>
                )}
              </Box>
            </Skeleton>
            <Legend>
              {["confirmed", "in_progress", "draft", "cancelled"].map(
                (status) => (
                  <Typography
                    component="li"
                    key={status}
                    variant="body2"
                    data-status={status}
                  >
                    {t("rental:status_" + status)}
                  </Typography>
                ),
              )}
              <Typography component="li" variant="body2" data-status="block">
                {t("rental:block")}
              </Typography>
              <Typography component="li" variant="body2" data-status="preparation">
                {t("rental:preparation")}
              </Typography>
            </Legend>
            <Typography variant="caption" color="text.secondary">
              {t("rental:calendar_legend")}
            </Typography>
          </CalendarPanel>
        )}
        <ContextPanel>
          {selected ? (
            <ReservationPreview
              key={selected}
              property={property}
              id={selected}
              onClose={closePreview}
              onOpen={onOpenReservation}
              onPayment={onQuickPayment}
              onTurnover={onOpenTurnover}
            />
          ) : (
            <>
              <Typography variant="overline" color="text.secondary">
                {t("rental:calendar_context")}
              </Typography>
              <CalendarTitle as="h3">
                {new Intl.DateTimeFormat(i18n.language, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                }).format(new Date(today + "T12:00:00Z"))}
              </CalendarTitle>
              <Typography color="text.secondary">
                {t("rental:calendar_select_hint")}
              </Typography>
              {data &&
                range.from <= today &&
                today < range.to &&
                data.reservations
                  .filter(
                    (row) =>
                      row.check_in_on === today || row.check_out_on === today,
                  )
                  .map((row) => (
                    <Button
                      key={row.id}
                      disabled={busy}
                      data-rental-preview-trigger={row.id}
                      onClick={(event) => selectReservation(row.id, event.currentTarget)}
                    >
                      {t(
                        row.check_in_on === today
                          ? "rental:check_in_on"
                          : "rental:check_out_on",
                      )}{" "}
                      · {row.guest_name}
                    </Button>
                  ))}
              {onCreateReservation && (
                <Button
                  fullWidth
                  variant="contained"
                  disabled={!canCreate}
                  onClick={() => createOn(today)}
                >
                  {t("rental:new_reservation_today")}
                </Button>
              )}
            </>
          )}
        </ContextPanel>
      </CalendarLayout>
    </Wrapper>
  );
}
