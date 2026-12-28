import { createTheme, ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import EcommerceTab from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/EcommerceTab";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));
afterEach(() => vi.restoreAllMocks());

const businessId = "2719e615-9451-42e1-bce7-3d396973fc4a";
const storeId = "a5b1aa06-305d-4ff7-9f41-ce4a24af7939";
const actorId = "user-ecommerce";
const store = {
  id: storeId, businessId, displayName: "Almacén Naranjo",
  state: "draft", version: "1", defaultLocale: "es-CL", baseCurrency: "CLP", timeZone: "America/Santiago",
  templateKey: "standard", templateVersion: 1, capabilities: ["store:read", "content:publish", "staff:manage"],
  hasPublication: false, canonicalHostname: null,
};
const draft = {
  businessId, storeId, version: "1", templateKey: "standard", templateVersion: 1, updatedAt: "2026-12-10T19:00:00.000Z",
  sections: {
    home: { title: "Bienvenida", text: "" }, products: { title: "Catálogo", text: "" },
    about: { enabled: false, title: "", text: "" },
    contact: { enabled: false, title: "", text: "", address: "", hours: "", email: "", phone: "" },
    faq: { enabled: false, title: "", items: [] },
  },
};

it("refreshes the store and categories on returning to Ecommerce with recent data", async () => {
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" },
  });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  let displayName = store.displayName;
  let categoryName = "Bebidas";
  vi.spyOn(mainInstance, "get").mockImplementation(async url => {
    if (url.endsWith("/stores")) return { data: { store: { ...store, displayName } } };
    if (url.endsWith("/categories")) return { data: {
      items: [{
        id: "35f49738-ac1c-434d-9114-b8f60c3f2a53", businessId, storeId, name: categoryName,
        slug: "bebidas", isActive: true, version: "1", hasAssignments: false,
      }],
      nextCursor: null,
    } };
    throw new Error(`Unexpected Ecommerce read: ${url}`);
  });
  const route = `/business/${businessId}?section=ecommerce&ecommerceView=categories`;
  const client = new QueryClient();
  const router = createMemoryRouter([
    { path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls /> },
    { path: "/", element: <h1>Inicio</h1> },
  ], { initialEntries: [route] });
  const view = render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);

  try {
    expect(await screen.findByRole("heading", { name: "Bebidas" })).toBeVisible();
    expect(screen.getByText(store.displayName)).toBeVisible();
    await act(() => router.navigate("/"));
    displayName = "Almacén actualizado";
    categoryName = "Bebidas actualizadas";
    await act(() => router.navigate(route));
    expect(await screen.findByText(displayName)).toBeVisible();
    expect(await screen.findByRole("heading", { name: categoryName })).toBeVisible();
  } finally {
    view.unmount();
    router.dispose();
    await client.cancelQueries();
    client.clear();
    useAuthStore.getState().logout();
  }
});

it("opens the overview first, persists subviews in the URL and preserves a branding draft until saving", async () => {
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  const get = vi.spyOn(mainInstance, "get").mockImplementation(async url => {
    if (url.endsWith("/stores") || url.endsWith(storeId)) return { data: { store } };
    if (url.endsWith("/content")) return { data: { draft } };
    if (url.endsWith("/brand-images")) return { data: { items: [], nextCursor: null } };
    throw new Error("Unexpected Ecommerce read");
  });
  const save = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => ({
    data: { requestKey: config.headers?.["Idempotency-Key"],
      draft: { ...draft, version: "2", appearance: { background: "#fff5dd", accent: "#424037", logoId: null, heroId: null } } },
  }));
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls />,
  }], { initialEntries: [`/business/${businessId}?section=ecommerce`] });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  const edit = await screen.findByRole("button", { name: "Editar contenido" });
  expect(screen.getByRole("tab", { name: "Inicio" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("button", { name: "Activar tienda" })).toBeDisabled();
  expect(get).not.toHaveBeenCalledWith(expect.stringContaining("/content"), expect.anything());

  await user.click(edit);
  expect(router.state.location.search).toContain("ecommerceView=content");
  const background = await screen.findByRole("textbox", { name: "Color de fondo" });
  await waitFor(() => expect(background).toBeEnabled());
  await user.clear(background);
  await user.type(background, "#fff5dd");
  await user.click(screen.getByRole("tab", { name: "Inicio" }));
  expect(router.state.location.search).toContain("ecommerceView=overview");
  await user.click(screen.getByRole("tab", { name: "Contenido" }));
  expect(screen.getByRole("textbox", { name: "Color de fondo" })).toHaveValue("#fff5dd");
  expect(get).not.toHaveBeenCalledWith(expect.stringContaining("/brand-images"), expect.anything());
  const picker = screen.getByRole("button", { name: "Elegir logo" });
  await waitFor(() => expect(picker).toBeEnabled());
  await user.click(picker);
  const modal = within(await screen.findByRole("dialog", { name: "Imágenes publicadas de la tienda" }));
  expect(await modal.findByText("Esta tienda todavía no tiene imágenes de fichas publicadas.")).toBeVisible();
  await user.click(modal.getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(picker).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Guardar borrador" }));

  expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    method: "PUT",
    data: {
      businessId, expectedVersion: "1", sections: draft.sections,
      appearance: { background: "#fff5dd", accent: "#424037", logoId: null, heroId: null },
    },
  }));
  expect(await screen.findByText(/Revisión 2 · Guardado/)).toBeVisible();
});

it("activates the reference draft and retains its selection and editor through a failed deactivate and retry", async () => {
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  const referenceDetails = { ...store, capabilities: [...store.capabilities, "store:manage"] };
  let reference = { active: false, version: "1" };
  const get = vi.spyOn(mainInstance, "get").mockImplementation(async url => {
    if (url.endsWith("/stores")) return { data: { store: reference.version === "1" ? null : store, reference } };
    if (url.endsWith(storeId)) return { data: { store: referenceDetails } };
    if (url.endsWith("/content")) return { data: { draft } };
    throw new Error("Unexpected Ecommerce read");
  });
  const write = vi.spyOn(mainInstance, "request")
    .mockImplementationOnce(async config => {
      reference = { active: true, version: "2" };
      return { data: { requestKey: config.headers?.["Idempotency-Key"], store, draft, reference } };
    })
    .mockRejectedValueOnce(new Error("No response"))
    .mockImplementationOnce(async config => {
      reference = { active: false, version: "3" };
      return { data: { requestKey: config.headers?.["Idempotency-Key"], reference } };
    })
    .mockImplementationOnce(async config => {
      reference = { active: true, version: "4" };
      return { data: { requestKey: config.headers?.["Idempotency-Key"], reference } };
    });
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls />,
  }], { initialEntries: ["/business/" + businessId + "?section=ecommerce&ecommerceView=domains"] });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);

  await user.click(await screen.findByRole("button", { name: "Activar Ecommerce" }));
  const setup = within(await screen.findByRole("dialog", { name: "Activar Ecommerce" }));
  await user.type(setup.getByRole("textbox", { name: /idioma de la tienda/i }), "es-CL");
  await user.type(setup.getByRole("textbox", { name: /moneda/i }), "CLP");
  await user.type(setup.getByRole("textbox", { name: /zona horaria/i }), "America/Santiago");
  await user.click(setup.getByRole("button", { name: "Activar Ecommerce" }));

  expect(await screen.findByText("Ecommerce activado")).toBeVisible();
  expect(screen.getByText("Compras deshabilitadas")).toBeVisible();
  expect(screen.getByRole("tab", { name: "Inicio" })).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByRole("tab", { name: "Dominios" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Activar tienda" })).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalledWith(expect.stringMatching(/\/domains$/), expect.anything());
  expect(write).toHaveBeenNthCalledWith(1, expect.objectContaining({
    method: "POST", url: expect.stringMatching(/\/ecommerce\/stores$/),
    data: { businessId, displayName: store.displayName, defaultLocale: "es-CL", baseCurrency: "CLP",
      timeZone: "America/Santiago", templateKey: "standard" },
  }));

  await user.click(await screen.findByRole("button", { name: "Editar contenido" }));
  const background = await screen.findByRole("textbox", { name: "Color de fondo" });
  await waitFor(() => expect(background).toBeEnabled());
  await user.clear(background);
  await user.type(background, "#fff5dd");

  await user.click(screen.getByRole("button", { name: "Desactivar Ecommerce" }));
  const dialog = within(await screen.findByRole("dialog", { name: "Desactivar Ecommerce" }));
  await user.click(dialog.getByRole("button", { name: "Desactivar Ecommerce" }));
  const retry = await dialog.findByRole("button", { name: /recuperar/i });
  expect(screen.getByText("Ecommerce activado")).toBeInTheDocument();
  await user.click(retry);

  expect(await screen.findByText("Ecommerce desactivado")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Color de fondo" })).toHaveValue("#fff5dd");
  expect(write.mock.calls[2]?.[0]).toEqual(write.mock.calls[1]?.[0]);
  expect(write).toHaveBeenNthCalledWith(2, expect.objectContaining({
    method: "PUT",
    data: { businessId, active: false, expectedVersion: "2" },
    headers: { "Idempotency-Key": expect.any(String) },
  }));

  const reactivate = screen.getByRole("button", { name: "Activar Ecommerce" });
  await waitFor(() => expect(reactivate).toBeEnabled());
  await user.click(reactivate);
  const activate = within(await screen.findByRole("dialog", { name: "Activar Ecommerce" }));
  await user.click(activate.getByRole("button", { name: "Activar Ecommerce" }));
  expect(await screen.findByText("Ecommerce activado")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Color de fondo" })).toHaveValue("#fff5dd");
  expect(write).toHaveBeenNthCalledWith(4, expect.objectContaining({
    method: "PUT", data: { businessId, active: true, expectedVersion: "3" },
  }));
});

it("reads the current reference before showing a creation receipt that predates deactivation", async () => {
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  let finishRead: (() => void) | undefined;
  const get = vi.spyOn(mainInstance, "get")
    .mockResolvedValueOnce({ data: { store: null, reference: { active: false, version: "1" } } })
    .mockImplementation(async url => {
      if (url.endsWith("/stores")) return new Promise(resolve => {
        finishRead = () => resolve({ data: { store, reference: { active: false, version: "3" } } });
      });
      if (url.endsWith(storeId)) return { data: { store } };
      throw new Error("Unexpected Ecommerce read");
    });
  vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => ({
    data: { requestKey: config.headers?.["Idempotency-Key"], store, draft, reference: { active: true, version: "2" } },
  }));
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls />,
  }], { initialEntries: ["/business/" + businessId + "?section=ecommerce"] });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);

  await user.click(await screen.findByRole("button", { name: "Activar Ecommerce" }));
  const setup = within(await screen.findByRole("dialog", { name: "Activar Ecommerce" }));
  await user.type(setup.getByRole("textbox", { name: /idioma de la tienda/i }), "es-CL");
  await user.type(setup.getByRole("textbox", { name: /moneda/i }), "CLP");
  await user.type(setup.getByRole("textbox", { name: /zona horaria/i }), "America/Santiago");
  await user.click(setup.getByRole("button", { name: "Activar Ecommerce" }));

  await waitFor(() => expect(finishRead).toBeDefined());
  expect(get).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Ecommerce activado")).not.toBeInTheDocument();
  finishRead?.();
  expect(await screen.findByRole("button", { name: "Editar contenido" })).toBeEnabled();
  expect(screen.getByText("Ecommerce desactivado")).toBeVisible();
  expect(screen.getByRole("button", { name: "Activar Ecommerce" })).toBeEnabled();
});

it.each([true, false])("opens catalog imports only for a delegated writer (%s)", async canWrite => {
  // Resolve the real chunk before timing the authorization and activation interactions.
  if (canWrite) await import("../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/CatalogTransferView");
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  const read = vi.spyOn(mainInstance, "get").mockImplementation(async url => {
    if (url.endsWith("/stores") || url.endsWith(storeId)) return { data: { store: {
      ...store, capabilities: ["store:read", canWrite ? "catalog:write" : "catalog:publish"],
    } } };
    if (url.endsWith("/imports")) return { data: { items: [] } };
    throw new Error("Unexpected Ecommerce read");
  });
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls={false} />,
  }], { initialEntries: [`/business/${businessId}?section=ecommerce${canWrite ? "" : "&ecommerceView=transfers"}`] });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  await screen.findByRole("tab", { name: "Publicaciones" });
  expect(screen.queryByRole("tab", { name: "Inventario" })).not.toBeInTheDocument();
  expect(read).not.toHaveBeenCalledWith(expect.stringContaining("/imports"), expect.anything());

  if (canWrite) {
    await user.click(screen.getByRole("tab", { name: "Transferencia de catálogo" }));
    expect(await screen.findByText("Esta tienda aún no tiene importaciones de catálogo.")).toBeVisible();
    expect(read).toHaveBeenCalledWith(expect.stringContaining("/stores/" + storeId + "/imports"),
      expect.objectContaining({ params: { businessId } }));
  } else {
    expect(screen.queryByRole("tab", { name: "Transferencia de catálogo" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Configuración" })).toHaveAttribute("aria-selected", "true");
  }
});

it.each([
  { view: "categories", resource: "categories", initial: "active", label: "Estado de actividad", option: "Inactivo",
    selected: "inactive", chip: "Estado: Inactivo", search: "Buscar categorías", create: "Nueva categoría" },
  { view: "publications", resource: "listings", initial: "draft", label: "Estado de la ficha", option: "Archivada",
    selected: "archived", chip: "Estado: Archivada", search: "Buscar por título o SKU", create: "Nueva ficha" },
])("applies $view filters from the dialog and returns to the first page", async ({
  view, resource, initial, label, option, selected, chip, search, create,
}) => {
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  const reads: Array<{ status: string; cursor?: string }> = [];
  vi.spyOn(mainInstance, "get").mockImplementation(async (url, config) => {
    if (url.endsWith("/stores") || url.endsWith(storeId)) return { data: { store: {
      ...store, capabilities: ["store:read", "catalog:write"],
    } } };
    if (!url.endsWith(`/${resource}`)) throw new Error("Unexpected Ecommerce read");
    const params = config?.params as { status?: unknown; cursor?: unknown } | undefined;
    const status = params?.status;
    if (typeof status !== "string") throw new Error("Expected Ecommerce status filter");
    const cursor = typeof params?.cursor === "string" ? params.cursor : undefined;
    reads.push({ status, cursor });
    return { data: { items: [], nextCursor: cursor || status !== initial ? null : "page-two" } };
  });
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls />,
  }], { initialEntries: [`/business/${businessId}?section=ecommerce&ecommerceView=${view}`] });
  const client = new QueryClient();
  const rendered = render(<ThemeProvider theme={createTheme()}>
    <QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>
  </ThemeProvider>);
  try {
    const filter = await screen.findByRole("button", { name: "Abrir filtros" });
    const searchInput = screen.getByRole("textbox", { name: search });
    const createButton = screen.getByRole("button", { name: create });
    expect(filter.compareDocumentPosition(searchInput) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(searchInput.compareDocumentPosition(createButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(await screen.findByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(filter).toBeEnabled());

    const selectStatus = async () => {
      await user.click(filter);
      const dialog = within(await screen.findByRole("dialog", { name: "Filtrando por" }));
      await user.click(dialog.getByRole("button", { name: label }));
      await user.click(await screen.findByRole("option", { name: option }));
      return dialog;
    };
    let dialog = await selectStatus();
    expect(reads.at(-1)).toEqual({ status: initial, cursor: "page-two" });
    await user.click(dialog.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(filter).toHaveFocus());
    expect(screen.queryByText(chip)).not.toBeInTheDocument();

    dialog = await selectStatus();
    await user.click(dialog.getByRole("button", { name: "Filtrar" }));
    await waitFor(() => expect(reads.at(-1)).toEqual({ status: selected, cursor: undefined }));
    expect(screen.getByText(chip)).toBeVisible();
    await waitFor(() => expect(filter).toHaveFocus());
  } finally {
    rendered.unmount();
    await client.cancelQueries();
    client.clear();
    router.dispose();
  }
});

it("guards a direct inventory link and drops private balances on grant revocation", async () => {
  await import("../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/InventoryView");
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  let granted = true;
  vi.spyOn(mainInstance, "get").mockImplementation(async url => {
    if (url.endsWith("/stores") || url.endsWith(storeId)) return { data: { store: {
      ...store, capabilities: ["store:read", "inventory:read"],
    } } };
    if (!url.endsWith("/inventory")) throw new Error("Unexpected Ecommerce read");
    if (!granted) throw { isAxiosError: true, response: { status: 403 } };
    return { data: {
      businessId, storeId, observedAt: "2026-12-12T18:21:00.000Z", nextCursor: null,
      items: [{
        productId: "7", variantId: "caebd265-1a6f-4c7b-bc48-a9505b6ae04d", name: "Lentejas", code: null,
        measurementUnit: "kg", locationId: "86e32c07-ec83-4265-ada8-d45cc782e14c",
        recordedBalanceMillis: "1250", heldMillis: "1000", availableMillis: "250",
        isSellable: false, reasonCode: "INSUFFICIENT",
      }],
    } };
  });
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls={false} />,
  }], { initialEntries: [`/business/${businessId}?section=ecommerce&ecommerceView=inventory`] });
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  expect(await screen.findByText("Lentejas")).toBeVisible();
  expect(screen.queryByRole("link", { name: /Abrir producto/ })).not.toBeInTheDocument();
  granted = false;
  await user.click(screen.getByRole("button", { name: "Actualizar" }));
  await waitFor(() => expect(screen.queryByText("Lentejas")).not.toBeInTheDocument());
  expect(screen.getByRole("alert")).toBeVisible();
});

it.each([true, false])("guards a direct delivery link by the store management grant (%s)", async manage => {
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  const read = vi.spyOn(mainInstance, "get").mockImplementation(async url => {
    if (url.endsWith("/stores") || url.endsWith(storeId)) return { data: { store: {
      ...store, capabilities: manage ? ["store:read", "store:manage"] : ["store:read", "inventory:read"],
    } } };
    if (manage && url.endsWith("/delivery-config")) {
      return { data: { draft: null, version: "0", publishedRevisionId: null } };
    }
    if (manage && url.endsWith("/delivery-config/locations")) return { data: { items: [] } };
    throw new Error("Unexpected Ecommerce read");
  });
  const router = createMemoryRouter([{
    path: "/business/:id", element: <EcommerceTab {...scope} businessName={store.displayName} ownerControls={false} />,
  }], { initialEntries: [`/business/${businessId}?section=ecommerce&ecommerceView=delivery`] });
  const client = new QueryClient();
  const rendered = render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  try {
    if (manage) {
      expect(await screen.findByRole("tab", { name: "Entrega" })).toHaveAttribute("aria-selected", "true");
      await waitFor(() => expect(read).toHaveBeenCalledWith(expect.stringMatching(/\/delivery-config$/),
        expect.objectContaining({ params: { businessId } })));
    } else {
      expect(await screen.findByRole("tab", { name: "Configuración" })).toHaveAttribute("aria-selected", "true");
      expect(screen.queryByRole("tab", { name: "Entrega" })).not.toBeInTheDocument();
      expect(read).not.toHaveBeenCalledWith(expect.stringContaining("/delivery-config"), expect.anything());
    }
  } finally {
    rendered.unmount();
    await client.cancelQueries();
    client.clear();
    router.dispose();
  }
});
