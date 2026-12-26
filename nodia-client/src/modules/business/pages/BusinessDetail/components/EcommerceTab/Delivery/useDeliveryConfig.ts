import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useEcommerceWrite } from "../hooks/useEcommerceWrite";
import { useOperationQuery } from "../hooks/useOperationQuery";
import { operationKeys } from "../infrastructure/operationServices";
import { ownsEcommerceSession } from "../infrastructure/useServices";
import type { StoreScope } from "../types";
import type { DeliveryConfig, DeliveryConfigState } from "./schemas";
import { publishDeliveryCommand, readDeliveryConfig, readDeliveryLocations, saveDeliveryCommand } from "./services";

export function useDeliveryConfig(scope: StoreScope, canRead: boolean) {
  const client = useQueryClient();
  const running = useRef(false);
  const key = operationKeys(scope, "delivery-config");
  const query = useOperationQuery(scope, ["delivery-config"], canRead, signal => readDeliveryConfig(scope, signal));
  const locations = useOperationQuery(scope, ["delivery-config", "locations"], canRead, signal => readDeliveryLocations(scope, signal));
  const { save: writeDraft, retry: retryDraft, ...save } =
    useEcommerceWrite<DeliveryConfigState>(scope, "business:ecommerce.delivery_settings.save_success");
  const { save: writePublication, retry: retryPublication, ...publish } =
    useEcommerceWrite<DeliveryConfigState>(scope, "business:ecommerce.delivery_settings.publish_success");
  const saveDisabled = !canRead || save.disabled || publish.uncertain || publish.pending;
  const publishDisabled = !canRead || publish.disabled || save.uncertain || save.pending;

  const run = async (action: () => Promise<DeliveryConfigState | undefined>) => {
    if (running.current) return undefined;
    running.current = true;
    try {
      const result = await action();
      if (result) {
        await client.cancelQueries({ queryKey: key, exact: true });
        if (!ownsEcommerceSession(scope)) return undefined;
        client.setQueryData<DeliveryConfigState>(key, previous =>
          previous && BigInt(previous.version) > BigInt(result.version) ? previous : result);
      }
      return result;
    } finally {
      running.current = false;
    }
  };

  return {
    query,
    locations,
    save: {
      ...save,
      disabled: saveDisabled,
      submit: (config: DeliveryConfig, version: string) => saveDisabled
        ? Promise.resolve(undefined) : run(() => writeDraft(saveDeliveryCommand(scope, version, config))),
      retry: () => saveDisabled ? Promise.resolve(undefined) : run(retryDraft),
    },
    publish: {
      ...publish,
      disabled: publishDisabled,
      submit: (version: string, draft: DeliveryConfig) => publishDisabled
        ? Promise.resolve(undefined) : run(() => writePublication(publishDeliveryCommand(scope, version, draft))),
      retry: () => publishDisabled ? Promise.resolve(undefined) : run(retryPublication),
    },
  };
}
