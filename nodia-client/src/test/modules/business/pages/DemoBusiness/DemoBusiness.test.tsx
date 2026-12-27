import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DemoStorageError } from "../../../../../demo/demoStorage";
import {
  readDemoBusinessDirectory, readDemoBusinessSummary, saveDemoBusiness, type DemoBusinessSummary,
} from "../../../../../modules/business/infrastructure/demoBusinessDirectory";
import { DemoBusinessError } from "../../../../../modules/business/infrastructure/demoBusinessState";
import DemoBusinessPage from "../../../../../modules/business/pages/DemoBusiness/DemoBusiness";

vi.mock("../../../../../modules/business/infrastructure/demoBusinessDirectory", () => ({
  readDemoBusinessDirectory: vi.fn(),
  readDemoBusinessSummary: vi.fn(),
  saveDemoBusiness: vi.fn(),
}));

vi.mock("../../../../../demo/demoQuerySync", async importOriginal => {
  const actual = await importOriginal<typeof import("../../../../../demo/demoQuerySync")>();
  return {
    ...actual,
    canUseDemoMarketData: () => true,
    notifyDemoChange: (client: QueryClient) => client.invalidateQueries({ queryKey: ["demo"] }),
  };
});

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

const business: DemoBusinessSummary = {
  id: "12345678-1234-4567-8567-012345678901",
  name: "Almacén Demo Norte",
  revision: 2,
  is_active: true,
  translates: [],
  productsCount: 3,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
};
const readDirectory = vi.mocked(readDemoBusinessDirectory);
const save = vi.mocked(saveDemoBusiness);

describe("Demo business directory", () => {
  let client: QueryClient;
  let unmount: (() => void) | undefined;

  beforeEach(() => {
    client = new QueryClient();
    readDirectory.mockReset().mockResolvedValue([business]);
    save.mockReset();
  });

  afterEach(async () => {
    unmount?.();
    await client.cancelQueries();
    client.clear();
  });

  function openDirectory() {
    const user = userEvent.setup();
    ({ unmount } = render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <DemoBusinessPage loginState={{ demoReturnPath: "/business" }} />
        </QueryClientProvider>
      </MemoryRouter>,
    ));
    return user;
  }

  async function openActivityDialog() {
    const user = openDirectory();
    const trigger = await screen.findByRole("button", { name: /Opciones de negocio · Almacén Demo Norte/ });
    await user.click(trigger);
    await user.click(await screen.findByRole("menuitem", { name: "Desactivar" }));
    const dialog = await screen.findByRole("dialog", { name: "¿Desactivar negocio?" });
    return { user, trigger, dialog };
  }

  it("confirms activity against the original business revision and restores the heading if the active filter removes the trigger", async () => {
    const inactive = { ...business, is_active: false, revision: 3 };
    save.mockImplementation(async () => {
      readDirectory.mockResolvedValue([inactive]);
      return inactive;
    });
    const { user, trigger, dialog } = await openActivityDialog();
    expect(save).not.toHaveBeenCalled();
    expect(within(dialog).getByText(/Cambiar el estado de «Almacén Demo Norte» a Inactivo/)).toBeVisible();

    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(save).not.toHaveBeenCalled();

    await user.click(trigger);
    await user.click(await screen.findByRole("menuitem", { name: "Desactivar" }));
    await user.click(within(await screen.findByRole("dialog", { name: "¿Desactivar negocio?" }))
      .getByRole("button", { name: "Desactivar" }));

    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({
      previous: expect.objectContaining({ id: business.id, revision: 2 }),
      values: { name: business.name, is_active: false },
    }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Negocios" })).toHaveFocus());
    expect(screen.queryByRole("link", { name: business.name })).not.toBeInTheDocument();
  });

  it("keeps a rejected revision visible without toggling the record or silently resubmitting", async () => {
    save.mockRejectedValue(new DemoBusinessError("business:demo_business_conflict"));
    const { user, dialog } = await openActivityDialog();

    await user.click(within(dialog).getByRole("button", { name: "Desactivar" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/Otra pestaña editó este negocio/);
    expect(dialog).toBeVisible();
    expect(save).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: business.name, hidden: true })).toBeInTheDocument();
  });

  it("returns keyboard focus to the directory when a read retry removes the alert", async () => {
    readDirectory.mockRejectedValueOnce(new DemoStorageError("failed"));
    const user = openDirectory();
    const retry = within(await screen.findByRole("alert")).getByRole("button", { name: "Reintentar" });

    retry.focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("link", { name: business.name })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Negocios", level: 1 })).toHaveFocus();
  });

  it.each([false, true])("puts the OCR sign-in gate in demo Products (explicit market: %s)", async explicitMarket => {
    // Load the real Products screen before starting the DOM assertion timeout.
    await import("../../../../../modules/business/pages/BusinessDetail/components/ProductsTab/DemoProductsTab");
    vi.mocked(readDemoBusinessSummary).mockResolvedValueOnce(business);
    const root = explicitMarket ? "/demo/market" : "/business";
    ({ unmount } = render(
      <MemoryRouter initialEntries={[`${root}/demo-${business.id}?section=products`]}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path={`${root}/:id`} element={
              <DemoBusinessPage loginState={{ demoReturnPath: "/business" }} explicitMarket={explicitMarket} />
            } />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    ));
    const gate = await screen.findByRole("link", { name: "Iniciar sesión",
      description: "El reconocimiento de facturas con IA requiere iniciar sesión." });
    expect(gate).toHaveAttribute("href", "/login");
    expect(screen.queryByTestId("invoice-file-input")).not.toBeInTheDocument();
  });

  it("links to sign-in from the square invoice OCR panel in the business demo", async () => {
    await import("../../../../../modules/business/pages/BusinessDetail/components/InvoicesTab");
    vi.mocked(readDemoBusinessSummary).mockResolvedValueOnce(business);
    ({ unmount } = render(
      <MemoryRouter initialEntries={[`/business/demo-${business.id}?section=invoices`]}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/business/:id" element={
              <DemoBusinessPage loginState={{ demoReturnPath: "/business" }} />
            } />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    ));

    const gate = await screen.findByRole("link", { name: "Iniciar sesión",
      description: "El reconocimiento de facturas con IA requiere iniciar sesión." });
    expect(gate).toHaveAttribute("href", "/login");
    expect(getComputedStyle(gate.closest(".MuiPaper-root")!).borderRadius).toBe("0px");
    expect(getComputedStyle(gate).borderRadius).toBe("0px");
  });
});
