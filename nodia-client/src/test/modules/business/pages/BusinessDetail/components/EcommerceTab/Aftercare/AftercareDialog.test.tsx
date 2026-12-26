import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import useAuthStore from "../../../../../../../../store/authStore";
import { AftercareDialog } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Aftercare/AftercareDialog";
import { deliveredOrder, orderLineId, refundId, validRefundQuote } from "./orderFixture";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));
afterEach(() => vi.restoreAllMocks());

function session() {
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: "aftercare-editor", name: "QA" },
  });
  return {
    actorId: "aftercare-editor", sessionVersion: useAuthStore.getState().sessionVersion,
    businessId: "2719e615-9451-42e1-bce7-3d396973fc4a", storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
  };
}

describe("confirmaciones de posventa", () => {
  it("confirma la cotización exacta y reintenta una respuesta perdida con el mismo cuerpo y clave", async () => {
    const user = userEvent.setup();
    const scope = session();
    const context = { order: deliveredOrder(), capabilities: ["orders:read", "refunds:manage"] };
    const receipt = { refundId, amount: "3000", currency: "CLP", status: "requested", version: "1", orderVersion: "7" };
    const request = vi.spyOn(mainInstance, "request")
      .mockResolvedValueOnce({ data: { ...validRefundQuote, expiresAt: new Date(Date.now() + 60_000).toISOString() } })
      .mockRejectedValueOnce(new Error("Connection interrupted"))
      .mockResolvedValueOnce({ data: receipt });
    const onSaved = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}>
      <AftercareDialog scope={scope} context={context} action={{ kind: "quote" }} busy={false}
        onReviewCurrent={vi.fn().mockResolvedValue(null)} onClose={vi.fn()} onSaved={onSaved} />
    </QueryClientProvider>);
    const dialog = within(screen.getByRole("dialog", { name: "Cotizar reembolso" }));
    await user.type(dialog.getByRole("textbox", { name: "Cantidad de Café de laboratorio" }), "1");
    await user.type(dialog.getByRole("textbox", { name: /^Motivo/ }), "Acuerdo de prueba");
    await user.click(dialog.getByRole("button", { name: "Revisar" }));
    const confirm = await dialog.findByRole("button", { name: "Solicitar reembolso" });
    expect(dialog.getByText(/Total del reembolso.*CLP/)).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({
      data: { expectedVersion: "6", lines: [{ orderLineId, quantity: 1 }], reason: "Acuerdo de prueba" },
    });

    await user.click(confirm);
    const retry = await dialog.findByRole("button", { name: "Recuperar guardado" });
    expect(onSaved).not.toHaveBeenCalled();
    expect(dialog.getByText(/Motivo · Acuerdo de prueba/)).toBeVisible();
    await user.click(retry);
    expect(onSaved).toHaveBeenCalledWith(receipt);
    expect(request).toHaveBeenCalledTimes(3);
    const command = request.mock.calls[1][0];
    expect(command).toMatchObject({
      url: expect.stringContaining("/stores/" + scope.storeId + "/orders/" + context.order.orderId + "/refunds"),
      expectedAuthSessionVersion: scope.sessionVersion,
      data: { businessId: scope.businessId, expectedVersion: "6", refundQuoteId: validRefundQuote.refundQuoteId },
      headers: { "Idempotency-Key": expect.any(String) },
    });
    expect(request.mock.calls[2][0]).toEqual(command);
  });

  it("conserva el motivo de cancelación tras un conflicto y exige revisar antes de enviar la revisión nueva", async () => {
    const user = userEvent.setup();
    const scope = session();
    const initial = { ...deliveredOrder(), orderState: "confirmed", fulfillmentState: "preparing", actions: ["cancel"] } as const;
    const receipt = { orderId: initial.orderId, version: "8", orderState: "cancellation_pending", fulfillmentState: "cancelled" };
    const request = vi.spyOn(mainInstance, "request")
      .mockRejectedValueOnce({
        isAxiosError: true, response: { status: 409, data: { code: "VERSION_CONFLICT", message: "business:ecommerce.version_conflict" } },
      }).mockResolvedValueOnce({ data: receipt });
    const onSaved = vi.fn();
    function Scenario() {
      const [order, setOrder] = useState({ ...initial, actions: [...initial.actions] });
      const context = { order, capabilities: ["orders:read", "orders:cancel"] };
      return <AftercareDialog scope={scope} context={context} action={{ kind: "cancel" }} busy={false}
        onClose={vi.fn()} onSaved={onSaved} onReviewCurrent={async () => {
          const fresh = { ...order, version: "7" };
          setOrder(fresh);
          return fresh;
        }} />;
    }
    render(<QueryClientProvider client={new QueryClient()}><Scenario /></QueryClientProvider>);
    const dialog = within(screen.getByRole("dialog", { name: "Cancelar pedido" }));
    await user.type(dialog.getByRole("textbox", { name: /^Motivo/ }), "Cliente sintético");
    await user.click(dialog.getByRole("button", { name: "Revisar" }));
    await user.click(await dialog.findByRole("button", { name: "Confirmar" }));
    await user.click(await dialog.findByRole("button", { name: "Revisar versión vigente" }));
    expect(await dialog.findByRole("textbox", { name: /^Motivo/ })).toHaveValue("Cliente sintético");
    expect(request).toHaveBeenCalledTimes(1);
    await user.click(dialog.getByRole("button", { name: "Revisar" }));
    await user.click(await dialog.findByRole("button", { name: "Confirmar" }));
    expect(onSaved).toHaveBeenCalledWith(receipt);
    expect(request.mock.calls[0][0].data).toMatchObject({ expectedVersion: "6" });
    expect(request.mock.calls[1][0].data).toMatchObject({ expectedVersion: "7", reason: "Cliente sintético" });
  });

  it("retira el cargo de despacho del formulario cuando otra operación lo reembolsa", async () => {
    const user = userEvent.setup();
    const scope = session();
    const initial = deliveredOrder();
    const fresh = {
      ...initial, version: "7", paymentState: "partially_refunded" as const,
      refundAvailability: { lines: [{ orderLineId, quantity: 3 }], shipping: false, returns: [] },
    };
    const request = vi.spyOn(mainInstance, "request").mockResolvedValueOnce({
      data: { ...validRefundQuote, orderVersion: "7", expiresAt: new Date(Date.now() + 60_000).toISOString() },
    });
    const client = new QueryClient();
    const editor = (order: typeof initial) => (
      <QueryClientProvider client={client}>
        <AftercareDialog scope={scope} context={{ order, capabilities: ["orders:read", "refunds:manage"] }}
          action={{ kind: "quote" }} busy={false} onReviewCurrent={vi.fn().mockResolvedValue(fresh)}
          onSaved={vi.fn()} onClose={vi.fn()} />
      </QueryClientProvider>
    );
    const { rerender } = render(editor(initial));
    const dialog = within(screen.getByRole("dialog", { name: "Cotizar reembolso" }));
    const shippingLabel = "Incluir costo de despacho";
    await user.click(dialog.getByRole("checkbox", { name: shippingLabel }));
    await user.type(dialog.getByRole("textbox", { name: "Cantidad de Café de laboratorio" }), "1");
    await user.type(dialog.getByRole("textbox", { name: /^Motivo/ }), "Reembolso del producto");

    rerender(editor(fresh));
    await user.click(await dialog.findByRole("button", { name: "Revisar versión vigente" }));
    const shipping = dialog.getByRole("checkbox", { name: shippingLabel });
    expect(shipping).toBeChecked();
    expect(shipping).toHaveAccessibleDescription(/ya no está disponible para reembolso/);
    await user.click(shipping);
    expect(dialog.queryByRole("checkbox", { name: shippingLabel })).not.toBeInTheDocument();
    expect(dialog.getByRole("textbox", { name: /^Motivo/ })).toHaveValue("Reembolso del producto");

    await user.click(dialog.getByRole("button", { name: "Revisar" }));
    expect(await dialog.findByRole("button", { name: "Solicitar reembolso" })).toBeEnabled();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0].data).toMatchObject({
      expectedVersion: "7", includeShipping: false, lines: [{ orderLineId, quantity: 1 }],
    });
  });

  it("bloquea una cotización abierta cuando se revoca el permiso de reembolso", async () => {
    const user = userEvent.setup();
    const scope = session();
    const order = deliveredOrder();
    const client = new QueryClient();
    const request = vi.spyOn(mainInstance, "request")
      .mockResolvedValueOnce({ data: { ...validRefundQuote, expiresAt: new Date(Date.now() + 60_000).toISOString() } });
    const editor = (capabilities: string[]) => (
      <QueryClientProvider client={client}>
        <AftercareDialog scope={scope} context={{ order, capabilities }} action={{ kind: "quote" }}
          busy={false} onReviewCurrent={vi.fn().mockResolvedValue(null)} onSaved={vi.fn()} onClose={vi.fn()} />
      </QueryClientProvider>
    );
    const { rerender } = render(editor(["orders:read", "refunds:manage"]));
    const dialog = within(screen.getByRole("dialog", { name: "Cotizar reembolso" }));
    await user.type(dialog.getByRole("textbox", { name: "Cantidad de Café de laboratorio" }), "1");
    await user.type(dialog.getByRole("textbox", { name: /^Motivo/ }), "Incidencia sintética");
    await user.click(dialog.getByRole("button", { name: "Revisar" }));
    expect(await dialog.findByRole("button", { name: "Solicitar reembolso" })).toBeEnabled();
    rerender(editor(["orders:read"]));
    expect(dialog.getByRole("alert")).toBeVisible();
    expect(dialog.getByRole("button", { name: "Solicitar reembolso" })).toBeDisabled();
    expect(dialog.queryByText(/Total del reembolso.*CLP/)).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
