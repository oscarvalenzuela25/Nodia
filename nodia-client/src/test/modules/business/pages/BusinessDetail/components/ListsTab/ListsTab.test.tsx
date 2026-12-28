import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import ListsTab from "../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/ListsTab";
import * as transport from "../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/infrastructure/services";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("../../../../../../../modules/business/pages/BusinessDetail/components/ListsTab/infrastructure/services", async importOriginal => ({
  ...await importOriginal<typeof transport>(),
  readLists: vi.fn(),
  readList: vi.fn(),
}));

describe("shopping lists pagination", () => {
  let client: QueryClient;

  function openCatalog(businessId: string) {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <ListsTab businessId={businessId} actorId="actor" sessionVersion={useAuthStore.getState().sessionVersion} />
      </QueryClientProvider>,
    );
  }

  afterEach(async () => {
    cleanup();
    await client?.cancelQueries();
    client?.clear();
    vi.unstubAllGlobals();
  });

  it("keeps the search outside the table and the pagination visible for a confirmed empty result", async () => {
    useAuthStore.getState().login({
      token: "synthetic-test-token",
      expiresAt: Date.now() + 60_000,
      user: { id: "actor", name: "Actor" },
    });
    const businessId = "22e62222-2dfa-4403-8092-36d899571f1d";
    vi.mocked(transport.readLists).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, total_pages: 0 },
    });
    openCatalog(businessId);

    const table = await screen.findByRole("table", { name: "Listas" });
    const search = screen.getByRole("textbox", { name: "Buscar por nombre de la lista" });
    expect(screen.getByRole("group", { name: "Listas" })).toContainElement(search);
    expect(screen.getByRole("region", { name: "Tabla de listas" })).not.toContainElement(search);
    expect(screen.getByRole("heading", { name: "Listas", level: 2 })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Nombre de la lista" })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: "Acciones" })).toHaveClass("MuiTableCell-alignCenter");
    expect(within(table).getByText("Todavía no hay listas de compra.")).toBeVisible();
    expect(screen.getByText("0–0 de 0")).toBeVisible();
    expect(screen.getByRole("button", { name: "Ir a la página siguiente" })).toBeDisabled();

    await userEvent.setup().type(search, "Huerto");
    await waitFor(() => {
      expect(transport.readLists).toHaveBeenLastCalledWith(
        businessId,
        { page: 1, limit: 20, search: "Huerto" },
        expect.any(AbortSignal),
      );
    });
    expect(within(table).getByText("No se encontraron listas para esta búsqueda.")).toBeVisible();
  });

  it("keeps checklist visible and deactivation last in the keyboard menu", async () => {
    useAuthStore.getState().login({
      token: "synthetic-test-token",
      expiresAt: Date.now() + 60_000,
      user: { id: "actor", name: "Actor" },
    });
    vi.mocked(transport.readLists).mockResolvedValue({
      items: [{ id: "1d0acdf0-ad2b-4e3d-a04b-c4896fbd9d50", version: 1, is_active: true, name: "Compras", item_count: 1 }],
      pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });
    openCatalog("22e62222-2dfa-4403-8092-36d899571f1d");

    const user = userEvent.setup();
    (await screen.findByRole("button", { name: "Lista de compra · Compras" })).focus();
    await user.tab();
    const actions = screen.getByRole("button", { name: "Acciones · Compras" });
    expect(actions).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: "Editar lista" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Copiar lista" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Desactivar lista" })).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(actions).toHaveFocus());
  });

  it("returns focus to the same list's checklist when the responsive row changes while it is open", async () => {
    useAuthStore.getState().login({
      token: "synthetic-test-token",
      expiresAt: Date.now() + 60_000,
      user: { id: "actor", name: "Actor" },
    });
    const summary = { id: "1d0acdf0-ad2b-4e3d-a04b-c4896fbd9d50", version: 1, is_active: true, name: "Compras", item_count: 0 };
    vi.mocked(transport.readLists).mockResolvedValue({
      items: [summary], pagination: { page: 1, limit: 20, total: 1, total_pages: 1 },
    });
    vi.mocked(transport.readList).mockResolvedValue({ ...summary, items: [] });

    let mobile = false;
    const changes = new EventTarget();
    vi.stubGlobal("matchMedia", (query: string) => ({
      media: query,
      get matches() { return mobile && query.includes("max-width"); },
      addEventListener: changes.addEventListener.bind(changes),
      removeEventListener: changes.removeEventListener.bind(changes),
    }));

    openCatalog("22e62222-2dfa-4403-8092-36d899571f1d");
    const user = userEvent.setup();
    const label = { name: "Lista de compra · Compras" };
    const original = await screen.findByRole("button", label);
    await user.click(original);
    await screen.findByRole("dialog");
    act(() => {
      mobile = true;
      changes.dispatchEvent(new Event("change"));
    });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const replacement = screen.getByRole("button", label);
    expect(replacement).not.toBe(original);
    await waitFor(() => expect(replacement).toHaveFocus());
  });
});
