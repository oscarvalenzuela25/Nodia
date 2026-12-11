import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { listingDraftPayload } from "../listingDraft";
import { listingDetail, listingSummary, skuCandidate } from "../listingSchemas";
import type { ListingDetail, ListingForm, ListingStatus } from "../listingSchemas";
import type { EcommerceCommand, StoreScope } from "../types";
import { assertReceipt, assertStore, storePath } from "./services";

const nextCursor = z.string().min(1).max(2048).nullable();
const listingsPage = z.object({ items: z.array(listingSummary).max(20), nextCursor });
const candidatesPage = z.object({ items: z.array(skuCandidate).max(20), nextCursor });
const savedListing = listingDetail.safeExtend({ requestKey: z.uuid() });

export type ListingFilter = { q: string; status: ListingStatus; cursor?: string };

const listingsPath = (scope: StoreScope, id?: string) => storePath(scope) + "/listings" + (id ? "/" + id : "");

async function read<R extends z.ZodType>(scope: StoreScope, path: string, schema: R, signal: AbortSignal, params?: object) {
  const { data } = await mainInstance.get<unknown>(apiPath(path), {
    params: { ...params, businessId: scope.businessId },
    expectedAuthSessionVersion: scope.sessionVersion,
    signal,
  });
  return schema.parse(data);
}

export async function listEcommerceListings(scope: StoreScope, filters: ListingFilter, signal: AbortSignal) {
  const result = await read(scope, listingsPath(scope), listingsPage, signal, { limit: 20, ...filters });
  for (const item of result.items) assertStore(scope, item);
  return result;
}

export async function readEcommerceListing(scope: StoreScope, listingId: string, signal: AbortSignal) {
  const result = await read(scope, listingsPath(scope, listingId), listingDetail, signal);
  assertListing(scope, result, listingId);
  return result;
}

export function listSkuCandidates(scope: StoreScope, q: string, cursor: string | undefined, signal: AbortSignal) {
  return read(scope, storePath(scope) + "/sku-candidates", candidatesPage, signal, { limit: 20, q, cursor });
}

function assertListing(scope: StoreScope, listing: ListingDetail, listingId?: string) {
  assertStore(scope, listing);
  if (listingId && listing.id !== listingId) throw new Error("Ecommerce response has another listing");
}

export function archiveListingCommand(scope: StoreScope, listingId: string, expectedVersion: string) {
  return {
    method: "POST",
    path: listingsPath(scope, listingId) + "/archive",
    operation: "archive_listing",
    storeId: scope.storeId,
    body: { businessId: scope.businessId, expectedVersion },
    parse: (data, key) => {
      const result = savedListing.parse(data);
      assertReceipt(key, result);
      assertListing(scope, result, listingId);
      return result;
    },
  } satisfies EcommerceCommand<ListingDetail>;
}

export function saveListingCommand(scope: StoreScope, values: ListingForm, current?: Pick<ListingDetail, "id" | "version">) {
  return {
    method: current ? "PUT" : "POST",
    path: listingsPath(scope, current?.id),
    operation: current ? "update_listing" : "create_listing",
    storeId: scope.storeId,
    body: {
      ...listingDraftPayload(values),
      businessId: scope.businessId,
      ...(current && { expectedVersion: current.version }),
    },
    parse: (data, key) => {
      const result = savedListing.parse(data);
      assertReceipt(key, result);
      assertListing(scope, result, current?.id);
      return result;
    },
  } satisfies EcommerceCommand<ListingDetail>;
}
