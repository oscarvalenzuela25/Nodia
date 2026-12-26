import { createTheme, ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import CashTab from "../../../../../../../modules/business/pages/BusinessDetail/components/CashTab";
import { getCashMovements, sendCashMutation } from "../../../../../../../modules/business/infrastructure/cashServices";
import type { CashMovement } from "../../../../../../../modules/business/infrastructure/cashTypes";
import useAuthStore from "../../../../../../../store/authStore";
import i18n from "../../../../../../../translate";

vi.mock("../../../../../../../modules/business/infrastructure/cashServices", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../../../../modules/business/infrastructure/cashServices")>()),
  getCashMovements: vi.fn(),
  sendCashMutation: vi.fn(),
}));

const movement: CashMovement = {
  id: "ab000000-0000-4000-8000-000000000001",
  business_id: "ab000000-0000-4000-8000-000000000002",
  source: "manual",
  invoice: null,
  description: "Abono prueba",
  type: "income",
  category_id: "31",
  category: { id: "31", name: "Reparaciones", is_active: true },
  occurred_on: "2026-12-25",
  amount: "10000",
  version: 5,
  is_active: true,
};

const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
const previousAuth = useAuthStore.getState();

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  useAuthStore.setState(previousAuth, true);
});

it("returns focus on Escape and focuses Movimientos when the confirmed change removes the row", async () => {
  await i18n.changeLanguage("es");
  useAuthStore.setState({
    token: "cash-synthetic-session",
    user: { id: "1", name: "Cuenta QA" },
    expiresAt: Date.now() + 60_000,
    sessionStatus: "authenticated",
    sessionVersion: 1,
  });
  let active = true;
  vi.mocked(getCashMovements).mockImplementation(async (_id, { page, limit }) => ({
    data: active ? [movement] : [],
    meta: { page, limit, total_items: Number(active), total_pages: Number(active) },
    summary: {
      currency: "CLP",
      income: { total_amount: active ? movement.amount : "0", count: Number(active) },
      expense: { total_amount: "0", count: 0 },
    },
  }));
  vi.mocked(sendCashMutation).mockImplementation(async (_businessId, requestKey) => {
    active = false;
    return {
      status: "committed",
      operation: "movement_update",
      request_key: requestKey,
      result: { movement: { ...movement, version: 6, is_active: false } },
    };
  });
  render(
    <QueryClientProvider client={client}>
      <ThemeProvider theme={{ ...createTheme(), editorial: true }}>
        <section aria-label="Caja">
          <CashTab businessId={movement.business_id} onEditInvoice={vi.fn()} />
        </section>
      </ThemeProvider>
    </QueryClientProvider>,
  );

  const user = userEvent.setup();
  const menu = await screen.findByRole("button", { name: "Acciones de Abono prueba" });
  expect(screen.getAllByRole("region", { name: "Caja" })).toHaveLength(1);
  const openConfirmation = async () => {
    menu.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "Desactivar" }));
    expect(screen.getByRole("dialog", { name: "Desactivar movimiento" })).toBeInTheDocument();
  };

  await openConfirmation();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(menu).toHaveFocus());
  expect(sendCashMutation).not.toHaveBeenCalled();

  await openConfirmation();
  await user.click(screen.getByRole("button", { name: "Desactivar" }));
  await waitFor(() => expect(screen.getByRole("heading", { name: "Movimientos" })).toHaveFocus());
  expect(sendCashMutation).toHaveBeenCalledTimes(1);
  expect(screen.getByText("No hay movimientos con estos filtros.")).toBeVisible();
});
