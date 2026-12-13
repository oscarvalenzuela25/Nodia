import { afterEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import {
  listCollections, readCollection, saveCollectionCommand,
} from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/organizationServices";
import { sendEcommerceCommand } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/services";

const scope = {
  actorId: "collection-editor",
  sessionVersion: 9,
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
};
const id = "8a24ad83-6559-4069-b8a3-69562c51420f";
const requestKey = "b3aa87e7-cd4b-4aa5-af09-a110718c452c";
const first = "7a89dc36-d2f6-4144-8a01-80686a7da62e";
const second = "e2d4a7de-2b50-4f53-87c6-aa3b8de32c50";
const members = [
  { listingId: first, title: "Té", eligible: false },
  { listingId: second, title: "Pan", eligible: true },
];
const details = {
  businessId: scope.businessId, storeId: scope.storeId, id, title: "Once", slug: "once", description: null,
  version: "4", state: "draft", publication: null, members: members.map((item, index) => ({ ...item, position: index + 1 })),
};

afterEach(() => vi.restoreAllMocks());

describe("transporte de organización", () => {
  it("distingue la página vacía de una respuesta fuera de ámbito y acota cada consulta a su sesión", async () => {
    const signal = new AbortController().signal;
    const get = vi.spyOn(mainInstance, "get");
    const empty = { businessId: scope.businessId, storeId: scope.storeId, items: [], nextCursor: null };
    get.mockResolvedValueOnce({ data: empty });
    await expect(listCollections(scope, "once", undefined, signal)).resolves.toEqual(empty);
    expect(get.mock.calls[0][1]).toMatchObject({
      params: { q: "once", limit: 20, businessId: scope.businessId }, signal, expectedAuthSessionVersion: 9,
    });
    get.mockResolvedValueOnce({ data: { ...details, storeId: id } });
    await expect(readCollection(scope, id, true, signal)).rejects.toThrow("does not match the requested store");
    get.mockResolvedValueOnce({ data: { ...details, id: second } });
    await expect(readCollection(scope, id, false, signal)).rejects.toThrow("does not match the requested resource");
  });

  it("reenvía una intención idempotente con orden y versión y verifica el recibo", async () => {
    const request = vi.spyOn(mainInstance, "request").mockResolvedValue({ data: { ...details, requestKey } });
    const command = saveCollectionCommand(scope, { title: "Once", slug: "once", description: "", members }, { id, version: "3" });
    expect(command.recoverByReplay).toBe(true);
    await expect(sendEcommerceCommand(scope, command, requestKey)).resolves.toEqual(details);
    expect(request.mock.calls[0][0]).toMatchObject({
      method: "PUT", data: { expectedVersion: "3", memberIds: [first, second] },
      headers: { "Idempotency-Key": requestKey }, expectedAuthSessionVersion: 9,
    });
    request.mockResolvedValueOnce({ data: { ...details, requestKey: first } });
    await expect(sendEcommerceCommand(scope, command, requestKey)).rejects.toThrow("does not match the command");
  });
});
