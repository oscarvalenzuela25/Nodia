import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import { CatalogImportForm } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/CatalogImportForm";
import { CatalogImportReview } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/CatalogImportReview";
import { readCatalogDownload } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/catalogTransferServices";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));
afterEach(() => vi.restoreAllMocks());

const businessId = "2719e615-9451-42e1-bce7-3d396973fc4a";
const storeId = "a5b1aa06-305d-4ff7-9f41-ce4a24af7939";
const importId = "c85d5aee-ee48-4494-b1a3-e438ccabbb0b";
const confirmationId = "13304bf3-cd16-4755-aa5c-d95b77310ddb";
const actorId = "operator";
const reviewDigest = "d".repeat(64);
const review = {
  id: importId, format: "nodia_catalog_v1", sourceAccountKey: "nodia", sourceSha256: "c".repeat(64),
  state: "review", reviewVersion: "1", reviewDigest, failureCode: null, warnings: [],
  createdAt: "2026-12-10T16:00:00.000Z", expiresAt: "2026-12-12T16:00:00.000Z",
  totals: { groups: 3, validGroups: 2, invalidGroups: 1, selectedGroups: 0, committedGroups: 0, conflictGroups: 0 },
};
const makeGroup = (key: string, title: string, index: number, valid = true) => ({
  key, slug: key, title, sourceLines: [index], state: valid ? "valid" : "error",
  skus: valid ? [{ key, productId: String(index), skuCode: key, name: title,
    options: [{ name: "Tamaño", value: "500 g" }] }] : [{ key, skuCode: key }],
  issues: valid ? [] : [{ code: "SKU_NOT_FOUND", line: index, field: "sku_code" }], warnings: [], result: null,
});

function startSession() {
  useAuthStore.getState().login({
    token: "synthetic-catalog-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" },
  });
  return { businessId, storeId, actorId, sessionVersion: useAuthStore.getState().sessionVersion };
}

it("recovers an unobserved upload by resending the same file and intention", async () => {
  const user = userEvent.setup();
  const scope = startSession();
  const accepted = { id: importId, state: "validating", reviewVersion: "1" };
  const read = vi.spyOn(mainInstance, "get");
  const send = vi.spyOn(mainInstance, "request")
    .mockRejectedValueOnce(new Error("Storage connection lost"))
    .mockResolvedValueOnce({ data: accepted });
  const onAccepted = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}>
    <CatalogImportForm scope={scope} busy={false} onAccepted={onAccepted} />
  </QueryClientProvider>);
  const file = new File(["listing_key,variant_key"], "fichas.csv", { type: "text/csv" });
  await user.upload(screen.getByLabelText("Archivo CSV de catálogo"), file);
  await user.click(screen.getByRole("button", { name: "Preparar revisión" }));
  const recover = await screen.findByRole("button", { name: "Recuperar guardado" });
  expect(screen.getByText("fichas.csv")).toBeVisible();
  expect(onAccepted).not.toHaveBeenCalled();

  await user.click(recover);

  await waitFor(() => expect(onAccepted).toHaveBeenCalledWith(accepted));
  expect(send).toHaveBeenCalledTimes(2);
  const first = send.mock.calls[0][0];
  const replay = send.mock.calls[1][0];
  expect(replay.headers?.["Idempotency-Key"]).toBe(first.headers?.["Idempotency-Key"]);
  expect(replay.data).toBe(first.data);
  expect((first.data as FormData).get("file")).toEqual(file);
  expect(read).not.toHaveBeenCalled();
});

it("keeps selected groups across pages and recovers confirmation without duplicating a write", async () => {
  const user = userEvent.setup();
  const scope = startSession();
  let requestKey: string | undefined;
  let acquired = false;
  const write = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => {
    requestKey = String(config.headers?.["Idempotency-Key"]);
    throw new Error("Confirmation response lost");
  });
  const read = vi.spyOn(mainInstance, "get").mockImplementation(async (url, config) => {
    const params = config?.params as { cursor?: string } | undefined;
    if (url.endsWith("/groups")) return { data: params?.cursor === "pan" ?
      { items: [makeGroup("taza", "Taza", 4)], nextCursor: null } :
      { items: [makeGroup("pan", "Pan", 2), makeGroup("faltante", "Faltante", 3, false)], nextCursor: "pan" } };
    if (url.includes("/receipts/")) {
      acquired = true;
      return { data: { receipt: { requestKey, operation: "confirm_catalog_import",
        result: { id: importId, confirmationId, state: "applying" } } } };
    }
    if (url.endsWith(importId)) return { data: { ...review, state: acquired ? "completed" : "review" } };
    throw new Error("Unexpected request");
  });
  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[`/business/${businessId}?section=ecommerce&ecommerceView=transfers`]}>
      <CatalogImportReview scope={scope} id={importId} busy={false} />
    </MemoryRouter>
  </QueryClientProvider>);

  await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Pan (pan)" }));
  expect(screen.getByText("Tamaño · 500 g")).toBeVisible();
  expect(screen.queryByRole("checkbox", { name: "Seleccionar Faltante (faltante)" })).not.toBeInTheDocument();
  expect(screen.getByText(/Este SKU todavía no está en Productos/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Siguiente" }));
  await user.click(await screen.findByRole("checkbox", { name: "Seleccionar Taza (taza)" }));
  await user.click(screen.getByRole("button", { name: "Revisar selección" }));
  const modal = within(await screen.findByRole("dialog", { name: "Confirmar borradores de catálogo" }));
  expect(modal.getByText("Pan")).toBeVisible();
  expect(modal.getByText("Taza")).toBeVisible();
  expect(write).not.toHaveBeenCalled();

  await user.click(modal.getByRole("button", { name: "Guardar borradores seleccionados" }));
  await user.click(await modal.findByRole("button", { name: "Recuperar guardado" }));

  expect(await screen.findByText("Recibo de confirmación " + confirmationId)).toBeVisible();
  expect(write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    method: "POST",
    data: { businessId, expectedVersion: "1", reviewDigest, selectedGroupKeys: ["pan", "taza"] },
  }));
  expect(read).toHaveBeenCalledWith(expect.stringContaining("/receipts/" + requestKey), expect.objectContaining({
    params: { businessId, operation: "confirm_catalog_import" },
  }));
});

it("reads the next export marker and rejects a CSV response that would repeat the same part", async () => {
  const scope = startSession();
  const data = new Blob(["listing_key,variant_key"], { type: "text/csv" });
  const next = storeId;
  vi.spyOn(mainInstance, "get").mockResolvedValue({
    data, headers: { "content-type": "text/csv; charset=utf-8", "x-nodia-next-listing": next },
  });
  const signal = new AbortController().signal;
  await expect(readCatalogDownload(scope, { kind: "catalog" }, signal)).resolves.toEqual({ csv: data, nextListingId: next });
  await expect(readCatalogDownload(scope, { kind: "catalog", afterListingId: next }, signal))
    .rejects.toThrow("Catalog export cursor did not advance");
});
