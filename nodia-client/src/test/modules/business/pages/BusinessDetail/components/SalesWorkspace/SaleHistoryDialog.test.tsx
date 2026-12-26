import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SaleHistoryDialog from "../../../../../../../modules/business/pages/BusinessDetail/components/SalesWorkspace/SaleHistoryDialog";
import { getSale } from "../../../../../../../modules/business/infrastructure/salesServices";
import type { Sale } from "../../../../../../../modules/business/infrastructure/salesTypes";

vi.mock("../../../../../../../hooks/useAuth", () => ({
  default: () => ({ sessionVersion: 1, isSessionActive: true, user: { id: "cashier-a" } }),
}));
vi.mock("../../../../../../../modules/business/infrastructure/salesServices", () => ({ getSale: vi.fn() }));

const clients = new Set<QueryClient>();
const timestamp = "2026-12-25T17:30:00Z";
const completed: Sale = {
  id: "sale-a", business_id: "business-a", status: "completed", version: 2, currency: "CLP",
  payment_method: "mixed", payment_method_description: null, total_amount: "3000",
  payments: [{ payment_method: "cash", amount: "1000" }, { payment_method: "card", amount: "2000" }],
  created_at: timestamp, updated_at: timestamp, completed_at: timestamp, cancelled_at: null, cancellation_reason: null,
  items: [{
    id: "line-a", product_id: "product-a", position: 0, quantity: 2, measurement_unit_snapshot: "unit",
    product_code_snapshot: null, product_barcode_snapshot: "00042", product_name_snapshot: "Café tostado",
    regular_unit_price: "1500", offer_price_snapshot: null, is_offer_enabled_snapshot: false, price_source: "regular",
    unit_price: "1500", line_total: "3000", product_version: 3,
  }],
};
const row: Sale = { ...completed, version: 1, record_payment: { id: "share-a", payment_method: "card", amount: "2000" } };

function renderHistory() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.add(client);
  const onCancel = vi.fn();
  const onPrint = vi.fn();
  render(<QueryClientProvider client={client}>
    <SaleHistoryDialog businessId="business-a" businessName="Cafetería" record={row} open titleId="sale-title" cancelId="cancel-sale"
      busy={false} cancelBlocked={false} pendingCancellation={false}
      onClose={vi.fn()} onExited={vi.fn()} onCancel={onCancel} onPrint={onPrint} />
  </QueryClientProvider>);
  return { onCancel, onPrint, dialog: within(screen.getByRole("dialog", { name: "Detalle de venta" })) };
}

beforeEach(() => vi.resetAllMocks());
afterEach(async () => {
  cleanup();
  for (const client of clients) {
    await client.cancelQueries();
    client.clear();
  }
  clients.clear();
});

describe("sale history detail", () => {
  it("labels the selected share while printing or cancelling the complete current transaction", async () => {
    vi.mocked(getSale).mockResolvedValue(completed);
    const { dialog, onCancel, onPrint } = renderHistory();
    expect(await dialog.findByText("Tarjeta · $2.000")).toBeInTheDocument();
    expect(dialog.getByText("Café tostado")).toBeInTheDocument();
    expect(dialog.getAllByText("$3.000").length).toBeGreaterThan(0);
    await userEvent.click(dialog.getByRole("button", { name: "Imprimir vale" }));
    expect(onPrint).toHaveBeenCalledExactlyOnceWith(completed, false);
    await userEvent.click(dialog.getByRole("button", { name: "Anular transacción" }));
    expect(onCancel).toHaveBeenCalledExactlyOnceWith(completed);
  });

  it("refuses to render or act on a detail from a different business", async () => {
    vi.mocked(getSale).mockResolvedValue({ ...completed, business_id: "business-b" });
    const { dialog } = renderHistory();
    expect(await dialog.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(dialog.queryByText("Café tostado")).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Imprimir vale" })).not.toBeInTheDocument();
    expect(dialog.queryByRole("button", { name: "Anular transacción" })).not.toBeInTheDocument();
  });
});
