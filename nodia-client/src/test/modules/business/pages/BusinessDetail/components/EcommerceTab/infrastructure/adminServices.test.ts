import { afterEach, describe, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import { apiPath } from "../../../../../../../../config/apiPath";
import {
  listDomains, listStaff, transitionDomainCommand, updateStaffCommand,
} from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/infrastructure/adminServices";

const scope = {
  actorId: "42",
  sessionVersion: 5,
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
};
const domain = {
  id: "8bf68bdb-1e15-40bb-9dd5-3c6778e402eb",
  businessId: scope.businessId,
  storeId: scope.storeId,
  hostname: "test.ecommerce.test",
  state: "pending_verification",
  version: "9223372036854775805",
  isCanonical: false,
  challenge: null,
  verifiedAt: null,
  tlsCheckedAt: null,
  revokedAt: null,
  lastErrorCode: null,
  verificationPending: false,
} as const;
const requestKey = "8c6abc4e-7c17-4ad4-8853-c6cb99d2a516";
const store = {
  id: scope.storeId, businessId: scope.businessId, displayName: "Tienda de prueba", state: "draft",
  version: "9223372036854775805", baseCurrency: "CLP", defaultLocale: "es-CL", timeZone: "America/Santiago",
  templateKey: "standard", templateVersion: 1, capabilities: ["store:read", "staff:manage"],
  canonicalHostname: null, hasPublication: false,
};

afterEach(() => vi.restoreAllMocks());

describe("Ecommerce admin contracts", () => {
  it("rejects a domain from another store even when the list identifies the current store", async () => {
    const { signal } = new AbortController();
    vi.spyOn(mainInstance, "get").mockResolvedValueOnce({ data: {
      storeId: scope.storeId, businessId: scope.businessId,
      items: [{ ...domain, storeId: "780e37fe-3c86-4731-9377-d7f5a5d6a30a" }],
    } });
    await expect(listDomains(scope, signal)).rejects.toThrow("does not match the requested store");
  });

  it("keeps the exact domain revision and rejects receipts for another domain", () => {
    const command = transitionDomainCommand(scope, domain, "revoke", "Retiro de prueba");
    expect(command.body).toEqual({ businessId: scope.businessId, expectedVersion: domain.version, reason: "Retiro de prueba" });
    expect(command.path).toBe(`/ecommerce/stores/${scope.storeId}/domains/${domain.id}/revoke`);
    expect(command.parse({ requestKey, domain }, requestKey)).toEqual(domain);
    expect(() => command.parse({
      requestKey, domain: { ...domain, id: "780e37fe-3c86-4731-9377-d7f5a5d6a30a" },
    }, requestKey)).toThrow("another domain");
  });

  it("pages collaborators under the current business, session and cursor", async () => {
    const userId = "9223372036854775804";
    const { signal } = new AbortController();
    const staff = [{ userId, name: null, capabilities: ["store:read"] }];
    const get = vi.spyOn(mainInstance, "get").mockResolvedValueOnce({ data: {
      storeId: scope.storeId, businessId: scope.businessId, items: staff, nextCursor: null,
    } });
    const page = await listStaff(scope, "9223372036854775803", signal);
    expect(page.items).toEqual(staff);
    expect(get).toHaveBeenCalledWith(apiPath(`/ecommerce/stores/${scope.storeId}/staff`), {
      params: { businessId: scope.businessId, cursor: "9223372036854775803" },
      signal,
      expectedAuthSessionVersion: scope.sessionVersion,
    });
  });

  it("preserves the order and payment grants returned with existing staff permissions", async () => {
    const capabilities = ["store:read", "store:manage", "catalog:write", "catalog:publish", "inventory:read",
      "orders:read", "orders:read_private", "orders:fulfill", "orders:cancel", "payments:read",
      "returns:manage", "inventory:restock", "refunds:manage", "refunds:reconcile",
      "finance:read", "settlements:import", "settlements:resolve", "finance:export",
      "notifications:read", "notifications:resend", "fiscal:read", "fiscal:register"];
    const userId = "17";
    vi.spyOn(mainInstance, "get").mockResolvedValueOnce({ data: {
      storeId: scope.storeId, businessId: scope.businessId, items: [{ userId, name: null, capabilities }], nextCursor: null,
    } });
    const page = await listStaff(scope, undefined, new AbortController().signal);
    const command = updateStaffCommand(scope, store.version, userId, page.items[0].capabilities);
    expect(command.body.capabilities).toEqual(capabilities);
  });

  it("rejects a permission receipt that targets an unrelated collaborator", () => {
    const command = updateStaffCommand(scope, store.version, "9223372036854775804", ["store:read"]);
    expect(() => command.parse({ requestKey, store, staff: { userId: "63", name: null, capabilities: [] } },
      requestKey)).toThrow("another collaborator");
  });
});
