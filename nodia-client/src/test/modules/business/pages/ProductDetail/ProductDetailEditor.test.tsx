import { useState } from "react";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { ProductDetailEditor } from "../../../../../modules/business/pages/ProductDetail/ProductDetailEditor";
import type { ProductDetailData } from "../../../../../modules/business/pages/ProductDetail/infrastructure/services";
import type { ProductDetailSaveInput, useProductDetailSave } from "../../../../../modules/business/pages/ProductDetail/infrastructure/detailSave";
import EditorialThemeProvider from "../../../../../providers/EditorialThemeProvider";

vi.mock("../../../../../modules/business/infrastructure/usePagedOptions", () => ({
  usePagedProviderOptions: () => ({ providers: [], fetchNextPage: vi.fn(), setSearch: vi.fn() }),
}));
vi.mock("../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoiceProductMatch/infrastructure/useServices", () => ({
  useInvoiceMatchProduct: () => ({ selected: {}, canInteract: true, scopeKey: "detail-editor-fixture" }),
}));

const scope = {
  actorId: "qa", sessionVersion: 1, businessId: "00000000-0000-4000-8000-000000000000", productId: "11",
};
const data: ProductDetailData = {
  product: {
    id: scope.productId, business_id: scope.businessId, provider_id: null, code: "A-35",
    barcode: "00031", name: "Producto sintético", alias: "Alias guardado", measurement_unit: "unit",
    cost_price: 100, cost_price_tax: 119, sale_price: 200, offer_price: null,
    is_offer_enabled: false, effective_price: "200", price_source: "regular",
    stock: 0, has_stock: false, track_stock: true, allow_zero_stock_sales: false,
    is_active: true, is_publish: false, price_update_rule: null, ocr_price_division: null,
    price_update_divisor: 1, version: 1, publication_version: 1,
    created_at: "2026-01-03T00:00:00Z", updated_at: "2026-01-03T00:00:00Z",
  },
  business: { id: scope.businessId, name: "Negocio sintético" },
  provider: null,
  images: [],
};
const latest = { ...data, product: { ...data.product, version: 2, alias: "Alias vigente", name: "Nombre vigente" } };

afterEach(() => cleanup());

function renderEditor(outcome: "conflict" | "uncertain") {
  const submit = vi.fn<(input: ProductDetailSaveInput) => void>();
  const recover = vi.fn(async () => { throw new Error("receipt fixture is unconfirmed"); });
  const onExit = vi.fn();

  function Fixture() {
    const [issue, setIssue] = useState<ReturnType<typeof useProductDetailSave>["issue"]>(null);
    const [remote, setRemote] = useState(data);
    const save: ReturnType<typeof useProductDetailSave> = {
      save: async input => {
        submit(input);
        setIssue(outcome);
        throw new Error("rejected fixture");
      },
      recover,
      retryPendingCommit: async () => {
        setIssue("conflict");
        throw new Error("the exact command conflicted");
      },
      resetIssue: () => setIssue(null),
      discardDraft: () => setIssue(null),
      isPending: false,
      issue,
      pendingRecovery: issue === "uncertain",
    };
    return <ProductDetailEditor
      save={save} data={remote} scope={scope} busy={false}
      onReload={async () => { setRemote(latest); return latest; }} onExit={onExit}
    />;
  }

  const router = createMemoryRouter([{ path: "/", element: <Fixture /> }]);
  render(<EditorialThemeProvider><RouterProvider router={router} /></EditorialThemeProvider>);
  return { submit, recover, onExit };
}

it("compares the current version with the draft and starts a new command only after explicit review", async () => {
  const { submit } = renderEditor("conflict");
  const user = userEvent.setup();
  const alias = screen.getByRole("textbox", { name: "Alias comercial" });
  await user.clear(alias);
  await user.type(alias, "Alias del borrador");
  const save = screen.getByRole("button", { name: "Guardar cambios" });
  await user.click(save);
  const compare = await screen.findByRole("button", { name: "Comparar con la versión actual" });
  await waitFor(() => expect(compare).toHaveFocus());
  await user.keyboard("{Enter}");
  const summary = await screen.findByRole("heading", { name: /versión actual de nombre vigente/i });
  expect(summary).toHaveFocus();
  expect(screen.getByText("Alias vigente")).toBeVisible();
  expect(screen.getByText("Alias del borrador")).toBeVisible();
  expect(alias).toHaveValue("Alias del borrador");
  expect(submit).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole("button", { name: "Aplicar mi borrador a la versión actual" }));
  expect(save).toHaveFocus();
  expect(screen.getByRole("textbox", { name: "Nombre del Producto" })).toHaveValue("Nombre vigente");
  await user.keyboard("{Enter}");
  await waitFor(() => expect(submit).toHaveBeenLastCalledWith({
    expected_version: 2, changes: { alias: "Alias del borrador" },
  }));
});

it("offers receipt controls inside the activity confirmation without repeating the command", async () => {
  const { submit, recover, onExit } = renderEditor("uncertain");
  const user = userEvent.setup();
  await user.click(screen.getByRole("switch", { name: "Activo" }));
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  const approval = await screen.findByRole("dialog", { name: "¿Desactivar producto?" });
  expect(submit).not.toHaveBeenCalled();
  await user.click(within(approval).getByRole("button", { name: "Guardar cambios" }));
  const check = await within(approval).findByRole("button", { name: "Comprobar guardado" });
  expect(check).toHaveFocus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(recover).toHaveBeenCalledTimes(1));
  expect(submit).toHaveBeenCalledExactlyOnceWith({ expected_version: 1, changes: { is_active: false } });
  expect(onExit).not.toHaveBeenCalled();
  expect(approval).toBeVisible();
  await user.click(within(approval).getByRole("button", { name: "Reintentar el mismo guardado" }));
  const compare = await within(approval).findByRole("button", { name: "Comparar con la versión actual" });
  expect(compare).toHaveFocus();
  expect(submit).toHaveBeenCalledTimes(1);
});
