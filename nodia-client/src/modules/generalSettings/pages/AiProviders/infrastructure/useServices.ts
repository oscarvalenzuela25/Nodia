import { getAiApiKeys, createAiApiKey, updateAiApiKey, deleteAiApiKey } from "./services";
import type { GetAiApiKeysParams } from "./types";
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient, type QueryFunctionContext, type QueryKey } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import useAuthStore, { hasValidatedSession } from "../../../../../store/authStore";
import {
  getAiProviders,
  createAiProvider,
  updateAiProvider,
  getAiProvidersHealth,
  getAiProviderEvents,
  getSelectableModels,
  getSupportedAiProviders,
  getAiProviderCatalog,
  syncAiProviderModels,
  startGeminiAgenticLogin,
  getCurrentGeminiAgenticLogin,
  getGeminiAgenticLoginStatus,
  submitGeminiAgenticCode,
  cancelGeminiAgenticLogin,
} from "./services";
import type {
  GetAiProvidersParams,
  CreateAiProviderPayload,
  UpdateAiProviderPayload,
  GetAiProviderEventsParams,
  GetSelectableModelsParams,
  AiProvidersHealthResponse,
} from "./types";
import { agenticLoginIsActive } from "./agenticLogin";

export const useStartGeminiAgenticLogin = () => useMutation({ mutationFn: startGeminiAgenticLogin, retry: false, gcTime: 0 });
export const useSubmitGeminiAgenticCode = () => useMutation({ mutationFn: submitGeminiAgenticCode, retry: false, gcTime: 0 });
export const useCancelGeminiAgenticLogin = () => useMutation({ mutationFn: cancelGeminiAgenticLogin, retry: false, gcTime: 0 });
export const useCurrentGeminiAgenticLogin = (enabled: boolean) => {
  const authenticated = useAuthStore(hasValidatedSession);
  return useQuery({
    queryKey: ["gemini-agentic-login", "current"], queryFn: getCurrentGeminiAgenticLogin,
    enabled: enabled && authenticated, retry: false, gcTime: 0, refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
};
export const useGeminiAgenticLoginStatus = (id: string | null) => {
  const authenticated = useAuthStore(hasValidatedSession);
  return useQuery({
    queryKey: ["gemini-agentic-login", id], queryFn: () => getGeminiAgenticLoginStatus(id!),
    enabled: Boolean(id) && authenticated, retry: false, gcTime: 0, refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (query) => !hasValidatedSession(useAuthStore.getState()) || query.state.error ? false
      : agenticLoginIsActive(query.state.data) || !query.state.data ? 2000 : false,
  });
};

export const useAiProviderCatalog = () => {
  return useQuery({
    queryKey: ["ai-provider-catalog"],
    queryFn: () => getAiProviderCatalog(),
    staleTime: 1000 * 60 * 10, // 10 minutes
  });
};

export const useSyncAiProviderModels = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      args:
        | string
        | { id: string; persist?: boolean; mode?: string; engine?: string }
    ) => {
      if (typeof args === "string") {
        return syncAiProviderModels(args);
      }
      return syncAiProviderModels(args.id, args.persist, args.mode, args.engine);
    },
    onSuccess: (_data, variables) => {
      const shouldPersist =
        typeof variables === "string" || variables.persist !== false;
      if (shouldPersist) {
        queryClient.invalidateQueries({ queryKey: ["ai-providers"] });
        queryClient.invalidateQueries({ queryKey: ["ai-providers-health"] });
      }
    },
  });
};

export const useSupportedAiProviders = () => {
  return useQuery({
    queryKey: ["ai-supported-providers"],
    queryFn: () => getSupportedAiProviders(),
    staleTime: 1000 * 60 * 10, // 10 minutes
  });
};

export const useAiProviders = (params?: GetAiProvidersParams) => {
  return useQuery({
    queryKey: ["ai-providers", params],
    queryFn: () => getAiProviders(params),
  });
};

// One HTTP response and one cache entry for badges, alerts and session panels.
const providerHealthOptions = queryOptions({
  queryKey: ["ai-providers-health"],
  queryFn: ({ signal }: QueryFunctionContext) => getAiProvidersHealth(signal),
  staleTime: 120_000,
  retry: false,
  retryOnMount: false,
  refetchOnReconnect: false,
  refetchInterval: (query) => {
    const error = query.state.error;
    // A rejected Nodia session/permission needs authentication or explicit retry,
    // not another background request. Provider outages retain the normal cadence.
    const authenticationRejected = isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0);
    return hasValidatedSession(useAuthStore.getState()) && !authenticationRejected ? 120_000 : false;
  },
});

export const useAiProvidersHealth = (options?: { enabled?: boolean }) => {
  const authenticated = useAuthStore(hasValidatedSession);
  return useQuery({ ...providerHealthOptions, enabled: authenticated && (options?.enabled ?? true) });
};

export const useAiProviderEvents = (params?: GetAiProviderEventsParams) => {
  return useQuery({
    queryKey: ["ai-provider-events", params],
    queryFn: () => getAiProviderEvents(params),
  });
};

export const useSelectableModels = (params?: GetSelectableModelsParams, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ["ai-selectable-models", params],
    queryFn: () => getSelectableModels(params),
    enabled: options?.enabled ?? true,
  });
};

function usesProviderSelection([root, resource, , section]: QueryKey) {
  if (root === "ai-selectable-models") return true;
  if (root === "invoice") return resource === "verify-ia-providers" || resource === "selectable-models";
  if (root === "nodia-ai") return section === "connections" || section === "eligibility";
  if (root === "nodiaCv") return section === "generation-catalog" || section === "generation-eligibility";
  return root === "teacher" && typeof section === "string" && (
    section === "connections" || section === "flashcards/proposals/eligibility" ||
    /^connections\/[^/]+\/(?:eligibility|models)$/.test(section)
  );
}

function refreshProviderConfiguration(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ["ai-providers-health"] });
  void queryClient.invalidateQueries({ predicate: (query) => usesProviderSelection(query.queryKey) });
  // The list is the authority for activity and the promoted default. Health may take longer.
  return queryClient.invalidateQueries({ queryKey: ["ai-providers"] });
}

export const useCreateAiProvider = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAiProviderPayload) => createAiProvider(payload),
    onSuccess: () => refreshProviderConfiguration(queryClient),
  });
};

export const useUpdateAiProvider = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
      data,
    }: {
      id: string;
      payload?: UpdateAiProviderPayload;
      data?: UpdateAiProviderPayload;
    }) => updateAiProvider(id, (payload || data)!),
    retry: false,
    onSuccess: () => refreshProviderConfiguration(queryClient),
  });
};


export const useGeminiEngines = (options?: { enabled?: boolean }) => {
  const authenticated = useAuthStore(hasValidatedSession);
  return useQuery({
    ...providerHealthOptions,
    enabled: authenticated && (options?.enabled ?? true),
    select: (health: AiProvidersHealthResponse) => health.engines ?? null,
  });
};

export const useAiApiKeys = (params: GetAiApiKeysParams) => useQuery({
  queryKey: ["ai-api-keys", params] as const,
  queryFn: () => getAiApiKeys(params),
  placeholderData: (previous, query) => query?.queryKey[1].q?.provider_id_eq === params.q?.provider_id_eq
    ? previous
    : undefined,
});
const useRefreshApiConnections = () => {
  const client = useQueryClient();
  return async () => { await Promise.all(["ai-api-keys", "ai-providers", "ai-providers-health", "ai-selectable-models"].map((key) => client.invalidateQueries({ queryKey: [key] }))); };
};
export const useCreateAiApiKey = () => useMutation({ mutationFn: (payload: import("./types").CreateAiApiKeyPayload) => createAiApiKey(payload), gcTime: 0, onSuccess: useRefreshApiConnections() });
export const useUpdateAiApiKey = () => useMutation({ mutationFn: ({ id, payload }: { id: string; payload: import("./types").UpdateAiApiKeyPayload }) => updateAiApiKey(id, payload), onSuccess: useRefreshApiConnections() });
export const useDeleteAiApiKey = () => useMutation({ mutationFn: (id: string) => deleteAiApiKey(id), onSuccess: useRefreshApiConnections() });
