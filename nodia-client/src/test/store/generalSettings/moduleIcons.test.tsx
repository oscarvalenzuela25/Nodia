import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getModuleIcon } from "../../../store/generalSettings/moduleIcons";

describe("module navigation icons", () => {
  it.each([
    ["nodia_teacher", "SchoolOutlinedIcon"],
    ["rental_reservations", "CalendarMonthOutlinedIcon"],
    ["personal_finance", "AccountBalanceWalletOutlinedIcon"],
    ["nodia_cv", "DescriptionOutlinedIcon"],
    ["nodia_ai", "SmartToyOutlinedIcon"],
    ["notifications", "NotificationsOutlinedIcon"],
    ["ecommerce_settings", "SettingsOutlinedIcon"],
  ])("renders the shared demo and authenticated default for %s", (key, icon) => {
    render(getModuleIcon(key));
    expect(screen.getByTestId(icon)).toBeInTheDocument();
  });

  it("honors a stored reservation icon and falls back if its key is unavailable", () => {
    const { rerender } = render(getModuleIcon("rental_reservations", "HolidayVillageOutlined"));
    expect(screen.getByTestId("HolidayVillageOutlinedIcon")).toBeInTheDocument();

    rerender(getModuleIcon("rental_reservations", "HistoricalIcon"));
    expect(screen.getByTestId("CalendarMonthOutlinedIcon")).toBeInTheDocument();
  });
});
