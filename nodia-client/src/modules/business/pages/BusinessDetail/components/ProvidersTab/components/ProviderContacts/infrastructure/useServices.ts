import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { sileo } from "sileo";
import useAuth from "../../../../../../../../../hooks/useAuth";
import { notifyHttpError } from "../../../../../../../../../config/httpFeedback";
import { canUseDemoMarketData, notifyDemoChange } from "../../../../../../../../../demo/demoQuerySync";
import i18n from "../../../../../../../../../translate";
import {
  createDemoSupplierContact,
  listDemoSupplierContacts,
  toggleDemoSupplierContact,
  updateDemoSupplierContact,
} from "../../../../../../../infrastructure/demoSupplierContacts";
import { demoSupplierErrorKey } from "../../../../../../../infrastructure/demoSuppliers";
import type { PaginationMeta } from "../../../../../../../infrastructure/types";
import {
  createContact,
  getContacts,
  toggleContact,
  updateContact,
} from "./services";
import type { ContactListParams, CreateContact, ProviderContactRow, UpdateContact } from "../types";
export const contactKeys = {
  provider: (userId: string, providerId: string) =>
    ["provider-contacts", userId, providerId] as const,
};
export function useContacts(providerId: string, params: ContactListParams, demoBusinessId?: string) {
  const { isSessionActive, user } = useAuth();
  return useQuery<{ data: ProviderContactRow[]; meta: PaginationMeta }>({
    queryKey: demoBusinessId ? ["demo", "business", demoBusinessId, "supplierContacts", providerId, params] :
      [...contactKeys.provider(user?.id ?? "", providerId), params],
    queryFn: ({ signal }) => demoBusinessId ? listDemoSupplierContacts(demoBusinessId, providerId, params, signal) :
      getContacts(providerId, params, signal),
    enabled: demoBusinessId ? canUseDemoMarketData() : isSessionActive,
    ...(demoBusinessId && { networkMode: "always", retry: false, meta: { errorNotification: "handled-locally" } }),
    placeholderData: keepPreviousData,
  });
}
type VisitDate = { visit_date?: string | null };

export function useContactMutations(providerId: string, demoBusinessId?: string) {
  const client = useQueryClient();
  const { user } = useAuth();
  const success = async () => {
    if (demoBusinessId && !canUseDemoMarketData()) return;
    sileo.success({ title: i18n.t("provider_contacts:saved") });
    if (demoBusinessId) await notifyDemoChange(client);
    else await client.invalidateQueries({
      queryKey: contactKeys.provider(user?.id ?? "", providerId),
    });
  };
  const failure = (error: unknown) => {
    if (!demoBusinessId) return notifyHttpError(error);
    const key = demoSupplierErrorKey(error);
    if (key && canUseDemoMarketData()) sileo.error({ title: i18n.t("core:server_error_toast"), description: i18n.t(key) });
  };
  const options = { ...(demoBusinessId && { networkMode: "always" as const }), retry: false, onSuccess: success, onError: failure };
  const create = useMutation({
    ...options,
    mutationFn: ({ visit_date, ...payload }: CreateContact & VisitDate): Promise<ProviderContactRow> => demoBusinessId ?
      createDemoSupplierContact(demoBusinessId, providerId, { ...payload, visit_date: visit_date ?? null }, payload.request_key) :
      createContact(providerId, payload),
  });
  const update = useMutation({
    ...options,
    mutationFn: ({ id, payload: { visit_date, ...payload } }: { id: string; payload: UpdateContact & VisitDate }): Promise<ProviderContactRow> => demoBusinessId ?
      updateDemoSupplierContact(demoBusinessId, providerId, id, payload.version, { ...payload, visit_date: visit_date ?? null }) :
      updateContact(providerId, id, payload),
  });
  const toggle = useMutation({
    ...options,
    mutationFn: ({
      id,
      version,
      active,
    }: {
      id: string;
      version: number;
      active: boolean;
    }): Promise<ProviderContactRow> => demoBusinessId ?
      toggleDemoSupplierContact(demoBusinessId, providerId, id, version, active) : toggleContact(providerId, id, version, active),
  });
  return { create, update, toggle };
}
