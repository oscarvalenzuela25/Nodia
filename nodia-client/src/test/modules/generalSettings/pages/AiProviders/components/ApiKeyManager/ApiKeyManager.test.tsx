import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import { sileo } from "sileo";
import ApiKeyManager from "../../../../../../../modules/generalSettings/pages/AiProviders/components/ApiKeyManager";
import * as services from "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/services";
import type { AiApiKeyEntity } from "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/types";

vi.mock(
  "../../../../../../../modules/generalSettings/pages/AiProviders/infrastructure/services",
  () => ({
    getAiApiKeys: vi.fn(),
    createAiApiKey: vi.fn(),
    updateAiApiKey: vi.fn(),
    deleteAiApiKey: vi.fn(),
  }),
);
vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));
const key: AiApiKeyEntity = {
  id: "key-7",
  provider_id: "instance-42",
  label: "Work API",
  display_hint: "...test",
  is_selected: true,
  is_active: true,
  sort_order: 0,
  health_state: "untested",
  created_at: "",
  updated_at: "",
};
let rows: AiApiKeyEntity[];
const clients = new Set<QueryClient>();
const mount = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  clients.add(client);
  const view = (providerId: string) => <QueryClientProvider client={client}><ApiKeyManager providerId={providerId} /></QueryClientProvider>;
  const rendered = render(view("instance-42"));
  return { ...rendered, switchProvider: (provider: string) => rendered.rerender(view(provider)) };
};

describe("API key management", () => {
  afterEach(async () => {
    cleanup();
    await Promise.all([...clients].map(async client => {
      await client.cancelQueries();
      client.clear();
    }));
    clients.clear();
    vi.restoreAllMocks();
  });
  const mobile = () =>
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: query.includes("599.95"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  beforeEach(() => {
    vi.resetAllMocks();
    rows = [];
    vi.mocked(services.getAiApiKeys).mockImplementation(async () => ({
      data: rows,
      meta: { page: 1, limit: 10, total_items: rows.length, total_pages: 1 },
    }));
    vi.mocked(services.createAiApiKey).mockImplementation(async () => {
      rows = [key];
      return key;
    });
    vi.mocked(services.updateAiApiKey).mockResolvedValue(key);
    vi.mocked(services.deleteAiApiKey).mockImplementation(async () => {
      rows = [];
    });
  });
  it("creates an encrypted-server credential by instance and clears its input after success", async () => {
    const user = userEvent.setup();
    mount();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Agregar API key" }),
      ).toBeEnabled(),
    );
    expect(services.getAiApiKeys).toHaveBeenCalledWith(
      expect.objectContaining({
        includes: false,
        q: { provider_id_eq: "instance-42" },
      }),
    );
    await user.click(screen.getByRole("button", { name: "Agregar API key" }));
    await user.type(
      screen.getByRole("textbox", { name: /Etiqueta/ }),
      "Work API",
    );
    await user.type(
      within(screen.getByRole("dialog", { name: "Agregar API key" })).getByLabelText(/^API key/),
      "synthetic-only-test-secret",
    );
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(services.createAiApiKey).toHaveBeenCalledWith(
      expect.objectContaining({
        provider_id: "instance-42",
        secret: "synthetic-only-test-secret",
        is_selected: true,
      }),
    );
    expect(
      screen.queryByText("synthetic-only-test-secret"),
    ).not.toBeInTheDocument();
    expect(sileo.success).toHaveBeenCalledOnce();
  });
  it("keeps modal, label and secret intact when the server rejects saving", async () => {
    const user = userEvent.setup();
    vi.mocked(services.createAiApiKey).mockRejectedValue(
      new AxiosError("Network error"),
    );
    mount();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Agregar API key" }),
      ).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "Agregar API key" }));
    await user.type(
      screen.getByRole("textbox", { name: /Etiqueta/ }),
      "Retry API",
    );
    await user.type(
      within(screen.getByRole("dialog", { name: "Agregar API key" })).getByLabelText(/^API key/),
      "synthetic-retry-secret",
    );
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(sileo.error).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Etiqueta/ })).toHaveValue(
      "Retry API",
    );
    expect(within(screen.getByRole("dialog", { name: "Agregar API key" })).getByLabelText(/^API key/)).toHaveValue(
      "synthetic-retry-secret",
    );
  });
  it("requires confirmation for deletion, updates the list and shows the empty state", async () => {
    rows = [key];
    const user = userEvent.setup();
    mount();
    await screen.findByText("Work API");
    await user.click(screen.getByRole("button", { name: "Eliminar clave: Work API" }));
    expect(services.deleteAiApiKey).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /Confirmar/,
      }),
    );
    await waitFor(() =>
      expect(services.deleteAiApiKey).toHaveBeenCalledWith("key-7"),
    );
    await waitFor(() =>
      expect(screen.getByText(/No hay claves registradas/)).toBeInTheDocument(),
    );
    expect(sileo.success).toHaveBeenCalledOnce();
  });
  it("keeps a sole selected key on and disabled and uses an icon deletion action", async () => {
    rows = [key];
    mount();
    const selection = await screen.findByRole("switch", {
      name: "Seleccionar clave: Work API",
    });
    expect(selection).toBeChecked();
    expect(selection).toBeDisabled();
    const deletion = screen.getByRole("button", { name: "Eliminar clave: Work API" });
    expect(
      within(deletion).getByTestId("DeleteOutlinedIcon"),
    ).toBeInTheDocument();
  });
  it("selects another key with a switch and reflects exclusive selection from the server", async () => {
    rows = [
      key,
      { ...key, id: "key-8", label: "Second API", is_selected: false },
    ];
    vi.mocked(services.updateAiApiKey).mockImplementation(
      async (id, payload) => {
        rows = rows.map((row) => ({
          ...row,
          is_selected: payload.is_selected === true && row.id === id,
        }));
        return rows.find((row) => row.id === id)!;
      },
    );
    const user = userEvent.setup();
    mount();
    await user.click(
      await screen.findByRole("switch", {
        name: "Seleccionar clave: Second API",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("switch", { name: "Seleccionar clave: Second API" }),
      ).toBeChecked(),
    );
    expect(
      screen.getByRole("switch", { name: "Seleccionar clave: Work API" }),
    ).not.toBeChecked();
    expect(services.updateAiApiKey).toHaveBeenCalledWith("key-8", {
      is_selected: true,
    });
    expect(sileo.success).toHaveBeenCalledOnce();
  });
  it("uses mobile cards with masked keys, inactive selection disabled and confirmation retained on delete failure", async () => {
    mobile();
    rows = [
      key,
      {
        ...key,
        id: "key-8",
        label: "Inactive key with a long descriptive label",
        is_active: false,
        is_selected: false,
      },
    ];
    vi.mocked(services.deleteAiApiKey).mockRejectedValueOnce(
      new AxiosError("Network error"),
    );
    const user = userEvent.setup();
    mount();
    const card = await screen.findByRole("article", { name: "Work API" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(card).getByText("...test")).toBeInTheDocument();
    expect(
      screen.getByRole("switch", {
        name: "Seleccionar clave: Inactive key with a long descriptive label",
      }),
    ).toBeDisabled();
    await user.click(
      within(card).getByRole("button", { name: "Eliminar clave: Work API" }),
    );
    expect(services.deleteAiApiKey).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /Confirmar/,
      }),
    );
    await waitFor(() => expect(sileo.error).toHaveBeenCalledOnce());
    expect(screen.getByRole("dialog")).toHaveTextContent("Work API");
    expect(card).toBeInTheDocument();
    vi.mocked(services.deleteAiApiKey).mockImplementation(async () => {
      rows = rows.filter((row) => row.id !== key.id);
    });
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: /Confirmar/,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("article", { name: "Work API" }),
    ).not.toBeInTheDocument();
    expect(services.deleteAiApiKey).toHaveBeenLastCalledWith("key-7");
  });
  it("paginates mobile keys on the server without a query for each card", async () => {
    mobile();
    rows = Array.from({ length: 12 }, (_, i) => ({
      ...key,
      id: String(i + 1),
      label: "Key " + (i + 1),
    }));
    vi.mocked(services.getAiApiKeys).mockImplementation(
      async ({ page, limit }) => ({
        data: rows.slice((page - 1) * limit, page * limit),
        meta: { page, limit, total_items: 12, total_pages: 2 },
      }),
    );
    const user = userEvent.setup();
    mount();
    await screen.findByRole("article", { name: "Key 1" });
    expect(screen.getAllByRole("article")).toHaveLength(10);
    expect(services.getAiApiKeys).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    await screen.findByRole("article", { name: "Key 11" });
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(services.getAiApiKeys).toHaveBeenLastCalledWith(
      expect.objectContaining({
        page: 2,
        q: { provider_id_eq: "instance-42" },
      }),
    );
  });

  it("redacts a reflected secret from visible errors and keeps the protected draft for retry", async () => {
    const temporary = crypto.randomUUID();
    const rejection = Object.assign(new AxiosError("Fixture rejection"), {
      response: { data: { message: ["Unexpected echo " + temporary] } },
    });
    vi.mocked(services.createAiApiKey).mockRejectedValueOnce(rejection);
    const user = userEvent.setup();
    mount();
    const add = await screen.findByRole("button", { name: "Agregar API key" });
    await waitFor(() => expect(add).toBeEnabled());
    await user.click(add);
    const dialog = screen.getByRole("dialog", { name: "Agregar API key" });
    await user.type(within(dialog).getByRole("textbox", { name: /Etiqueta/ }), "Safe label");
    const password = within(dialog).getByLabelText<HTMLInputElement>(/^API key/);
    await user.type(password, temporary);
    const save = within(dialog).getByRole("button", { name: "Guardar" });
    await user.click(save);

    await waitFor(() => expect(sileo.error).toHaveBeenCalledOnce());
    expect(password.type).toBe("password");
    expect(password.value === temporary).toBe(true);
    expect(document.body.textContent?.includes(temporary)).toBe(false);
    expect(JSON.stringify(vi.mocked(sileo.error).mock.calls).includes(temporary)).toBe(false);
    await waitFor(() => expect(save).toHaveFocus());
    await user.keyboard("{Enter}");
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await waitFor(() => expect(add).toHaveFocus());
  });

  it("keeps pagination out of initial loading and retains rows during a page read", async () => {
    mobile();
    let resolvePage: () => void = () => {};
    const fixture = Array.from({ length: 11 }, (_, i) => ({ ...key, id: String(i + 1), label: "Key " + (i + 1) }));
    vi.mocked(services.getAiApiKeys).mockImplementation(async ({ page, limit }) => {
      await new Promise<void>(resolve => { resolvePage = resolve; });
      return { data: fixture.slice((page - 1) * limit, page * limit), meta: { page, limit, total_items: 11, total_pages: 2 } };
    });
    const user = userEvent.setup();
    mount();
    expect(screen.queryByRole("button", { name: "Página siguiente" })).not.toBeInTheDocument();
    await act(async () => { resolvePage(); });
    const leftBehind = await screen.findByRole("article", { name: "Key 1" });
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(leftBehind).toBeVisible();
    expect(within(leftBehind).getByRole("button", { name: "Eliminar clave: Key 1" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Actualizando claves API" })).toBeVisible();
    await act(async () => { resolvePage(); });
    expect(await screen.findByRole("article", { name: "Key 11" })).toBeVisible();
    expect(leftBehind).not.toBeInTheDocument();
  });

  it("returns the focus to a canceling row and to the heading after removing the final row of a page", async () => {
    let fixture = Array.from({ length: 11 }, (_, i) => ({ ...key, id: String(i + 1), label: "Key " + (i + 1) }));
    vi.mocked(services.getAiApiKeys).mockImplementation(async ({ page, limit }) => ({
      data: fixture.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total_items: fixture.length, total_pages: Math.ceil(fixture.length / limit) },
    }));
    vi.mocked(services.deleteAiApiKey).mockImplementation(async id => {
      fixture = fixture.filter(row => row.id !== id);
    });
    const user = userEvent.setup();
    mount();
    await screen.findByText("Key 1");
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    const remove = await screen.findByRole("button", { name: "Eliminar clave: Key 11" });
    await user.click(remove);
    const confirmation = screen.getByRole("dialog", { name: "Eliminar clave" });
    await waitFor(() => expect(within(confirmation).getByRole("button", { name: "Cancelar" })).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(remove).toHaveFocus());
    expect(services.deleteAiApiKey).not.toHaveBeenCalled();

    await user.click(remove);
    await user.click(within(confirmation).getByRole("button", { name: "Confirmar" }));
    await screen.findByText("Key 1");
    await waitFor(() => expect(confirmation).not.toBeInTheDocument());
    expect(services.deleteAiApiKey).toHaveBeenCalledWith("11");
    expect(screen.getByRole("button", { name: "Página anterior" })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("heading", { name: "API keys" })).toHaveFocus());
  });

  it("offers a keyboard retry for a list error without showing a provisional empty state", async () => {
    vi.mocked(services.getAiApiKeys).mockRejectedValueOnce(new AxiosError("Fixture outage"));
    const user = userEvent.setup();
    mount();
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    expect(screen.queryByText(/No hay claves registradas/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Página siguiente" })).not.toBeInTheDocument();
    retry.focus();
    await user.keyboard("{Enter}");
    await screen.findByText(/No hay claves registradas/);
    await waitFor(() => expect(screen.getByRole("heading", { name: "API keys" })).toHaveFocus());
  });

  it("never uses the previous instance's key metadata as placeholder data", async () => {
    let complete: () => void = () => {};
    vi.mocked(services.getAiApiKeys).mockImplementation(async ({ q }) => {
      if (q?.provider_id_eq === "instance-42") {
        return { data: [key], meta: { page: 1, limit: 10, total_items: 1, total_pages: 1 } };
      }
      await new Promise<void>(resolve => { complete = resolve; });
      return { data: [], meta: { page: 1, limit: 10, total_items: 0, total_pages: 0 } };
    });
    const view = mount();
    await screen.findByText(key.label);
    view.switchProvider("instance-next");
    expect(screen.queryByText(key.label)).not.toBeInTheDocument();
    await act(async () => { complete(); });
    expect(await screen.findByText(/No hay claves registradas/)).toBeVisible();
  });
});
