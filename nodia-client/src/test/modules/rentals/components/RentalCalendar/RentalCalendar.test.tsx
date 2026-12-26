import { property, resetUI, calendar } from "../fixtures";
import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RentalCalendar from "../../../../../modules/rentals/components/RentalCalendar";
import type { RentalCalendarView } from "../../../../../modules/rentals/components/RentalCalendar";
import i18n from "../../../../../translate";
beforeEach(resetUI);
it("can show a newly created draft outside the occupying calendar and clears controlled selection", async () => {
  const select = vi.fn();
  render(<RentalCalendar property={property} selectedReservationId="1" onSelectReservation={select} onOpenReservation={vi.fn()} onOpenTurnover={vi.fn()} onManageBlocks={vi.fn()} />);
  expect(screen.getByRole("button", { name: i18n.t("rental:calendar_full_detail") })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: i18n.t("rental:close") }));
  expect(select).toHaveBeenCalledWith(undefined);
});

it("retains the month window on Agenda and carries it into another house", async () => {
  const user = userEvent.setup();
  const viewChange = vi.fn();
  const props = {
    onOpenReservation: vi.fn(),
    onOpenTurnover: vi.fn(),
    onManageBlocks: vi.fn(),
    onCalendarViewChange: viewChange,
  };
  const initialCalendarView: RentalCalendarView = { date: "2026-11-08", mode: "month" };
  const { rerender } = render(
    <RentalCalendar key={property.id} property={property} initialCalendarView={initialCalendarView} {...props} />,
  );
  await user.click(screen.getByRole("button", { name: i18n.t("rental:show_agenda") }));
  expect(viewChange).toHaveBeenLastCalledWith({ ...initialCalendarView, mode: "agenda", agendaPeriod: "month" });
  await user.click(screen.getByRole("button", { name: i18n.t("rental:next_window") }));
  const nextView: RentalCalendarView = { date: "2026-12-01", mode: "agenda", agendaPeriod: "month" };
  expect(viewChange).toHaveBeenLastCalledWith(nextView);
  const period = screen.getByRole("heading", { level: 2 }).textContent;
  const another = { ...property, id: "421", timezone: "America/Lima" };
  rerender(<RentalCalendar key={another.id} property={another} initialCalendarView={nextView} {...props} />);
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(period);
  expect(screen.getByRole("button", { name: i18n.t("rental:show_agenda") })).toHaveAttribute("aria-pressed", "true");
});
it("provides the agenda as a keyboard-accessible alternative with stable reservation links", async () => {
  const open = vi.fn();
  render(
    <RentalCalendar
      property={property}
      onOpenReservation={open}
      onOpenTurnover={vi.fn()}
      onManageBlocks={vi.fn()}
    />,
  );
  await userEvent.click(
    screen.getByRole("button", { name: i18n.t("rental:show_agenda") }),
  );
  if (calendar.reservations.length) {
    await userEvent.click(
      screen.getAllByRole("button", {
        name: new RegExp(calendar.reservations[0].guest_name),
      })[0],
    );
    expect(open).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: i18n.t("rental:calendar_full_detail") }));
    expect(open).toHaveBeenCalledWith(calendar.reservations[0].id);
  } else
    expect(
      screen.getByText(i18n.t("rental:empty_calendar")),
    ).toBeInTheDocument();
});

it("lets mobile users switch back to the month after opening the seven-day view", async () => {
  const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation((media) => ({
    matches: media.includes("max-width"),
    media,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  try {
    const user = userEvent.setup();
    render(
      <RentalCalendar
        property={property}
        onOpenReservation={vi.fn()}
        onOpenTurnover={vi.fn()}
        onManageBlocks={vi.fn()}
      />,
    );
    const month = screen.getByRole("button", { name: i18n.t("rental:calendar_month") });
    const week = screen.getByRole("button", { name: i18n.t("rental:calendar_week") });
    expect(month).toHaveAttribute("aria-pressed", "true");
    await user.click(week);
    expect(week).toHaveAttribute("aria-pressed", "true");
    await user.click(month);
    expect(month).toHaveAttribute("aria-pressed", "true");
  } finally {
    matchMedia.mockRestore();
  }
});
