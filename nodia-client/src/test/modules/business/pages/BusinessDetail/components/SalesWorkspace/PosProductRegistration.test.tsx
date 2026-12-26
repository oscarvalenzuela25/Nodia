import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PosProductRegistration from "../../../../../../../modules/business/pages/BusinessDetail/components/SalesWorkspace/PosProductRegistration";
import useAuthStore from "../../../../../../../store/authStore";
import EditorialThemeProvider from "../../../../../../../providers/EditorialThemeProvider";
import { emptyJournal, productSaveKey } from "../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/hooks/productSaveRecovery";

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
const clients = new Set<QueryClient>();
vi.mock("../../../../../../../modules/business/infrastructure/useServices", () => ({
  useCreateProduct: () => ({ isPending: false, mutateAsync: mocks.create }), useUpdateProduct: () => ({ isPending: false, mutateAsync: mocks.update }),
}));
vi.mock("../../../../../../../modules/business/infrastructure/usePagedOptions", () => ({ usePagedProviderOptions: () => ({ providers: [], isFetching: false, hasNextPage: false, setSearch: vi.fn(), fetchNextPage: vi.fn() }) }));
vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductImageDraft", () => ({ default: () => null }));

beforeEach(() => {
  vi.clearAllMocks(); sessionStorage.clear();
  useAuthStore.setState({ user: { id: "qa-actor", name: "QA" }, token: "synthetic-session", expiresAt: Date.now() + 60000, sessionStatus: "authenticated" });
});
afterEach(async () => {
  cleanup();
  for (const client of clients) {
    await client.cancelQueries();
    client.clear();
  }
  clients.clear();
});

function renderRegistration(onClose = vi.fn(), onRegistered = vi.fn(), editorial = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.add(client);
  return render(<QueryClientProvider client={client}>
    <EditorialThemeProvider enabled={editorial}>
      <PosProductRegistration businessId="business-a" barcode="00000123" onClose={onClose} onRegistered={onRegistered} />
    </EditorialThemeProvider>
  </QueryClientProvider>);
}

describe("POS product registration", () => {
  it("keeps editorial field help accessible inside the active dialog and dismisses it with Escape", async () => {
    const onClose = vi.fn();
    renderRegistration(onClose, vi.fn(), true);
    const dialog = screen.getByRole("dialog");
    const help = within(dialog).getByRole("button", { name: "Ayuda sobre Código de barras" });
    const user = userEvent.setup();
    await user.click(help);
    const tooltip = await within(dialog).findByRole("tooltip");
    expect(help).toHaveAccessibleDescription(tooltip.textContent);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(within(dialog).queryByRole("tooltip")).not.toBeInTheDocument());
    expect(help).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(await within(dialog).findByRole("tooltip")).toBeVisible();
  });

  it("keeps the real product form and exact barcode after a rejected create, then closes only after confirmed retry", async () => {
    const onClose = vi.fn(); const onRegistered = vi.fn();
    mocks.create.mockRejectedValueOnce(Object.assign(new AxiosError("Synthetic validation failure"), { response: { status: 400 } }))
      .mockImplementationOnce(async payload => ({ ...payload, id: "7", version: 1, stock: 0 }));
    renderRegistration(onClose, onRegistered);
    const name = screen.getByRole("textbox", { name: /^Nombre del Producto/ });
    const barcode = screen.getByRole("textbox", { name: "Código de barras" });
    const published = screen.getByRole("switch", { name: "Publicado" });
    expect(published).toBeDisabled();
    expect(published).not.toBeChecked();
    expect(published).toHaveAccessibleDescription("El producto se crea en prepublicación. Podrás publicarlo después de guardarlo.");
    expect(barcode).toHaveValue("00000123"); await waitFor(() => expect(name).toHaveFocus());
    await userEvent.click(screen.getByRole("button", { name: "Ayuda sobre Publicación" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("El estado de publicación no afecta las ventas en POS.");
    await userEvent.type(name, "New synthetic product");
    const price = screen.getByRole("spinbutton", { name: "Precio Venta" });
    await userEvent.clear(price);
    await userEvent.type(price, "1200");
    await userEvent.click(screen.getByTestId("save-product-btn"));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(onClose).not.toHaveBeenCalled(); expect(onRegistered).not.toHaveBeenCalled(); expect(name).toHaveValue("New synthetic product"); expect(barcode).toHaveValue("00000123");
    await waitFor(() => expect(screen.getByTestId("save-product-btn")).toBeEnabled());
    await userEvent.click(screen.getByTestId("save-product-btn"));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(mocks.create).toHaveBeenLastCalledWith(expect.objectContaining({ business_id: "business-a", barcode: "00000123", name: "New synthetic product", sale_price: 1200 }));
    expect(mocks.create.mock.lastCall?.[0]).not.toHaveProperty("is_publish");
    expect(mocks.create.mock.lastCall?.[0]).not.toHaveProperty("publication");
    expect(mocks.create.mock.lastCall?.[0]).not.toHaveProperty("sale_price_edited");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(onRegistered).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: "7", version: 1, business_id: "business-a", barcode: "00000123" }));
  });
  it("does not repeat a confirmed creation while its success callback is pending or when that consumer fails", async () => {
    mocks.create.mockImplementation(async payload => ({ ...payload, id: "8", version: 1, stock: 0 }));
    let rejectCompletion!: (error: Error) => void;
    const onRegistered = vi.fn(() => new Promise<void>((_resolve, reject) => { rejectCompletion = reject; }));
    const onClose = vi.fn(); renderRegistration(onClose, onRegistered);
    await userEvent.type(screen.getByRole("textbox", { name: /^Nombre del Producto/ }), "Saved product");
    await userEvent.click(screen.getByTestId("save-product-btn"));
    await waitFor(() => expect(onRegistered).toHaveBeenCalledTimes(1));
    const saveButton = screen.getByTestId<HTMLButtonElement>("save-product-btn");
    expect(saveButton).toBeDisabled();
    const form = saveButton.form;
    expect(form).toBeInstanceOf(HTMLFormElement);
    fireEvent.submit(form!);
    expect(mocks.create).toHaveBeenCalledTimes(1);
    await act(async () => rejectCompletion(new Error("Synthetic post-save consumer failed")));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    fireEvent.submit(form!);
    expect(mocks.create).toHaveBeenCalledTimes(1); expect(onRegistered).toHaveBeenCalledTimes(1);
  });
  it("prioritizes a persisted unknown creation journal over a new scanned prefill without replaying it", async () => {
    const product = { id: "7", business_id: "business-a", barcode: "00000999", name: "Previously saved", code: null, version: 3,
      cost_price: 0, cost_price_tax: 0, sale_price: 0, has_stock: true, is_offer_enabled: false, offer_price: 0, is_active: true, stock: 0 };
    sessionStorage.setItem(productSaveKey("qa-actor", "business-a", null), JSON.stringify({ ...emptyJournal("qa-actor", "business-a", null), product, fieldsUnknown: true }));
    renderRegistration();
    expect(screen.getByRole("textbox", { name: "Código de barras" })).toHaveValue("00000999");
    expect(screen.getByRole("textbox", { name: /^Nombre del Producto/ })).toHaveValue("Previously saved");
    expect(screen.getByTestId("save-product-btn")).toBeDisabled();
    expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled();
  });
});
