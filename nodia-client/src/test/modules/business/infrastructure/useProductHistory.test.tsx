import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getProductLogs } from "../../../../modules/business/infrastructure/services";
import type { GetProductLogsResponse, ProductLogEntity } from "../../../../modules/business/infrastructure/types";
import { useProductHistory } from "../../../../modules/business/infrastructure/useProductHistory";
import useAuthStore from "../../../../store/authStore";

vi.mock("../../../../modules/business/infrastructure/services", () => ({ getProductLogs: vi.fn() }));

const client = new QueryClient();
const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const loadHistory = vi.mocked(getProductLogs);
const record: ProductLogEntity = {
  id: "synthetic-entry",
  product_id: "42",
  code: null,
  name: "Producto de prueba",
  stock: 0,
  cost_price: 0,
  cost_price_tax: 0,
  sale_price: 0,
  created_at: "2026-12-01T00:30:00.000Z",
  updated_at: "2026-12-01T00:30:00.000Z",
};
const page = (data: ProductLogEntity[], current: number, total: number): GetProductLogsResponse => ({
  data, meta: { page: current, limit: 20, total_items: total, total_pages: Math.ceil(total / 20) },
});

beforeEach(() => {
  loadHistory.mockReset();
  useAuthStore.setState({ user: { id: "actor-a", name: "Synthetic actor" }, token: "synthetic-session", sessionStatus: "authenticated", expiresAt: Date.now() + 60000 });
});
afterEach(() => { cleanup(); client.clear(); });

describe("product history reader", () => {
  it("rejects records from another product and can recover legacy entries without rewriting zero or null", async () => {
    loadHistory.mockResolvedValueOnce(page([{ ...record, product_id: "84" }], 1, 1))
      .mockResolvedValueOnce(page([record], 1, 1));
    const { result } = renderHook(() => useProductHistory("business", "42"), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(loadHistory).toHaveBeenCalledTimes(1);
    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.data?.pages[0].data).toEqual([record]));
    expect(result.current.hasNextPage).toBe(false);
  });

  it("requests bounded pages for the selected product and keeps loaded data after a next-page error", async () => {
    const newest = Array.from({ length: 20 }, (_, index) => ({ ...record, id: `record-${index}` }));
    loadHistory.mockResolvedValueOnce(page(newest, 1, 21)).mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce(page([{ ...record, id: "older-entry" }], 2, 21));
    const { result } = renderHook(() => useProductHistory("business", "42"), { wrapper });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(async () => { await result.current.fetchNextPage(); });
    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));
    expect(result.current.data?.pages[0].data).toEqual(newest);
    await act(async () => { await result.current.fetchNextPage(); });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(loadHistory.mock.calls.map(([params]) => params)).toEqual([1, 2, 2].map(current => ({
      page: current, limit: 20, includes: false, q: { product_id_eq: "42", s: "created_at desc" },
    })));
  });
});
