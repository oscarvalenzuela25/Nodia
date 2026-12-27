import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import DemoRoutePreview from "../../../components/DemoRoutePreview";

vi.mock("../../../modules/teacher/components/StudyCalendar", () => ({
  default: ({ demo, active }: { demo?: boolean; active: boolean }) => <button>{demo && active ? "Calendario local" : "Calendario inactivo"}</button>,
}));
vi.mock("../../../modules/teacher/components/Flashcards", () => ({
  default: ({ demo, active }: { demo?: boolean; active: boolean }) => <button>{demo && active ? "Tarjetas locales" : "Tarjetas inactivas"}</button>,
}));

it("opens Teacher's local panels by keyboard while the generator remains locked", async () => {
  const user = userEvent.setup();
  const path = "/nodia-teacher";
  render(
    <MemoryRouter>
      <DemoRoutePreview
        destination={{ path, key: "nodia_teacher", labelKey: "modules:routes.nodia_teacher", group: "products", preview: "teacher" }}
        loginState={{ demoReturnPath: path }}
      />
    </MemoryRouter>,
  );

  const plans = screen.getByRole("tab", { name: /^Mis planes/ });
  const calendar = screen.getByRole("tab", { name: /^Calendario/ });
  const flashcards = screen.getByRole("tab", { name: /^Tarjetas/ });
  for (const tab of [plans, calendar, flashcards]) {
    const target = tab.getAttribute("aria-controls");
    expect(target).toBeTruthy();
    expect(document.getElementById(target ?? "")).toHaveAttribute("aria-labelledby", tab.id);
  }
  const locked = /Esta función solo está disponible/;
  const plansPanel = screen.getByRole("tabpanel", { name: /^Mis planes/ });
  expect(within(plansPanel).getByRole("heading", { name: locked })).toBeVisible();
  const backdrop = plansPanel.querySelector<HTMLElement>("[inert]");
  expect(backdrop).toHaveAttribute("aria-hidden", "true");
  const preview = within(plansPanel).getByText("Mis planes de estudio").parentElement;
  for (const surface of [backdrop, preview, preview?.lastElementChild]) {
    expect(surface && Number.parseFloat(getComputedStyle(surface).borderRadius)).toBe(0);
  }
  expect(screen.queryByRole("button", {name: "Calendario local"})).not.toBeInTheDocument();
  await user.tab();
  expect(plans).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(calendar).toHaveFocus();
  expect(calendar).toHaveAttribute("aria-selected", "true");
  expect(await within(screen.getByRole("tabpanel", { name: /^Calendario/ })).findByRole("button", { name: "Calendario local" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: locked })).not.toBeInTheDocument();
  await user.keyboard("{ArrowRight}");
  expect(flashcards).toHaveFocus();
  expect(await within(screen.getByRole("tabpanel", { name: /^Tarjetas/ })).findByRole("button", { name: "Tarjetas locales" })).toBeVisible();
  await user.tab();
  expect(screen.getByRole("button", { name: "Tarjetas locales" })).toHaveFocus();
  await user.click(plans);
  await user.tab();
  expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveFocus();
});
