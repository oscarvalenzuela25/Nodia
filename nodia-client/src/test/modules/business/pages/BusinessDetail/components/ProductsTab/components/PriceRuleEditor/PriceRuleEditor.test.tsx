import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import PriceRuleEditor from "../../../../../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/PriceRuleEditor";
import { getProducts } from "../../../../../../../../../modules/business/infrastructure/services";
import useAuthStore from "../../../../../../../../../store/authStore";
import { deferred, page, product } from "../ProductInvoiceImport/InvoiceProductMatch/fixtures";

vi.mock("../../../../../../../../../modules/business/infrastructure/services", () => ({ getProducts: vi.fn() }));
vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));

it("reviews a separate barcode and prepares the observed target revision for OCR", async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const onPrepare = vi.fn().mockReturnValue(true);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  useAuthStore.setState({ user: { id: "prototype-actor", name: "Synthetic actor" }, token: "synthetic-session", sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60000 });
  const source = { ...product("17"), name: "Caja de galletas", barcode: "000888", sale_price: 12000 };
  const target = { ...product("18"), name: "Galleta individual", barcode: "000999" };
  const exact = deferred<ReturnType<typeof page>>();
  vi.mocked(getProducts).mockImplementation(async params => params?.q?.id_in ? exact.promise : page([source, target]));
  const { unmount } = render(<QueryClientProvider client={client}>
    <PriceRuleEditor mode="ocr" businessId="business-a" source={source} onPrepare={onPrepare} onClose={onClose} />
  </QueryClientProvider>);

  const dialog = within(screen.getByRole("dialog", { name: "Regla de precios entre productos" }));
  const destination = dialog.getByRole("button", { name: "Producto que se actualizaría" });
  await waitFor(() => expect(destination).toHaveAttribute("aria-disabled", "false"));
  await user.click(destination);
  expect(screen.queryByRole("option", { name: /Caja de galletas/ })).not.toBeInTheDocument();
  await user.type(screen.getByRole("textbox", { name: "Buscar por nombre, alias, código o código de barras" }), "000999");
  await waitFor(() => expect(vi.mocked(getProducts).mock.calls.some(([params]) => params?.q?.catalog_search === "000999")).toBe(true));
  await user.click(await screen.findByRole("option", { name: /Galleta individual · 000999/ }));

  const divisor = dialog.getByRole("textbox", { name: "Dividir entre" });
  const submit = dialog.getByRole("button", { name: "Preparar actualización de precios" });
  await waitFor(() => expect(submit).toBeDisabled());
  expect(divisor).toBeDisabled();
  exact.resolve(page([target]));
  await waitFor(() => expect(submit).toBeEnabled());
  expect(divisor).toHaveValue("1");
  expect(dialog.getByText(/000888/)).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Vigencia del destino y los campos" })).toBeVisible();
  expect(dialog.getByRole("button", { name: "Vigencia del divisor" })).toBeVisible();
  fireEvent.change(divisor, { target: { value: "0" } });
  fireEvent.blur(divisor);
  expect(submit).toBeDisabled();
  expect(divisor).toHaveAccessibleDescription("Ingresa un divisor mayor que cero.");
  fireEvent.change(divisor, { target: { value: "12" } });
  expect(dialog.getByText(/12.*÷ 12 →.*1[.,]000/)).toBeVisible();
  expect(submit).toBeEnabled();
  await user.click(submit);
  expect(onPrepare).toHaveBeenCalledExactlyOnceWith({
    target_product_id: "18", fields: ["sale_price"], divisor: 12, target_expected_version: 8,
    rule_scope: "session", divisor_scope: "session",
  }, target);
  expect(onClose).toHaveBeenCalledOnce();
  unmount();
  client.clear();
});

it("keeps configuration values and the product editor open after a rejected catalog save", async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  const onSave = vi.fn().mockRejectedValue(new Error("rejected"));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  useAuthStore.setState({ user: { id: "prototype-actor", name: "Synthetic actor" }, token: "synthetic-session", sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60000 });
  const target = { ...product("18"), name: "Galleta individual", barcode: "000999" };
  const source = { ...product("17"), name: "Caja de galletas", sale_price: 12000, price_update_divisor: 12,
    price_update_rule: { target_product_id: "18", fields: ["sale_price" as const] } };
  vi.mocked(getProducts).mockResolvedValue(page([target]));
  const { unmount } = render(<QueryClientProvider client={client}>
    <PriceRuleEditor mode="products" businessId="business-a" source={source} onSave={onSave} onClose={onClose} />
  </QueryClientProvider>);
  const dialog = within(screen.getByRole("dialog", { name: "Regla de precios entre productos" }));
  const divisor = dialog.getByRole("textbox", { name: "Dividir entre" });
  const apply = dialog.getByRole("button", { name: "Guardar" });
  await waitFor(() => expect(divisor).toBeEnabled());
  expect(divisor).toHaveValue("12");
  expect(dialog.getByText("Galleta individual · 000999")).toBeInTheDocument();
  expect(apply).toBeDisabled();
  fireEvent.change(divisor, { target: { value: "10" } });
  await user.click(dialog.getByRole("checkbox", { name: "Costo Base sin Impuesto" }));
  await user.click(apply);
  expect(onSave).toHaveBeenCalledExactlyOnceWith({ target_product_id: "18", fields: ["sale_price", "cost_price"] }, 10);
  expect(onClose).not.toHaveBeenCalled();
  expect(divisor).toHaveValue("10");
  expect(dialog.getByRole("checkbox", { name: "Costo Base sin Impuesto" })).toBeChecked();
  expect(dialog.getByText("Galleta individual · 000999")).toBeInTheDocument();
  unmount();
  client.clear();
});

it("keeps a saved inactive destination visible and blocks preparing its prices", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const onPrepare = vi.fn();
  useAuthStore.setState({ user: { id: "price-rule-actor", name: "Synthetic actor" }, token: "synthetic-session", sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60000 });
  const target = { ...product("18"), name: "Galleta inactiva", barcode: "000999", is_active: false };
  const source = { ...product("17"), price_update_rule: { target_product_id: "18", fields: ["sale_price" as const] } };
  vi.mocked(getProducts).mockResolvedValue(page([target]));

  const { unmount } = render(<QueryClientProvider client={client}>
    <PriceRuleEditor mode="ocr" businessId="business-a" source={source} onPrepare={onPrepare} onClose={vi.fn()} />
  </QueryClientProvider>);
  const dialog = within(screen.getByRole("dialog", { name: "Regla de precios entre productos" }));
  expect(await dialog.findByText("El producto de destino no está disponible para esta regla.")).toBeVisible();
  expect(dialog.getByText("Galleta inactiva · 000999")).toBeVisible();
  expect(dialog.getByRole("button", { name: "Preparar actualización de precios" })).toBeDisabled();
  expect(dialog.getByRole("button", { name: "Omitir actualización en esta factura" })).toBeEnabled();
  expect(onPrepare).not.toHaveBeenCalled();
  unmount();
  client.clear();
});

it("loads a small persisted divisor in decimal notation and preserves it when editing selected fields", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const onSave = vi.fn().mockResolvedValue(undefined);
  useAuthStore.setState({ user: { id: "price-rule-actor", name: "Synthetic actor" }, token: "synthetic-session", sessionStatus: "authenticated", isRefreshing: false, expiresAt: Date.now() + 60000 });
  const target = product("18");
  const source = { ...product("17"), sale_price: 0, cost_price: 0, price_update_divisor: 1e-7,
    price_update_rule: { target_product_id: target.id, fields: ["sale_price" as const] } };
  vi.mocked(getProducts).mockResolvedValue(page([target]));

  const { unmount } = render(<QueryClientProvider client={client}>
    <PriceRuleEditor mode="products" businessId="business-a" source={source} onSave={onSave} onClose={vi.fn()} />
  </QueryClientProvider>);
  const dialog = within(screen.getByRole("dialog", { name: "Regla de precios entre productos" }));
  const divisor = dialog.getByRole("textbox", { name: "Dividir entre" });
  await waitFor(() => expect(divisor).toBeEnabled());
  expect(divisor).toHaveValue("0.0000001");
  await user.click(dialog.getByRole("checkbox", { name: "Costo Base sin Impuesto" }));
  await user.click(dialog.getByRole("button", { name: "Guardar" }));
  expect(onSave).toHaveBeenCalledExactlyOnceWith({ target_product_id: target.id, fields: ["sale_price", "cost_price"] }, 1e-7);
  unmount();
  client.clear();
});
