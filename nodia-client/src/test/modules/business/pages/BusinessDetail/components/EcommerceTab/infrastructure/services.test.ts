import { afterEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import { apiPath } from "../../../../../../../../config/apiPath";
import { activateReferenceStoreCommand, getEcommerceStore, sendEcommerceCommand } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/services";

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

  it("reads the inactive reference selection and rejects an impossible active selection before setup", async () => {
    const get = vi.spyOn(mainInstance, "get");
    const { signal } = new AbortController();
    const reference = { active: false, version: "1" };
    get.mockResolvedValueOnce({ data: { store: null, reference } });
    await expect(getEcommerceStore(scope, signal)).resolves.toEqual({ store: null, reference });
    get.mockResolvedValueOnce({ data: { store: null, reference: { ...reference, active: true } } });
    await expect(getEcommerceStore(scope, signal)).rejects.toThrow();
  });
});

it("sends the exact scoped reference intent and validates the returned selection", async () => {
  const command = activateReferenceStoreCommand({ ...scope, storeId: store.id }, { active: true, version: "2" });
  const requestKey = "9ff0ee13-ac7a-4bde-bc01-342a18fe7829";
  const reference = { active: false, version: "3" };
  const request = vi.spyOn(mainInstance, "request").mockResolvedValue({ data: { requestKey, reference } });
  await expect(sendEcommerceCommand(scope, command, requestKey)).resolves.toEqual(reference);
  expect(command.recoverByReplay).toBe(true);
  expect(request).toHaveBeenCalledExactlyOnceWith({
    method: "PUT",
    url: apiPath("/ecommerce/stores/" + store.id + "/reference-activation"),
    data: { businessId: scope.businessId, active: false, expectedVersion: "2" },
    headers: { "Idempotency-Key": requestKey },
    expectedAuthSessionVersion: scope.sessionVersion,
  });
  expect(() => command.parse({ requestKey, reference: { active: true, version: "3" } }, requestKey)).toThrow();
  expect(() => command.parse({ requestKey, reference: { active: false, version: "2" } }, requestKey)).toThrow();
  expect(() => command.parse({ requestKey, reference }, "1407f76e-7c09-4e03-8ae7-89ed96b2b093")).toThrow();
});
