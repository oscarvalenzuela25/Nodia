import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { DemoStorageError } from "../../../../../demo/demoStorage";
import { readDemoBusinessOverview } from "../../../../../modules/business/infrastructure/demoBusinessOverview";
import DemoBusinessOverview from "../../../../../modules/business/pages/DemoBusiness/DemoBusinessOverview";

vi.mock("../../../../../modules/business/infrastructure/demoBusinessOverview", () => ({
  readDemoBusinessOverview: vi.fn(),
}));

it("keeps a successful summary clear and offers a retry only after a real read error", async () => {
  const read = vi.mocked(readDemoBusinessOverview);
  const summary = {
    productsCount: 3, providersCount: 0, listsCount: 0, monthlyBilled: "0", monthlyIncome: "0", monthlyExpense: "0",
    month: "2026-12", recentInvoices: [],
  };
  read.mockResolvedValueOnce(summary).mockRejectedValueOnce(new DemoStorageError("failed")).mockResolvedValue(summary);
  const client = new QueryClient();
  const user = userEvent.setup();

  render(<QueryClientProvider client={client}>
    <DemoBusinessOverview businessId="demo-business" onOpenInvoices={vi.fn()} />
  </QueryClientProvider>);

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
