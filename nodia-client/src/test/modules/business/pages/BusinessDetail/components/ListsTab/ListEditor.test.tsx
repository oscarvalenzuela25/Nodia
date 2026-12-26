import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListEditor from "../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/ListEditor";
import * as transport from "../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/infrastructure/services";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/infrastructure/services", async importOriginal => ({
  ...await importOriginal<typeof transport>(),
  readList: vi.fn(),
  readListCatalog: vi.fn(),
  updateList: vi.fn(),
}));

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

const businessId = "22e62222-2dfa-4403-8092-36d899571f1d";
const detail: transport.ShoppingListDetail = {
  id: "1d0acdf0-ad2b-4e3d-a04b-c4896fbd9d50",
  name: "Compras",
  version: 1,
  is_active: true,
  item_count: 2,
  items: [
    { id: "d71bb278-b837-4419-beaf-6bfba8d06b6f", product_id: "20", name: "Arroz",
      available: true, position: 0, checked: false, check_version: 1, quantity: "1" },
    { id: "6fe0c320-1baa-4db7-ac59-b529152fdb21", product_id: "21", name: "Avena",
      available: true, position: 1, checked: false, check_version: 1, quantity: "2.25" },
  ],
};

describe("Market list editor focus", () => {
  let client: QueryClient;
  let unmount: (() => void) | undefined;

  beforeEach(() => {
    vi.resetAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    useAuthStore.getState().login({
      token: "synthetic-test-token",
      expiresAt: Date.now() + 60_000,
      user: { id: "actor", name: "Actor" },
    });
    vi.mocked(transport.readList).mockResolvedValue(detail);
    vi.mocked(transport.readListCatalog).mockResolvedValue({ data: [], meta: { page: 1, total_pages: 0 } });
  });

  afterEach(async () => {
    unmount?.();
    unmount = undefined;
    await client.cancelQueries();
    client.clear();
  });

  function openEditor() {
    const scope = { businessId, actorId: "actor", sessionVersion: useAuthStore.getState().sessionVersion };
    const close = vi.fn();
    ({ unmount } = render(<QueryClientProvider client={client}>
      <ListEditor scope={scope} selected={detail} onClose={close} />
    </QueryClientProvider>));
    return close;
  }

  it("focuses the invalid quantity and keeps the next row reachable after confirmation", async () => {
    openEditor();
    const user = userEvent.setup();
    const rice = await screen.findByRole("textbox", { name: "Cantidad", description: "Arroz" });
    const oats = screen.getByRole("textbox", { name: "Cantidad", description: "Avena" });
    const remove = screen.getByRole("button", { name: "Quitar Arroz" });

    await user.clear(rice);
    await user.type(rice, "0");
    await user.click(screen.getByRole("button", { name: "Guardar lista" }));
    await waitFor(() => expect(rice).toHaveFocus());
    expect(rice).toHaveAccessibleDescription(/Arroz.*cantidad positiva/);
    expect(transport.updateList).not.toHaveBeenCalled();

    await user.click(remove);
    const confirmation = screen.getByRole("dialog", { name: "Quitar producto" });
    expect(within(confirmation).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(remove).toHaveFocus());
    expect(rice).toBeVisible();

    await user.click(remove);
    await user.click(within(screen.getByRole("dialog", { name: "Quitar producto" })).getByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(oats).toHaveFocus());
    expect(rice).not.toBeInTheDocument();
    expect(oats).toHaveValue("2.25");
  });

  it("retains the draft and returns focus when dismissing a replacement after a conflict", async () => {
    vi.mocked(transport.readList).mockResolvedValueOnce(detail).mockResolvedValueOnce({ ...detail, version: 2 });
    vi.mocked(transport.updateList).mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 409, data: { message: "business:shopping_list_version_conflict" } },
    });
    const close = openEditor();
    const user = userEvent.setup();
    const rice = await screen.findByRole("textbox", { name: "Cantidad", description: "Arroz" });

    await user.clear(rice);
    await user.type(rice, "2,5");
    await user.click(screen.getByRole("button", { name: "Guardar lista" }));
    const load = await screen.findByRole("button", { name: "Cargar versión vigente" });
    expect(load).toHaveFocus();
    expect(screen.getByRole("button", { name: "Guardar lista" })).toBeDisabled();
    await user.click(load);
    const confirmation = await screen.findByRole("dialog", { name: "¿Cargar la versión vigente?" });
    expect(within(confirmation).getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(load).toHaveFocus());
    expect(rice).toHaveValue("2,5");
    expect(transport.updateList).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
  });
});
