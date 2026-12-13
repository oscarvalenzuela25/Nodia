import { z } from "zod";
import { mainInstance } from "../../../../../../../config/api";
import { apiPath } from "../../../../../../../config/apiPath";
import { attributesSummary, collectionDetail, collectionPage, listingAttributes } from "../organizationSchemas";
import type {
  AttributeDefinition, AttributeMapping, AttributesSummary, AttributeValue, CollectionAction,
  CollectionDetail, CollectionForm, ListingAttributes,
} from "../organizationSchemas";
import type { EcommerceCommand, StoreScope } from "../types";
import { assertReceipt, assertStore, storePath } from "./services";

const receipt = z.object({ requestKey: z.uuid() });
const collections = (scope: StoreScope, id?: string) => storePath(scope) + "/collections" + (id ? "/" + id : "");
const attributes = (scope: StoreScope) => storePath(scope) + "/attributes";
const attributesForListing = (scope: StoreScope, id: string) => storePath(scope) + "/listings/" + id + "/attributes";

async function read<Result extends { businessId: string; storeId: string }>(
  scope: StoreScope, path: string, schema: z.ZodType<Result>, signal: AbortSignal, query?: object,
) {
  const { data } = await mainInstance.get<unknown>(apiPath(path), {
    signal, expectedAuthSessionVersion: scope.sessionVersion,
    params: { ...query, businessId: scope.businessId },
  });
  const result = schema.parse(data);
  assertStore(scope, result);
  return result;
}

function parseSaved<Result extends { businessId: string; storeId: string }>(
  scope: StoreScope, schema: z.ZodType<Result>, data: unknown, key: string,
) {
  assertReceipt(key, receipt.parse(data));
  const result = schema.parse(data);
  assertStore(scope, result);
  return result;
}

function checkId<Result>(result: Result, expected: string, id: string) {
  if (expected !== id) throw new Error("Ecommerce response does not match the requested resource");
  return result;
}

export function listCollections(scope: StoreScope, q: string, cursor: string | undefined, signal: AbortSignal) {
  return read(scope, collections(scope), collectionPage, signal, { q, cursor, limit: 20 });
}

export async function readCollection(scope: StoreScope, id: string, preview: boolean, signal: AbortSignal) {
  const result = await read(scope, collections(scope, id) + (preview ? "/preview" : ""), collectionDetail, signal);
  return checkId(result, id, result.id);
}

export function saveCollectionCommand(
  scope: StoreScope, { title, slug, description, members }: CollectionForm, current?: Pick<CollectionDetail, "id" | "version">,
): EcommerceCommand<CollectionDetail> {
  return {
    method: current ? "PUT" : "POST",
    path: collections(scope, current?.id),
    operation: current ? "edit_collection" : "create_collection",
    storeId: scope.storeId, recoverByReplay: true,
    body: {
      businessId: scope.businessId, title, slug, description: description || null,
      memberIds: members.map(member => member.listingId),
      ...(current && { expectedVersion: current.version }),
    },
    parse: (data, key) => {
      const result = parseSaved(scope, collectionDetail, data, key);
      return current ? checkId(result, current.id, result.id) : result;
    },
  };
}

export function changeCollectionPublicationCommand(
  scope: StoreScope, { id, version }: Pick<CollectionDetail, "id" | "version">, action: CollectionAction,
): EcommerceCommand<CollectionDetail> {
  return {
    method: "POST", path: collections(scope, id) + "/publications",
    operation: `${action}_collection`, storeId: scope.storeId, recoverByReplay: true,
    body: { businessId: scope.businessId, expectedVersion: version, action },
    parse: (data, key) => {
      const result = parseSaved(scope, collectionDetail, data, key);
      return checkId(result, id, result.id);
    },
  };
}

export function readAttributes(scope: StoreScope, signal: AbortSignal) {
  return read(scope, attributes(scope), attributesSummary, signal);
}

export async function readListingAttributes(scope: StoreScope, id: string, signal: AbortSignal) {
  const result = await read(scope, attributesForListing(scope, id), listingAttributes, signal);
  return checkId(result, id, result.listingId);
}

export function saveAttributeDefinitionsCommand(
  scope: StoreScope, expectedVersion: string, definitions: AttributeDefinition[],
): EcommerceCommand<AttributesSummary> {
  return {
    method: "PUT", path: attributes(scope), operation: "edit_attribute_definitions",
    storeId: scope.storeId, recoverByReplay: true,
    body: {
      businessId: scope.businessId, expectedVersion,
      definitions: definitions.map(definition => definition.type === "quantity" ? { ...definition, terms: [] } : definition),
    },
    parse: (data, key) => parseSaved(scope, attributesSummary, data, key),
  };
}

export function saveListingAttributesCommand(
  scope: StoreScope, listingId: string, expectedVersion: string, values: AttributeValue[], mappings: AttributeMapping[],
): EcommerceCommand<ListingAttributes> {
  return {
    method: "PUT", path: attributesForListing(scope, listingId), operation: "edit_listing_attributes",
    storeId: scope.storeId, recoverByReplay: true,
    body: { businessId: scope.businessId, expectedVersion, values, mappings },
    parse: (data, key) => {
      const result = parseSaved(scope, listingAttributes, data, key);
      return checkId(result, listingId, result.listingId);
    },
  };
}

export function publishAttributesCommand(scope: StoreScope, expectedVersion: string): EcommerceCommand<AttributesSummary> {
  return {
    method: "POST", path: attributes(scope) + "/publications", operation: "publish_attributes",
    storeId: scope.storeId, recoverByReplay: true,
    body: { businessId: scope.businessId, expectedVersion },
    parse: (data, key) => parseSaved(scope, attributesSummary, data, key),
  };
}
