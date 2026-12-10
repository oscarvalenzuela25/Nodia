import { afterEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import { apiPath } from "../../../../../../../../config/apiPath";
import { getEcommerceStore } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/services";

const scope = {
  actorId: "test-actor",
  sessionVersion: 3,
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
};
const store = {
  id: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
  businessId: scope.businessId,
  displayName: "Tienda de prueba",
};

afterEach(() => vi.restoreAllMocks());

describe("getEcommerceStore", () => {
  it("sends the requested business, session version and observer signal", async () => {
    const get = vi.spyOn(mainInstance, "get").mockResolvedValue({ data: { store } });
    const { signal } = new AbortController();
    await expect(getEcommerceStore(scope, signal)).resolves.toEqual({ store });
    expect(get).toHaveBeenCalledExactlyOnceWith(apiPath("/ecommerce/stores"), {
      params: { businessId: scope.businessId }, expectedAuthSessionVersion: scope.sessionVersion, signal,
    });
  });

  it("distinguishes an unconfigured store from malformed or foreign data", async () => {
    const get = vi.spyOn(mainInstance, "get");
    const { signal } = new AbortController();
    get.mockResolvedValueOnce({ data: { store: null } });
    await expect(getEcommerceStore(scope, signal)).resolves.toEqual({ store: null });
    get.mockResolvedValueOnce({ data: {} });
    await expect(getEcommerceStore(scope, signal)).rejects.toThrow();
    get.mockResolvedValueOnce({ data: { store: { ...store, businessId: "f1fc18d5-23fa-4c10-a327-73932e9a518d" } } });
    await expect(getEcommerceStore(scope, signal)).rejects.toThrow("does not match the requested business");
  });
});
