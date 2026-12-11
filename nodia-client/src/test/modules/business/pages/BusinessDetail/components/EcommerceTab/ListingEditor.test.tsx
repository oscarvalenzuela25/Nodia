import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import { ListingEditorEntry } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/ListingEditor";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => vi.restoreAllMocks());

it("conserva el borrador y su SKU ante un slug duplicado", async () => {
  const user = userEvent.setup();
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: "test-editor", name: "QA" },
  });
  const scope = {
    businessId: "2719e615-9451-42e1-bce7-3d396973fc4a", storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
    actorId: "test-editor", sessionVersion: useAuthStore.getState().sessionVersion,
  };
  const sku = {
    id: "9007199254740993", name: "SKU sintético", code: "LOCAL-SKU",
    measurementUnit: "unit", active: true, publicationEligible: true, trackStock: true, allowsZeroStock: false,
    linkedVariantId: null, price: { amountMinor: "0", currency: "CLP" }, priceSource: "regular", reasonCodes: [],
  };
  const get = vi.spyOn(mainInstance, "get").mockResolvedValue({ data: { items: [sku], nextCursor: null } });
  const request = vi.spyOn(mainInstance, "request").mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 409, data: {
      code: "SLUG_CONFLICT", message: "business:ecommerce.listing_slug_conflict",
      fields: { slug: "business:ecommerce.listing_slug_conflict" },
    } },
  });
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ListingEditorEntry scope={scope} disabled={false} writable onClose={vi.fn()} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  const editor = screen.getByRole("dialog", { name: "Nueva ficha" });
  expect(get).not.toHaveBeenCalled();
  await user.type(within(editor).getByRole("textbox", { name: /^Título de la ficha/ }), "Ficha sintética");
  await user.type(within(editor).getByRole("textbox", { name: /slug/i }), "duplicado");
  await user.click(within(editor).getByRole("button", { name: /Elegir SKU/ }));
  const picker = await screen.findByRole("dialog", { name: "Elegir SKU" });
  await user.click(await within(picker).findByRole("button", { name: /Vincular SKU.*SKU sintético/ }));
  await user.click(within(editor).getByRole("button", { name: "Guardar borrador" }));

  expect(await within(editor).findAllByText("Otra ficha de esta tienda ya utiliza ese slug.")).not.toHaveLength(0);
  expect(onSaved).not.toHaveBeenCalled();
  expect(within(editor).getByRole("textbox", { name: /^Título de la ficha/ })).toHaveValue("Ficha sintética");
  expect(within(editor).getByRole("textbox", { name: /slug/i })).toHaveValue("duplicado");
  expect(within(editor).getByText(sku.name)).toBeVisible();
  expect(request).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ variants: [expect.objectContaining({ productId: sku.id })] }),
    headers: { "Idempotency-Key": expect.stringMatching(/^[0-9a-f-]{36}$/) },
  }));
});
