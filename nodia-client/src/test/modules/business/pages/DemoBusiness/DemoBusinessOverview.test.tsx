import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { DemoStorageError } from "../../../../../demo/demoStorage";
import { readDemoBusinessOverview } from "../../../../../modules/business/infrastructure/demoBusinessOverview";
import DemoBusinessOverview from "../../../../../modules/business/pages/DemoBusiness/DemoBusinessOverview";

vi.mock("../../../../../modules/business/infrastructure/demoBusinessOverview", () => ({
  readDemoBusinessOverview: vi.fn(),
}));

const read = vi.mocked(readDemoBusinessOverview);
const summary = {
  productsCount: 3, providersCount: 1, listsCount: 0, monthlyBilled: "2000", monthlyIncome: "0", monthlyExpense: "490",
  month: "2026-12", recentInvoices: [],
  activeProviders: [{ id: "provider-1", name: "proveedor propio" }],
  billedByMonth: [{ period: "2026-12", amount: "2000" }, { period: "2026-11", amount: "7620" }],
};
let client: QueryClient;

function openOverview(editorial = false) {
  client = new QueryClient();
  return render(<QueryClientProvider client={client}>
    <DemoBusinessOverview businessId="demo-business" onOpenInvoices={vi.fn()} editorial={editorial} />
  </QueryClientProvider>);
}

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
  read.mockReset();
});

it("keeps a successful summary clear and offers a retry only after a real read error", async () => {
  read.mockResolvedValueOnce(summary).mockRejectedValueOnce(new DemoStorageError("failed")).mockResolvedValue(summary);
  const user = userEvent.setup();
  openOverview();

  expect(await screen.findByText("3")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
  await act(async () => { await client.invalidateQueries({ queryKey: ["demo", "business", "overview"] }); });
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.getByText("3")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(read).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("changes only the billed month and keeps cash and providers tied to the local business", async () => {
  read.mockResolvedValue(summary);
  const user = userEvent.setup();
  openOverview(true);

  const cash = await screen.findByRole("region", { name: "Caja" });
  const billing = screen.getByRole("region", { name: "Facturación & Finanzas" });
  for (const label of ["Catálogo de Productos", "Proveedores Registrados", "Listas"]) {
    const panel = screen.getByText(label).parentElement!;
    expect(getComputedStyle(panel).borderLeftWidth).toBe("1px");
    expect(getComputedStyle(panel).borderRadius).toBe("0px");
  }
  await user.click(within(billing).getByRole("button", { name: "Mes a consultar" }));
  await user.click(await screen.findByRole("option", { name: /noviembre de 2026/i }));

  expect(within(billing).getByText(/Facturas correspondientes a noviembre de 2026/i)).toBeVisible();
  expect(within(billing).getByText(/7.620/)).toBeVisible();
  expect(within(cash).getByText(/diciembre de 2026/i)).toBeVisible();
  expect(within(cash).getByText(/490/)).toBeVisible();
  expect(screen.getByText("proveedor propio")).toBeVisible();
  expect(read).toHaveBeenCalledOnce();
});

it("returns keyboard focus to the recovered editorial summary after an initial read fails", async () => {
  read.mockRejectedValueOnce(new DemoStorageError("failed")).mockResolvedValue(summary);
  const user = userEvent.setup();
  openOverview(true);
  const retry = within(await screen.findByRole("alert")).getByRole("button", { name: "Reintentar" });

  retry.focus();
  await user.keyboard("{Enter}");

  const invoices = await screen.findByRole("heading", { name: "Últimas Facturas Emitidas / Recibidas" });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(invoices).toHaveFocus();
});
