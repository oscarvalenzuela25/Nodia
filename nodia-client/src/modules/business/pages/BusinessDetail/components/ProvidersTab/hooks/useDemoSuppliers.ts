import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sileo } from "sileo";
import { canUseDemoMarketData, notifyDemoChange } from "../../../../../../../demo/demoQuerySync";
import i18n from "../../../../../../../translate";
import { demoSupplierErrorKey, listDemoSuppliers, saveDemoSupplier } from "../../../../../infrastructure/demoSuppliers";

type SupplierWrite = { values: Parameters<typeof saveDemoSupplier>[1]; previous?: Parameters<typeof saveDemoSupplier>[2] };

export default function useDemoSuppliers(
  businessId: string,
  options: { page: number; limit: number; search: string; active?: boolean },
  demo: boolean,
) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["demo", "business", businessId, "suppliers", options],
    queryFn: ({ signal }) => listDemoSuppliers(businessId, options, signal),
    enabled: demo && canUseDemoMarketData(),
    networkMode: "always",
    placeholderData: keepPreviousData,
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const write = useMutation({
    mutationFn: (input: SupplierWrite) =>
      saveDemoSupplier(businessId, input.values, input.previous),
    networkMode: "always",
    retry: false,
    onSuccess: async (_record, { previous }) => {
      if (!canUseDemoMarketData()) return;
      sileo.success({ title: i18n.t(previous ? "business:provider_updated_success" : "business:provider_created_success") });
      await notifyDemoChange(client);
    },
    onError: error => {
      const key = demoSupplierErrorKey(error);
      if (key && canUseDemoMarketData()) sileo.error({ title: i18n.t("core:server_error_toast"), description: i18n.t(key) });
    },
  });
  return { query, write };
}
