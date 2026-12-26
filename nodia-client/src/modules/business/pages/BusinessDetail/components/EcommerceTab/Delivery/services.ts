import { operationRead } from "../infrastructure/operationServices";
import { storePath } from "../infrastructure/services";
import type { EcommerceCommand, StoreScope } from "../types";
import { deliveryConfigSchema, deliveryConfigStateSchema, deliveryLocationsSchema, type DeliveryConfig, type DeliveryConfigState } from "./schemas";

const pathFor = (scope: StoreScope) => storePath(scope) + "/delivery-config";

export const readDeliveryConfig = (scope: StoreScope, signal: AbortSignal) =>
  operationRead(scope, pathFor(scope), {}, signal, deliveryConfigStateSchema);

export const readDeliveryLocations = async (scope: StoreScope, signal: AbortSignal) =>
  (await operationRead(scope, pathFor(scope) + "/locations", {}, signal, deliveryLocationsSchema)).items;

function parseReceipt(data: unknown, expectedVersion: string, draft: DeliveryConfig, publish: boolean) {
  const result = deliveryConfigStateSchema.parse(data);
  if (BigInt(result.version) !== BigInt(expectedVersion) + 1n ||
      JSON.stringify(result.draft) !== JSON.stringify(deliveryConfigSchema.parse(draft)) ||
      (publish && !result.publishedRevisionId)) {
    throw new Error("Delivery configuration receipt does not match the selected action");
  }
  return result;
}

export function saveDeliveryCommand(scope: StoreScope, expectedVersion: string, draft: DeliveryConfig): EcommerceCommand<DeliveryConfigState> {
  return {
    method: "PUT", path: pathFor(scope), storeId: scope.storeId,
    operation: "save_delivery_config", recoverByReplay: true,
    body: { businessId: scope.businessId, expectedVersion, config: draft },
    parse: data => parseReceipt(data, expectedVersion, draft, false),
  };
}

export function publishDeliveryCommand(scope: StoreScope, expectedVersion: string, draft: DeliveryConfig): EcommerceCommand<DeliveryConfigState> {
  return {
    method: "POST", path: pathFor(scope) + "/publications", storeId: scope.storeId,
    operation: "publish_delivery_config", recoverByReplay: true,
    body: { businessId: scope.businessId, expectedVersion },
    parse: data => parseReceipt(data, expectedVersion, draft, true),
  };
}
