import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import { CollectionEditor } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/CollectionEditor";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));
afterEach(() => vi.restoreAllMocks());

it("mantiene el mismo editor y el orden elegido por teclado si hay un conflicto de versión", async () => {
  const user = userEvent.setup();
  const actorId = "test-collection-editor";
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" },
  });
  const scope = {
    businessId: "2719e615-9451-42e1-bce7-3d396973fc4a", storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
    actorId, sessionVersion: useAuthStore.getState().sessionVersion,
  };
  const id = "8a24ad83-6559-4069-b8a3-69562c51420f";
  const bread = "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50";
  const tea = "b3aa87e7-cd4b-4aa5-af09-a110718c452c";
  vi.spyOn(mainInstance, "get").mockResolvedValue({ data: {
    businessId: scope.businessId, storeId: scope.storeId, id, title: "Selección", slug: "seleccion", version: "2",
    description: null, publication: null, state: "draft",
    members: [
      { listingId: bread, title: "Pan de molde", eligible: true, position: 1 },
      { listingId: tea, title: "Té negro", eligible: true, position: 2 },
    ],
  } });
  const request = vi.spyOn(mainInstance, "request").mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 409, data: { code: "VERSION_CONFLICT", message: "business:ecommerce.version_conflict" } },
  });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}>
    <CollectionEditor scope={scope} id={id} disabled={false} onClose={onClose} onSaved={onSaved} />
  </QueryClientProvider>);

  const title = await screen.findByRole("textbox", { name: /^Título de la colección/ });
  const editor = screen.getByRole("dialog", { name: "Editar colección" });
  await user.clear(title);
  await user.type(title, "Para la once");
  within(editor).getByRole("button", { name: "Subir Té negro" }).focus();
  await user.keyboard("{Enter}");
  await user.click(within(editor).getByRole("button", { name: "Guardar" }));

  expect(await within(editor).findByRole("button", { name: "Revisar versión vigente" })).toBeVisible();
  expect(title).toHaveValue("Para la once");
  expect(within(editor).getByRole("button", { name: "Subir Té negro" })).toBeDisabled();
  expect(onClose).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    data: expect.objectContaining({ expectedVersion: "2", title: "Para la once", memberIds: [tea, bread] }),
  }));
});
