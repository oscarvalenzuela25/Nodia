import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../config/api";
import { useListingMediaUpload } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/hooks/useListingMediaUpload";
import useAuthStore from "../../../../../../../store/authStore";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function mountUpload() {
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: "test-editor", name: "QA" },
  });
  const scope = {
    businessId: "2719e615-9451-42e1-bce7-3d396973fc4a", storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
    listingId: "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50", actorId: "test-editor",
    sessionVersion: useAuthStore.getState().sessionVersion,
  };
  const uploadId = "c033722e-1e2a-4df7-b370-f45a5e2d561f";
  const { businessId, storeId, listingId } = scope;
  const reservation = { businessId, storeId, listingId, uploadId, state: "pending", expiresAt: "2026-12-10T23:00:00.000Z" };
  const request = vi.spyOn(mainInstance, "request").mockImplementationOnce(async config => ({ data: {
    ...reservation, requestKey: config.headers?.["Idempotency-Key"],
  } }));
  const queryClient = new QueryClient();
  const { result } = renderHook(() => useListingMediaUpload(scope, "3", false, true), {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  const file = new File(["synthetic"], "foto.jpg", { type: "image/jpeg" });
  return { result, scope, uploadId, reservation, request, file };
}

it("recupera la misma carga si la respuesta del PUT se perdió y evita retransmitir el archivo", async () => {
  const { result, scope, uploadId, reservation, request, file } = mountUpload();
  const { businessId } = scope;
  const put = vi.spyOn(mainInstance, "put").mockRejectedValueOnce(new Error("La respuesta se perdió"));
  const get = vi.spyOn(mainInstance, "get").mockResolvedValue({ data: {
    ...reservation, state: "ready", dimensions: { width: 120, height: 80 },
  } });

  await act(async () => { await result.current.file(file); });
  await waitFor(() => expect(result.current.canRetry).toBe(true));

  await act(async () => { await result.current.retry(); });
  await waitFor(() => expect(result.current.status.data?.state).toBe("ready"));
  expect(result.current.canRetry).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
  expect(put).toHaveBeenCalledTimes(1);
  expect(put).toHaveBeenCalledWith(expect.stringContaining(uploadId + "/content"), expect.any(FormData),
    expect.objectContaining({ params: { businessId }, expectedAuthSessionVersion: scope.sessionVersion }));
  expect(get).toHaveBeenCalledWith(expect.stringContaining("/media-uploads/" + uploadId),
    expect.objectContaining({ params: { businessId } }));
});

it("actualiza la carga sin intervención cuando el primer GET todavía encuentra la reserva en preparación", async () => {
  vi.useFakeTimers();
  const { result, reservation, file } = mountUpload();
  const content = { ...reservation, dimensions: { width: 132, height: 88 } };
  const put = vi.spyOn(mainInstance, "put").mockResolvedValue({ data: { ...content, state: "uploaded" } });
  const get = vi.spyOn(mainInstance, "get")
    .mockResolvedValueOnce({ data: content })
    .mockResolvedValue({ data: { ...content, state: "ready" } });

  await act(async () => { await result.current.file(file); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(result.current.status.data?.state).toBe("pending");
  await act(async () => { await vi.advanceTimersByTimeAsync(3001); });
  expect(result.current.status.data?.state).toBe("ready");
  expect(put).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledTimes(2);
});
