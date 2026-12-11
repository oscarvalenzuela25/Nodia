import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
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
