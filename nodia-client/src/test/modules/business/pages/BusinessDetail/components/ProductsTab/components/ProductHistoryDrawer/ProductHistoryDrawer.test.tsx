import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getProductLogs } from "../../../../../../../../../modules/business/infrastructure/services";
import type { ProductLogEntity } from "../../../../../../../../../modules/business/infrastructure/types";
import ProductHistoryDrawer from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductHistoryDrawer";
import useAuthStore from "../../../../../../../../../store/authStore";

vi.mock("../../../../../../../../../modules/business/infrastructure/services", () => ({ getProductLogs: vi.fn() }));

const historyApi = vi.mocked(getProductLogs);
const product = { id: "42", business_id: "business", name: "Catálogo de prueba" };
const newest = Array.from({ length: 20 }, (_, index): ProductLogEntity => ({
  id: `record-${index}`, product_id: product.id, product_version: 21 - index,
  code: null, name: product.name, stock: 5, cost_price: 500, cost_price_tax: 595, sale_price: 1500,
  created_at: "2026-12-02T02:59:00Z", updated_at: "2026-12-02T02:59:00Z",
  event_type: "update", changed_fields: ["sale_price"],
}));
const created: ProductLogEntity = {
  ...newest[0], id: "oldest", product_version: 1, sale_price: 1400,
  created_at: "2026-12-01T22:00:00Z", updated_at: "2026-12-01T22:00:00Z", event_type: "create",
};
const page = (data: ProductLogEntity[], current: number) => ({
  data, meta: { page: current, limit: 20, total_items: 21, total_pages: 2 },
});
const client = new QueryClient();

function openHistory(editorial: boolean) {
  return render(
    <ThemeProvider theme={{ ...createTheme(), editorial }}>
      <QueryClientProvider client={client}>
        <ProductHistoryDrawer product={product} onClose={() => undefined} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  historyApi.mockReset();
  useAuthStore.setState({
    user: { id: "actor-a", name: "Synthetic actor" },
    token: "synthetic-session", sessionStatus: "authenticated", expiresAt: Date.now() + 60000,
  });
});

afterEach(async () => {
  cleanup();
  await client.cancelQueries();
  client.clear();
});

describe("product history drawer", () => {
  it("keeps the editorial pager outside the scrollable timeline and focuses the first loaded event", async () => {
    historyApi.mockResolvedValueOnce(page(newest, 1)).mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce(page([created], 2));
    openHistory(true);

    const dialog = screen.getByRole("dialog", { name: "Historial del producto" });
    const timeline = within(dialog).getByRole("region", { name: "Cronología del producto" });
    const loadMore = await within(dialog).findByRole("button", { name: "Cargar registros anteriores" });
    expect(timeline).not.toContainElement(loadMore);
    expect(within(timeline).getAllByRole("listitem")).toHaveLength(20);

    loadMore.focus();
    fireEvent.click(loadMore);
    const retry = await within(dialog).findByRole("button", { name: "Reintentar" });
    await waitFor(() => expect(retry).toHaveFocus());
    expect(within(timeline).getAllByRole("listitem")).toHaveLength(20);
    fireEvent.click(retry);

    const anchor = await within(timeline).findByRole("heading", { name: "Producto creado" });
    await waitFor(() => expect(anchor).toHaveFocus());
    expect(within(timeline).getAllByRole("listitem")).toHaveLength(21);
    expect(within(timeline).getAllByRole("heading", { level: 3 })).toHaveLength(1);
    expect(historyApi.mock.calls.map(([query]) => query?.page)).toEqual([1, 2, 2]);
  });

  it("preserves the shared drawer layout for the legacy theme", async () => {
    historyApi.mockResolvedValueOnce(page(newest, 1));
    openHistory(false);

    const dialog = screen.getByRole("dialog", { name: "Historial del producto" });
    const timeline = within(dialog).getByRole("region", { name: "Cronología del producto" });
    expect(await within(timeline).findByRole("button", { name: "Cargar registros anteriores" })).toBeVisible();
  });
});
