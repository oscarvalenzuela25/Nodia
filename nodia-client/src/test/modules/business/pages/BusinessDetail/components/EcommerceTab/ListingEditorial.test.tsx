import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import { ListingEditorialEntry } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/ListingEditorial";
import { editorialKeys } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/useEditorialServices";
import { ecommerceKeys } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/useServices";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => vi.restoreAllMocks());

const businessId = "2719e615-9451-42e1-bce7-3d396973fc4a";
const storeId = "a5b1aa06-305d-4ff7-9f41-ce4a24af7939";
const listingId = "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50";
const first = "b3aa87e7-cd4b-4aa5-af09-a110718c452c";
const second = "7a89dc36-d2f6-4144-8a01-80686a7da62e";
const revisionId = "8a24ad83-6559-4069-b8a3-69562c51420f";
const requestId = "ffa9ac85-fb72-4a19-a3ce-718f5d21d7af";
const actor = "test-editor";
const listing = {
  id: listingId, businessId, storeId, title: "Ficha de laboratorio", slug: "laboratorio", state: "draft",
  variantCount: 0, reasonCodes: [], summary: null, descriptionMarkdown: null, seoTitle: null, seoDescription: null,
  options: [], variants: [],
};
const gallery = {
  businessId, storeId, listingId, uploads: [],
  items: [
    { mediaId: first, position: 1, altText: "Frente", width: 640, height: 320 },
    { mediaId: second, position: 2, altText: "Detalle", width: 320, height: 640 },
  ],
};
const publication = {
  businessId, storeId, listingId, storeState: "active", hasCanonicalDomain: true, eligibleVariants: 1, issues: [],
};

function mount({ mediaWritable, publishWritable, read, cachedVersion }: {
  mediaWritable: boolean;
  publishWritable: boolean;
  read: (url: string) => unknown;
  cachedVersion?: string;
}) {
  const user = userEvent.setup();
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actor, name: "QA" },
  });
  const scope = { businessId, storeId, listingId, actorId: actor, sessionVersion: useAuthStore.getState().sessionVersion };
  vi.spyOn(mainInstance, "get").mockImplementation(async url => ({ data: read(url) }));
  const client = new QueryClient();
  if (cachedVersion) {
    client.setQueryData(ecommerceKeys.listing(scope, listingId), { ...listing, version: cachedVersion });
    client.setQueryData(editorialKeys.media(scope), { ...gallery, listingVersion: cachedVersion });
    client.setQueryData(editorialKeys.publication(scope), {
      ...publication, listingVersion: cachedVersion, current: null, revisions: [],
    });
  }
  render(
    <QueryClientProvider client={client}>
      <ListingEditorialEntry scope={scope} busy={false} mediaWritable={mediaWritable} publishWritable={publishWritable} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
  return user;
}

it("protege la galería sin guardar al publicar y conserva su orden y texto tras un conflicto", async () => {
  const action = vi.spyOn(mainInstance, "request").mockRejectedValueOnce({
    isAxiosError: true, response: { status: 409, data: { code: "VERSION_CONFLICT", message: "business:ecommerce.version_conflict" } },
  });
  const user = mount({ mediaWritable: true, publishWritable: true, read: url => {
    if (url.endsWith("/media")) return { ...gallery, listingVersion: "5" };
    if (url.endsWith("/publications")) return { ...publication, listingVersion: "5", current: null, revisions: [] };
    return { ...listing, version: "5" };
  } });
  const moveCover = await screen.findByRole("button", { name: "Bajar Portada" });
  const editor = screen.getByRole("dialog", { name: "Medios y publicación" });
  await user.click(moveCover);
  const reordered = within(editor).getAllByRole("textbox", { name: /Texto alternativo/ });
  expect(reordered[0]).toHaveValue("Detalle");
  await user.clear(reordered[0]);
  await user.type(reordered[0], "Detalle ampliado");

  await user.click(within(editor).getByRole("tab", { name: "Publicación" }));
  expect(within(editor).getByRole("button", { name: "Publicar ficha" })).toBeDisabled();
  expect(action).not.toHaveBeenCalled();

  await user.click(within(editor).getByRole("tab", { name: "Medios" }));
  await user.click(within(editor).getByRole("button", { name: "Guardar galería" }));
  expect(await within(editor).findByRole("button", { name: "Cargar revisión actual" })).toBeVisible();
  expect(within(editor).getAllByRole("textbox", { name: /Texto alternativo/ })[0]).toHaveValue("Detalle ampliado");
  expect(action).toHaveBeenCalledWith(expect.objectContaining({
    method: "PUT",
    data: {
      businessId, expectedVersion: "5", items: [
        { mediaId: second, position: 1, altText: "Detalle ampliado" },
        { mediaId: first, position: 2, altText: "Frente" },
      ],
    },
    headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) },
  }));
});

it("permite autorizar la revisión concreta con permiso de publicación y sin permiso de edición de medios", async () => {
  let applied = false;
  const action = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => {
    applied = true;
    return { data: {
      businessId, storeId, listingId, requestKey: config.headers?.["Idempotency-Key"], id: requestId,
      publicationRequestId: requestId, status: "published", listingVersion: "6", publicationId: revisionId,
      catalogRevision: "1", errorCode: null,
    } };
  });
  const user = mount({ mediaWritable: false, publishWritable: true, read: url => {
    const version = applied ? "6" : "5";
    const current = applied
      ? { id: revisionId, revision: "1", listingVersion: version, slug: "laboratorio", createdAt: "2026-12-10T20:00:00.000Z" }
      : null;
    if (url.endsWith("/media")) return { ...gallery, listingVersion: version };
    if (url.endsWith("/publications")) return { ...publication, listingVersion: version, current, revisions: current ? [current] : [] };
    return { ...listing, version };
  } });

  const mediaTab = await screen.findByRole("tab", { name: "Medios" });
  const editor = screen.getByRole("dialog", { name: "Medios y publicación" });
  await user.click(mediaTab);
  expect(within(editor).queryByRole("button", { name: "Subir imagen" })).not.toBeInTheDocument();
  expect(within(editor).queryByRole("button", { name: "Guardar galería" })).not.toBeInTheDocument();
  await user.click(within(editor).getByRole("tab", { name: "Publicación" }));
  expect(within(editor).queryByRole("button", { name: "Archivar ficha" })).not.toBeInTheDocument();
  await user.click(within(editor).getByRole("button", { name: "Publicar ficha" }));
  const confirmation = await screen.findByRole("dialog", { name: "¿Publicar esta ficha?" });
  expect(action).not.toHaveBeenCalled();
  await user.click(within(confirmation).getByRole("button", { name: "Publicar ficha" }));
  expect(await within(editor).findAllByText(/Revisión 1 · borrador 6/)).not.toHaveLength(0);
  expect(action).toHaveBeenCalledWith(expect.objectContaining({
    method: "POST",
    data: { businessId, expectedVersion: "5", action: "publish" },
    headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) },
  }));
});

it("recarga la revisión tras un conflicto de publicación sin repetir la escritura", async () => {
  let version = "5";
  const action = vi.spyOn(mainInstance, "request").mockImplementationOnce(async () => {
    version = "6";
    throw { isAxiosError: true, response: { status: 409, data: {
      code: "VERSION_CONFLICT", message: "business:ecommerce.version_conflict",
    } } };
  });
  const user = mount({ mediaWritable: false, publishWritable: true, read: url => {
    if (url.endsWith("/media")) return { ...gallery, listingVersion: version };
    if (url.endsWith("/publications")) return { ...publication, listingVersion: version, current: null, revisions: [] };
    return { ...listing, version };
  } });

  await user.click(await screen.findByRole("button", { name: "Publicar ficha" }));
  const confirmation = await screen.findByRole("dialog", { name: "¿Publicar esta ficha?" });
  await user.click(within(confirmation).getByRole("button", { name: "Publicar ficha" }));
  await user.click(await within(confirmation).findByRole("button", { name: "Revisar versión vigente" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Publicar ficha" })).toBeEnabled());
  await user.click(screen.getByRole("button", { name: "Publicar ficha" }));
  const refreshed = await screen.findByRole("dialog", { name: "¿Publicar esta ficha?" });
  expect(within(refreshed).getByText(/del borrador 6/)).toBeVisible();
  expect(action).toHaveBeenCalledTimes(1);
});

it("abre la galería con su versión vigente si el borrador cambió mientras estaba cerrada", async () => {
  mount({ mediaWritable: true, publishWritable: true, cachedVersion: "5", read: url => {
    if (url.endsWith("/media")) return {
      ...gallery, listingVersion: "6", items: [{ ...gallery.items[0], altText: "Portada actualizada" }],
    };
    if (url.endsWith("/publications")) return { ...publication, listingVersion: "6", current: null, revisions: [] };
    return { ...listing, version: "6" };
  } });

  expect(await screen.findByDisplayValue("Portada actualizada")).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Cargar revisión actual" })).not.toBeInTheDocument();
});

it("archiva una ficha retirada con catalog:write después de confirmar su versión", async () => {
  let archived = false;
  const action = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => {
    archived = true;
    return { data: { ...listing, state: "archived", version: "8", requestKey: config.headers?.["Idempotency-Key"] } };
  });
  const user = mount({ mediaWritable: true, publishWritable: false, read: url => {
    const version = archived ? "8" : "7";
    if (url.endsWith("/media")) return { ...gallery, listingVersion: version };
    if (url.endsWith("/publications")) return {
      ...publication, listingVersion: version, current: null, issues: archived ? ["LISTING_ARCHIVED"] : [],
      revisions: [{ id: revisionId, revision: "1", listingVersion: "6", slug: "laboratorio", createdAt: "2026-12-10T20:00:00.000Z" }],
    };
    return { ...listing, state: archived ? "archived" : "draft", version };
  } });

  await user.click(await screen.findByRole("tab", { name: "Publicación" }));
  await user.click(screen.getByRole("button", { name: "Archivar ficha" }));
  const confirmation = await screen.findByRole("dialog", { name: "¿Archivar esta ficha?" });
  expect(action).not.toHaveBeenCalled();
  await user.click(within(confirmation).getByRole("button", { name: "Archivar ficha" }));
  expect(await screen.findByText("La ficha está archivada.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Archivar ficha" })).not.toBeInTheDocument();
  expect(action).toHaveBeenCalledWith(expect.objectContaining({
    method: "POST", url: expect.stringContaining(listingId + "/archive"),
    data: { businessId, expectedVersion: "7" },
    headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) },
  }));
});
