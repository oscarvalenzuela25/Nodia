import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PersonalFinance from "../../../../../modules/finances/pages/PersonalFinance";
import type { FinanceQuery } from "../../../../../modules/finances/types";
import i18n from "../../../../../translate";

const mocks = vi.hoisted(() => ({ busy: vi.fn(), mobile: false }));
vi.mock("@mui/material", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mui/material")>()),
  useMediaQuery: () => mocks.mobile,
}));
vi.mock("../../../../../modules/finances/infrastructure/useServices", () => ({
  useFinanceBusy: mocks.busy,
}));
vi.mock("../../../../../modules/finances/components/FinanceOverview", () => ({
  default: ({
    query,
    onViewMovements,
  }: {
    query: FinanceQuery;
    onViewMovements: (query: FinanceQuery) => void;
  }) => (
    <div data-testid="general-panel">
      {query.active}
      <button onClick={() => onViewMovements({ active: "inactive" })}>
        Open filtered movements
      </button>
    </div>
  ),
}));
vi.mock(
  "../../../../../modules/finances/components/FinanceResourceTab",
  () => ({
    default: ({
      resource,
      query,
      onQueryChange,
      onViewMovements,
    }: {
      resource: string;
      query: FinanceQuery;
      onQueryChange: (query: FinanceQuery) => void;
      onViewMovements: (query: FinanceQuery) => void;
    }) => (
      <div data-testid="resource-panel">
        {resource}:{query.active}
        {query.obligation_id && <output>{query.obligation_id}</output>}
        <button onClick={() => onQueryChange({ ...query, active: "inactive" })}>
          Change section filter
        </button>
        {resource === "obligations" && (
          <button onClick={() => onViewMovements({ active: "all", obligation_id: "42" })}>
            Open obligation history
          </button>
        )}
      </div>
    ),
  }),
);

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

const renderPage = (path = "/finances-personal") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <PersonalFinance />
      <Location />
    </MemoryRouter>,
  );
beforeEach(() => {
  mocks.busy.mockReturnValue(false);
  mocks.mobile = false;
});

describe("PersonalFinance", () => {
  it("starts on General with active records and mounts only the selected panel", () => {
    renderPage();
    expect(screen.getByTestId("general-panel")).toHaveTextContent("active");
    expect(screen.queryByTestId("resource-panel")).not.toBeInTheDocument();
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
  });

  it("supports direct links and safely falls back on an invalid tab", () => {
    const view = renderPage("/finances-personal?tab=movements");
    expect(screen.getByTestId("resource-panel")).toHaveTextContent(
      "movements:active",
    );
    expect(screen.queryByTestId("general-panel")).not.toBeInTheDocument();
    view.unmount();
    renderPage("/finances-personal?tab=unknown");
    expect(screen.getByTestId("general-panel")).toBeInTheDocument();
  });

  it("preserves filters separately while unmounting hidden data consumers", async () => {
    renderPage("/finances-personal?tab=movements&other=keep");
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Change section filter" }),
    );
    expect(screen.getByTestId("resource-panel")).toHaveTextContent(
      "movements:inactive",
    );
    await user.click(
      screen.getByRole("tab", { name: i18n.t("finance:tabs.categories") }),
    );
    expect(screen.getByTestId("resource-panel")).toHaveTextContent(
      "categories:active",
    );
    await user.click(
      screen.getByRole("tab", { name: i18n.t("finance:tabs.movements") }),
    );
    expect(screen.getByTestId("resource-panel")).toHaveTextContent(
      "movements:inactive",
    );
    await user.click(
      screen.getByRole("tab", { name: i18n.t("finance:tabs.general") }),
    );
    expect(screen.queryByTestId("resource-panel")).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("other=keep");
    expect(screen.getByTestId("location")).not.toHaveTextContent("tab=");
  });

  it("disables navigation during finance requests", () => {
    mocks.busy.mockReturnValue(true);
    renderPage();
    screen.getAllByRole("tab").forEach((tab) => expect(tab).toBeDisabled());
  });

  it("moves keyboard focus into the full list and carries the applied scope", async () => {
    renderPage("/finances-personal?other=keep");
    const user = userEvent.setup();
    screen.getByRole("button", { name: "Open filtered movements" }).focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("tabpanel", { name: "Movimientos" })).toHaveFocus();
    expect(screen.getByTestId("resource-panel")).toHaveTextContent(
      "movements:inactive",
    );
    expect(screen.getByTestId("location")).toHaveTextContent(
      "other=keep&tab=movements",
    );
  });

  it("opens the movement list for the chosen obligation and focuses its results", async () => {
    renderPage("/finances-personal?tab=obligations&other=keep");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Open obligation history" }));

    expect(screen.getByRole("tabpanel", { name: "Movimientos" })).toHaveFocus();
    expect(screen.getByTestId("resource-panel")).toHaveTextContent("movements:all");
    expect(screen.getByTestId("resource-panel")).toHaveTextContent("42");
    expect(screen.getByTestId("location")).toHaveTextContent("tab=movements&other=keep");
  });
});

it("uses one mobile section selector and preserves route/filter while resizing to tabs", async () => {
  mocks.mobile = true;
  const user = userEvent.setup();
  const view = renderPage("/finances-personal?tab=movements&other=keep");
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: "Change section filter" }),
  );
  await user.click(screen.getByRole("button", { name: "Sección" }));
  await user.click(screen.getByRole("option", { name: "Categorías" }));
  expect(screen.getByTestId("resource-panel")).toHaveTextContent(
    "categories:active",
  );
  await user.click(await screen.findByRole("button", { name: "Sección" }));
  await user.click(screen.getByRole("option", { name: "Movimientos" }));
  expect(screen.getByTestId("resource-panel")).toHaveTextContent(
    "movements:inactive",
  );
  mocks.mobile = false;
  view.rerender(
    <MemoryRouter>
      <PersonalFinance />
      <Location />
    </MemoryRouter>,
  );
  expect(screen.getByRole("tab", { name: "Movimientos" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByTestId("resource-panel")).toHaveTextContent(
    "movements:inactive",
  );
  expect(screen.getByTestId("location")).toHaveTextContent("other=keep");
});
