import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  loadInvoiceDraft, useInvoiceDrafts,
} from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceDrafts";

const mock = vi.hoisted(() => {
  const auth = { user: { id: "42" }, sessionVersion: 6 };
  return { auth, get: vi.fn() };
});

vi.mock("../../../../../../../../../config/api", () => ({ mainInstance: { get: mock.get } }));
vi.mock("../../../../../../../../../store/authStore", () => ({
  default: Object.assign((selector: (auth: typeof mock.auth) => unknown) => selector(mock.auth), {
    getState: () => mock.auth,
  }),
  hasActiveSession: () => true,
}));

const scope = { actorId: "42", sessionVersion: 6, businessId: "c57dba66-9717-44b9-a9d1-0daf5378cad5" };
const id = "bc78ae11-ac68-4f4e-bb9d-337a1bbe9ff7";

describe("named OCR drafts transport", () => {
  it("requests the first server page and a fresh page when the UI paginates", async () => {
    mock.get.mockReset().mockResolvedValue({ data: { items: [], total: 0 } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) =>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const hook = renderHook(({ page }) => useInvoiceDrafts(scope, true, "  Compra  ", page), {
      wrapper, initialProps: { page: 0 },
    });
    try {
      await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
      expect(mock.get).toHaveBeenNthCalledWith(1, expect.stringContaining("/ocr-drafts"),
        expect.objectContaining({ params: { page: 1, limit: 20, search: "Compra" } }));
      hook.rerender({ page: 1 });
      await waitFor(() => expect(hook.result.current.isSuccess).toBe(true));
      expect(mock.get).toHaveBeenNthCalledWith(2, expect.stringContaining("/ocr-drafts"),
        expect.objectContaining({ params: { page: 2, limit: 20, search: "Compra" } }));
    } finally {
      hook.unmount();
      await client.cancelQueries();
      client.clear();
    }
  });

  it("downloads the original under the same draft version as the review", async () => {
    mock.get.mockReset().mockResolvedValueOnce({
      data: {
        id, name: "Compra", version: 3, updated_at: "2026-12-16T12:00:00Z",
        file_name: "compra.pdf", mime_type: "application/pdf", product_count: 0,
        snapshot: {
          schema_version: 1, provider: { id: "14", tax: 19 },
          category: null, reviewed_price_rules: null, rows: [],
          invoice_code: "", invoice_issue_date: "", invoice_total_amount: null,
        },
      },
    }).mockResolvedValueOnce({ data: new Blob(["example document"]) });
    const result = await loadInvoiceDraft(scope, id);
    expect(mock.get).toHaveBeenNthCalledWith(2, expect.stringContaining(`/ocr-drafts/${id}/file`),
      expect.objectContaining({ params: { version: 3 }, responseType: "blob" }));
    expect(result.review).toMatchObject({
      file: result.file, remoteDraft: { id, version: 3, name: "Compra" }, rows: [],
    });
    expect(result.file.name).toBe("compra.pdf");
    expect(result.file.type).toBe("application/pdf");
  });
});
