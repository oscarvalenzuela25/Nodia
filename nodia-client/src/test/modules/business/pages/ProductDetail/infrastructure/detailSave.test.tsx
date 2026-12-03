import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { AxiosError } from "axios";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../config/api";
import { productDetailRecoveryKey } from "../../../../../../config/productDetailRecoveryStorage";
import useAuthStore from "../../../../../../store/authStore";
import { useProductDetailSave } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/detailSave";
import { productDetailKey } from "../../../../../../modules/business/pages/ProductDetail/infrastructure/useServices";

vi.mock("../../../../../../config/api", () => ({
  mainInstance: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));

const scope = {
  actorId: "1",
  sessionVersion: 9,
  businessId: "9601aa95-dd70-4af3-a5cf-50dd553a4ae9",
  productId: "123",
};
const journal = productDetailRecoveryKey(scope.actorId, scope.businessId, scope.productId);
const imageId = "d173ace7-1003-489b-9025-addd86e59178";
const input = { expected_version: 4, changes: { name: "Nombre nuevo" } };
const receipt = (request_key: string) => ({
  request_key, status: "committed",
  result: { product_id: scope.productId, version: 5, publication_version: 1 },
});
const httpError = (status: number, message: string) =>
  Object.assign(new AxiosError(message), { response: { status, data: { message } } });

function renderSave() {
  const client = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) =>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, ...renderHook(() => useProductDetailSave(scope), { wrapper }) };
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  useAuthStore.setState({
    user: { id: scope.actorId, name: "Fixture" },
    token: "synthetic",
    expiresAt: Date.now() + 60_000,
    sessionStatus: "authenticated",
    sessionVersion: scope.sessionVersion,
  });
});

describe("product detail commit", () => {
  it("observes a lost image upload and recovers a lost commit without resending either", async () => {
    const file = new File(["pixels"], "photo.png", { type: "image/png" });
    vi.mocked(mainInstance.post).mockResolvedValueOnce({
      data: { id: imageId, product_id: scope.productId, status: "pending" },
    });
    vi.mocked(mainInstance.put).mockRejectedValueOnce(httpError(503, "product:image_upload_unknown"))
      .mockRejectedValueOnce(new AxiosError("Synthetic lost commit response"));
    vi.mocked(mainInstance.get).mockResolvedValueOnce({
      data: { id: imageId, product_id: scope.productId, status: "ready" },
    });
    const { result } = renderSave();

    await act(async () => {
      await expect(result.current.save({ ...input, imageEntries: [{ localId: "one", file }] })).rejects.toThrow();
    });
    expect(result.current.issue).toBe("uncertain");
    expect(result.current.pendingRecovery).toBe(true);
    expect(mainInstance.post).toHaveBeenCalledTimes(1);
    expect(mainInstance.put).toHaveBeenCalledTimes(2);
    const command = vi.mocked(mainInstance.put).mock.calls[1][1];
    expect(command).toMatchObject({ ...input, image_ids: [imageId] });
    expect(JSON.parse(sessionStorage.getItem(journal)!)).toEqual(command);

    const { request_key } = command as { request_key: string };
    vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: receipt(request_key) });
    await act(async () => { await result.current.recover(); });
    expect(mainInstance.get).toHaveBeenLastCalledWith(expect.stringContaining("/detail/changes/" + request_key));
    expect(mainInstance.put).toHaveBeenCalledTimes(2);
    expect(result.current.pendingRecovery).toBe(false);
    expect(sessionStorage.getItem(journal)).toBeNull();
  });

  it("reprises only the exact pending command across normal remount after an unconfirmed receipt", async () => {
    const request_key = "e8bcbe17-0379-4ea2-beb1-6b4d0d62ca09";
    const command = { request_key, ...input, image_ids: [imageId] };
    sessionStorage.setItem(journal, JSON.stringify(command));
    const { result } = renderSave();
    vi.mocked(mainInstance.get).mockResolvedValueOnce({ data: { request_key, status: "unconfirmed" } });
    vi.mocked(mainInstance.put).mockResolvedValueOnce({ data: receipt(request_key) });
    await act(async () => { await expect(result.current.recover()).rejects.toThrow(); });
    expect(result.current.pendingRecovery).toBe(true);
    expect(mainInstance.put).not.toHaveBeenCalled();
    await act(async () => { await result.current.retryPendingCommit(); });
    expect(mainInstance.put).toHaveBeenCalledTimes(1);
    expect(mainInstance.put).toHaveBeenCalledWith(expect.stringMatching(/\/detail$/), expect.objectContaining(command));
    expect(mainInstance.post).not.toHaveBeenCalled();
    expect(result.current.pendingRecovery).toBe(false);
  });

  it("reports a definitive revision conflict and does not retain an intent to replay", async () => {
    vi.mocked(mainInstance.put).mockRejectedValueOnce(httpError(409, "product:version_conflict"));
    const { result } = renderSave();
    await act(async () => { await expect(result.current.save(input)).rejects.toThrow(); });
    expect(result.current.issue).toBe("conflict");
    expect(sessionStorage.getItem(journal)).toBeNull();
    expect(mainInstance.put).toHaveBeenCalledTimes(1);
  });

  it("withdraws the cached detail when authority is revoked before the put", async () => {
    vi.mocked(mainInstance.post).mockRejectedValueOnce(httpError(404, "business:resource_not_found"));
    const { result, client } = renderSave();
    client.setQueryData(productDetailKey(scope), { kind: "available", detail: { private: true } });
    await act(async () => {
      await expect(result.current.save({ ...input, imageEntries: [{ localId: "one", file: new File(["x"], "x.jpg") }] })).rejects.toThrow();
    });
    expect(result.current.issue).toBe("denied");
    expect(mainInstance.put).not.toHaveBeenCalled();
    expect(client.getQueryData(productDetailKey(scope))).toEqual({ kind: "unavailable" });
  });
});
