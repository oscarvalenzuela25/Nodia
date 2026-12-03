import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../config/api";
import type { ProductDetailData } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/services";
import { productDetailKey, type ProductDetailScope, useProductDetail } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/useServices";

vi.mock("../../../../../../config/api", () => ({ mainInstance: { get: vi.fn() } }));
vi.mock("sileo", () => ({ sileo: { error: vi.fn() } }));

const scope: ProductDetailScope = {
  actorId: "owner",
  sessionVersion: 1,
  businessId: "9601aa95-dd70-4af3-a5cf-50dd553a4ae9",
  productId: "123",
};

const detail: ProductDetailData = {
  business: { id: scope.businessId, name: "Negocio" },
  product: {
    id: scope.productId, business_id: scope.businessId, provider_id: null, code: "0007", barcode: "000567",
    name: "Producto privado", alias: null, measurement_unit: "unit", cost_price: 0, cost_price_tax: 0,
    sale_price: 0, offer_price: null, is_offer_enabled: false, effective_price: "0", price_source: "regular",
    stock: 0, has_stock: true, track_stock: true, allow_zero_stock_sales: false,
    is_active: true, is_publish: false, price_update_rule: null, ocr_price_division: null, price_update_divisor: 1,
    version: 1, publication_version: 1, created_at: "2026-12-02T16:00:00.000Z", updated_at: "2026-12-02T16:00:00.000Z",
  },
  provider: null,
  images: [{ id: "85eb127f-ba1c-42f5-b76d-ca40f883a161", position: 1, url: "https://images.example/temporary?signature=synthetic",
    mime_type: "image/webp", width: 640, height: 480, byte_size: 1234 }],
};

function renderDetail() {
  const client = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return {
    client,
    ...renderHook((currentScope: ProductDetailScope) => useProductDetail(currentScope, true), {
      initialProps: scope, wrapper,
    }),
  };
}

const httpError = (status: number) => Object.assign(new AxiosError(), { response: { status } });

beforeEach(() => vi.resetAllMocks());

describe("private product detail query", () => {
  it.each([401, 403, 404])("replaces cached private data on HTTP %i and keeps it hidden during later failures", async (status) => {
    vi.mocked(mainInstance.get)
      .mockResolvedValueOnce({ data: detail })
      .mockRejectedValueOnce(httpError(status))
      .mockRejectedValueOnce(httpError(503))
      .mockResolvedValueOnce({ data: detail });
    const { result, client } = renderDetail();
    await waitFor(() => expect(result.current.data).toEqual(detail));
    expect(mainInstance.get).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`/businesses/${scope.businessId}/products/${scope.productId}/detail$`)),
      { signal: expect.any(AbortSignal), params: { gallery: "full" } },
    );

    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.unavailable).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(client.getQueryData(productDetailKey(scope))).toEqual({ kind: "unavailable" });

    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.unavailable).toBe(true);
    expect(result.current.data).toBeUndefined();

    await act(async () => { await result.current.refetch(); });
    await waitFor(() => expect(result.current.data?.product.name).toBe("Producto privado"));
  });

  it("does not share detail with another session, business or product", async () => {
    vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: detail }).mockImplementation(() => new Promise(() => {}));
    const { result, rerender } = renderDetail();
    await waitFor(() => expect(result.current.data).toBeDefined());

    const nextScopes = [
      { ...scope, sessionVersion: 2 },
      { ...scope, actorId: "secondary-user" },
      { ...scope, businessId: "9601aa95-dd70-4af3-a5cf-50dd553a4ae8" },
      { ...scope, productId: "124" },
    ];
    for (const next of nextScopes) {
      rerender(next);
      expect(result.current.data).toBeUndefined();
    }
    expect(mainInstance.get).toHaveBeenCalledTimes(5);
  });

  it("discards an unexpected record in a successful response", async () => {
    vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: { ...detail, product: { ...detail.product, id: "999" } } });
    const { result } = renderDetail();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.unavailable).toBe(false);
  });
});
