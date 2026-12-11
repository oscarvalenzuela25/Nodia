import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import { ContentReviewDialog } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/ContentEditorDialogs";
import type { StoreDetail } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/adminSchemas";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => vi.restoreAllMocks());

const businessId = "2719e615-9451-42e1-bce7-3d396973fc4a";
const storeId = "a5b1aa06-305d-4ff7-9f41-ce4a24af7939";
const actorId = "editor";
const versions = { businessId, storeId, draftVersion: "7", storeVersion: "3" };
const publishedAt = "2026-12-10T19:00:00.000Z";
const prior = { id: "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50", revision: "1", draftVersion: "5", publishedAt };
const current = { id: "8a24ad83-6559-4069-b8a3-69562c51420f", revision: "2", draftVersion: "6", publishedAt };
const store: StoreDetail = {
  id: storeId, businessId, displayName: "Almacén Naranjo",
  state: "active", defaultLocale: "es-CL", timeZone: "America/Santiago", baseCurrency: "CLP",
  templateKey: "standard", templateVersion: 1, version: "3",
  capabilities: ["store:read", "content:publish"], hasPublication: true, canonicalHostname: "naranjo.ecommerce.test",
};
const savedProjection = {
  displayName: store.displayName, templateKey: "standard", templateVersion: 1, locale: "es-CL", currency: "CLP",
  timeZone: "America/Santiago", theme: { background: "#fbfaf7", accent: "#424037" },
  content: {
    home: { title: "Bienvenida guardada", text: "Productos del barrio" },
    products: { title: "Selecciona un producto", text: "Conoce el catálogo" },
    about: null, faq: null,
    contact: { title: "Contacto", text: "Escríbenos", email: "contacto@example.test", phone: "", address: "", hours: "" },
  },
};

function mount(read: (url: string) => unknown, options: { allow?: boolean; dirty?: boolean } = {}) {
  const user = userEvent.setup();
  useAuthStore.getState().login({ token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" } });
  const scope = { businessId, storeId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
  const get = vi.spyOn(mainInstance, "get").mockImplementation(async url => ({ data: read(url) }));
  const onReviewCurrent = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}>
    <ContentReviewDialog scope={scope} store={options.allow === false ? { ...store, capabilities: ["store:read"] } : store}
      draftVersion="7" hasLocalChanges={Boolean(options.dirty)} onClose={vi.fn()} onReviewCurrent={onReviewCurrent} />
  </QueryClientProvider>);
  return { user, get, onReviewCurrent };
}

function initialRead(url: string) {
  if (url.endsWith("/publications")) return { ...versions, current, history: [current, prior] };
  if (url.endsWith("/preview")) return {
    ...versions, projection: savedProjection, issues: {},
    catalog: [{ id: "2719e615-9451-42e1-bce7-3d396973fc4a", slug: "pan", title: "Pan de molde", priceFrom: { amountMinor: "1890", currency: "CLP" } }],
  };
  throw new Error("Unexpected Ecommerce read");
}

it("shows the saved revision and its scoped public products while edits remain local", async () => {
  const write = vi.spyOn(mainInstance, "request");
  const { user, get } = mount(initialRead, { dirty: true });
  expect(await screen.findByRole("heading", { name: "Bienvenida guardada" })).toBeVisible();
  expect(screen.getByText(/Guarda el borrador para previsualizar tus cambios/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Nosotros" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Productos" }));
  expect(screen.getByRole("heading", { name: "Selecciona un producto" })).toBeVisible();
  expect(screen.getByText("Pan de molde")).toBeVisible();
  expect(get).toHaveBeenCalledWith(expect.stringContaining("/content/preview"), expect.objectContaining({
    params: { businessId, expectedVersion: "7", expectedStoreVersion: "3" },
  }));
  expect(write).not.toHaveBeenCalled();
});

it("keeps a failed publication open and recovers the same request from its receipt", async () => {
  const newest = { ...current, id: "65e8e857-3aa5-46eb-a22b-f4a55339fffd", revision: "3", draftVersion: "7" };
  let key: string | undefined;
  let recovered = false;
  const write = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => {
    key = String(config.headers?.["Idempotency-Key"]);
    throw new Error("Lost response");
  });
  const { user, get } = mount(url => {
    if (url.includes("/receipts/")) {
      recovered = true;
      return { receipt: { requestKey: key, operation: "publish_store_content", result: {
        businessId, storeId, requestKey: key, publication: newest,
      } } };
    }
    if (recovered && url.endsWith("/publications")) return { ...versions, current: newest, history: [newest, current, prior] };
    return initialRead(url);
  });
  await screen.findByRole("heading", { name: "Bienvenida guardada" });
  const dialog = within(screen.getByRole("dialog", { name: "Vista previa y publicación" }));
  await user.click(dialog.getByRole("button", { name: "Publicar contenido" }));
  expect(write).not.toHaveBeenCalled();
  await user.click(dialog.getByRole("button", { name: "Publicar contenido" }));
  await user.click(await dialog.findByRole("button", { name: "Recuperar guardado" }));
  expect(await dialog.findByText("Revisión de contenido publicada 3")).toBeVisible();
  expect(write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    method: "POST", data: { businessId, action: "publish", expectedVersion: "7", expectedStoreVersion: "3", expectedPublicationRevision: "2" },
    headers: { "Idempotency-Key": key },
  }));
  expect(get).toHaveBeenCalledWith(expect.stringContaining("/receipts/" + key), expect.objectContaining({
    params: { businessId, operation: "publish_store_content" },
  }));
});

it("restores the selected publication only after confirming its exact revision", async () => {
  const write = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => ({
    data: { businessId, storeId, requestKey: config.headers?.["Idempotency-Key"],
      publication: { ...current, revision: "3", restoredFromId: prior.id } },
  }));
  const { user } = mount(initialRead);
  await user.click(await screen.findByRole("button", { name: "Restaurar revisión 1" }));
  expect(write).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Restaurar revisión" }));
  expect(write).toHaveBeenCalledWith(expect.objectContaining({
    data: { businessId, action: "restore", targetRevisionId: prior.id,
      expectedVersion: "7", expectedStoreVersion: "3", expectedPublicationRevision: "2" },
  }));
});

it("does not load editorial content for a store reader", () => {
  const { get } = mount(initialRead, { allow: false });
  expect(screen.getByText("No tienes acceso a la tienda de este negocio.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Publicar contenido" })).toBeDisabled();
  expect(get).not.toHaveBeenCalled();
});
