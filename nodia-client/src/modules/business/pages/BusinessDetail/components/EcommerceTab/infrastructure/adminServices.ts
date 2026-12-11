import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { domainRecord, staffMember, storeDetail } from "../adminSchemas";
import type { DomainTransition, EditableSettings, StaffMember, StoreDetail, StoreTransition } from "../adminSchemas";
import type { EcommerceCommand, StoreScope } from "../types";
import { assertReceipt, assertStore, storePath } from "./services";

const detailReply = z.object({ store: storeDetail });
const linkedScope = { businessId: z.uuid(), storeId: z.uuid() };
const domainList = z.object({ ...linkedScope, items: z.array(domainRecord) });
const staffList = z.object({
  ...linkedScope,
  items: z.array(staffMember).max(50),
  nextCursor: z.string().regex(/^[1-9]\d{0,18}$/).nullable(),
});
const savedSettings = detailReply.extend({ requestKey: z.uuid() });
const savedDomain = z.object({ requestKey: z.uuid(), domain: domainRecord });
const savedStaff = savedSettings.extend({ staff: staffMember });

async function read<R extends z.ZodType>(
  scope: StoreScope, suffix: string, schema: R, signal: AbortSignal, params?: Record<string, string>,
): Promise<z.infer<R>> {
  const { data } = await mainInstance.get<unknown>(apiPath(storePath(scope) + suffix), {
    params: { ...params, businessId: scope.businessId },
    expectedAuthSessionVersion: scope.sessionVersion,
    signal,
  });
  return schema.parse(data);
}

function assertDetail(scope: StoreScope, store: StoreDetail) {
  assertStore(scope, { businessId: store.businessId, storeId: store.id });
}

export async function readStoreDetail(scope: StoreScope, signal: AbortSignal) {
  const reply = await read(scope, "", detailReply, signal);
  assertDetail(scope, reply.store);
  return reply.store;
}

export async function listDomains(scope: StoreScope, signal: AbortSignal) {
  const reply = await read(scope, "/domains", domainList, signal);
  assertStore(scope, reply);
  for (const domain of reply.items) assertStore(scope, domain);
  return reply.items;
}

export async function listStaff(scope: StoreScope, cursor: string | undefined, signal: AbortSignal) {
  const reply = await read(scope, "/staff", staffList, signal, cursor ? { cursor } : undefined);
  assertStore(scope, reply);
  return reply;
}

function parseSettings(scope: StoreScope, data: unknown, key: string) {
  const reply = savedSettings.parse(data);
  assertReceipt(key, reply);
  assertDetail(scope, reply.store);
  return reply.store;
}

export function editSettingsCommand(scope: StoreScope, expectedVersion: string, changes: Partial<EditableSettings>) {
  return {
    method: "PATCH",
    path: storePath(scope),
    operation: "update_store",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion, changes },
    parse: (data, key) => parseSettings(scope, data, key),
  } satisfies EcommerceCommand<StoreDetail>;
}

export function transitionStoreCommand(scope: StoreScope, expectedVersion: string, action: StoreTransition, reason: string) {
  return {
    method: "POST",
    path: storePath(scope) + "/transitions",
    operation: "transition_store",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion, action, ...(reason && { reason }) },
    parse: (data, key) => parseSettings(scope, data, key),
  } satisfies EcommerceCommand<StoreDetail>;
}

function parseDomain(scope: StoreScope, data: unknown, key: string, domainId?: string) {
  const reply = savedDomain.parse(data);
  assertReceipt(key, reply);
  assertStore(scope, reply.domain);
  if (domainId && reply.domain.id !== domainId) throw new Error("Ecommerce response has another domain");
  return reply.domain;
}

export function registerDomainCommand(scope: StoreScope, hostname: string) {
  return {
    method: "POST",
    path: storePath(scope) + "/domains",
    operation: "register_domain",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, hostname },
    parse: (data, key) => parseDomain(scope, data, key),
  } satisfies EcommerceCommand<z.infer<typeof domainRecord>>;
}

const domainOperations = {
  verify: "verify_domain",
  canonical: "set_canonical_domain",
  revoke: "revoke_domain",
  renew: "renew_domain_challenge",
} as const;

export function transitionDomainCommand(scope: StoreScope, domain: Pick<z.infer<typeof domainRecord>, "id" | "version">,
  action: DomainTransition, reason: string) {
  return {
    method: "POST",
    path: storePath(scope) + "/domains/" + domain.id + "/" + action,
    operation: domainOperations[action],
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion: domain.version, ...(reason && { reason }) },
    parse: (data, key) => parseDomain(scope, data, key, domain.id),
  } satisfies EcommerceCommand<z.infer<typeof domainRecord>>;
}

export function updateStaffCommand(scope: StoreScope, expectedVersion: string, userId: string, capabilities: StaffMember["capabilities"]) {
  return {
    method: "PUT",
    path: storePath(scope) + "/staff/" + userId,
    operation: "update_staff",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion, capabilities },
    parse: (data, key) => {
      const reply = savedStaff.parse(data);
      assertReceipt(key, reply);
      assertDetail(scope, reply.store);
      if (reply.staff.userId !== userId) throw new Error("Ecommerce response has another collaborator");
      return reply;
    },
  } satisfies EcommerceCommand<z.infer<typeof savedStaff>>;
}
