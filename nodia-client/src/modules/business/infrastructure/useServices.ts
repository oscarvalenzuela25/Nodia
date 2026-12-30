import { businessKeys, productKeys, providerKeys, invoiceKeys, productLogKeys, normalizeProductParams, normalizeProviderParams } from "./queryKeys";
export { businessKeys, productKeys, providerKeys, invoiceKeys, productLogKeys } from "./queryKeys";
import useAuth from "../../../hooks/useAuth";
import { useContext, useEffect } from "react";
import { claimHttpErrorNotification, getHttpErrorMessage, notifyHttpError } from "../../../config/httpFeedback";
import { invoiceAiAnalysisMessageKey } from "./invoiceAiFailure";
import type { AxiosError } from "axios";
import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { sileo } from "sileo";
import i18n from "../../../translate";
import { canUseDemoMarketData, demoStorageErrorKey, notifyDemoChange } from "../../../demo/demoQuerySync";
import { DemoStorageError } from "../../../demo/demoStorage";
import { BusinessDemoCatalogContext, type BusinessDemoCatalog } from "./demoBusinessCatalogContext";
import type { DemoProductImageChange } from "./demoProductImage";
import type { GetProductsResponse, ProductWithLocalPhoto } from "./types";
import {
  getBusinesses,
  getBusinessById,
  createBusiness,
  updateBusiness,
  assignCollaborators,
  getProviders,
  createProvider,
  updateProvider,
  bulkCreateProviders,
  bulkUpdateProviders,
  getInvoices,
  createInvoice,
  updateInvoice,
  analyzeInvoice,
  verifyIaProviders,
  getInvoiceSelectableModels,
  createInvoiceWithFile,
  getProducts,
  getProductAvailability,
  createProduct,
  updateProduct,
  bulkCreateProducts,
  bulkUpdateProducts,
  getProductLogs,
  queryProductLogs,
  exportProductsCsv,
  exportProvidersCsv,
  importProviders,
} from "./services";
import type {
  AssignCollaboratorsPayload,
  BusinessEntity,
  GetBusinessesParams,
  InvoiceSelectableModelsParams,
} from "./types";



export const useBusinesses = (
  params?: GetBusinessesParams,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();
  return useQuery({
    queryKey: businessKeys.list(params),
    queryFn: () => getBusinesses(params),
    placeholderData: keepPreviousData,
    enabled: isSessionActive && (options?.enabled ?? true),
  });
};

export const useBusiness = (
  id?: string,
  options?: { enabled?: boolean; refetchOnMount?: "always" }
) => {
  const { isSessionActive } = useAuth();
  return useQuery({
    queryKey: businessKeys.detail(id ?? ""),
    queryFn: () => getBusinessById(id!),
    enabled: isSessionActive && Boolean(id) && (options?.enabled ?? true),
    ...(options?.refetchOnMount && { refetchOnMount: options.refetchOnMount }),
  });
};

export const useCreateBusiness = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Partial<BusinessEntity>) => createBusiness(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: businessKeys.lists() });
      sileo.success({
        title: i18n.t("business:created_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useUpdateBusiness = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<BusinessEntity>;
    }) => updateBusiness(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:updated_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useAssignCollaborators = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      businessId,
      payload,
    }: {
      businessId: string;
      payload: AssignCollaboratorsPayload;
      successTitle?: string;
    }) => assignCollaborators(businessId, payload),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title:
          variables.successTitle ||
          i18n.t("business:collaborators_assigned_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

// ----------------------------------------------------
// Product Hooks
// ----------------------------------------------------




export const useProducts = (
  params?: import("./types").GetProductsParams,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();
  const local = useContext(BusinessDemoCatalogContext);
  const normalizedParams = normalizeProductParams(params);
  const localScope = local && params?.q?.business_id_eq === local.businessId;
  return useQuery<GetProductsResponse<ProductWithLocalPhoto>>({
    queryKey: local ? ["demo", "business-products", local.businessId, normalizedParams] : productKeys.list(normalizedParams),
    queryFn: ({ signal }) => {
      if (!local) return getProducts(normalizedParams);
      if (normalizedParams?.q?.business_id_eq !== local.businessId) throw new DemoStorageError("conflict");
      return local.list(normalizedParams, signal);
    },
    placeholderData: local ? (data, previous) => previous?.queryKey[2] === local.businessId ? data : undefined : keepPreviousData,
    enabled: (local ? Boolean(localScope) && canUseDemoMarketData() : isSessionActive) && (options?.enabled ?? true),
    ...(local && { networkMode: "always" as const, retry: false, meta: { errorNotification: "handled-locally" } }),
  });
};

export const useProductAvailability = (businessId: string) => {
  const { isSessionActive } = useAuth();
  const query = useQuery({ queryKey: [...productKeys.all, "availability", businessId], queryFn: () => getProductAvailability(businessId), enabled: isSessionActive && Boolean(businessId) });
  useEffect(() => { if (query.error) notifyHttpError(query.error); }, [query.error]);
  return query;
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  const local = useContext(BusinessDemoCatalogContext);

  return useMutation({
    ...(local && { networkMode: "always" as const }),
    mutationFn: ({ demoPhoto, ...payload }: import("./types").CreateProductPayload & { demoPhoto?: DemoProductImageChange }) => {
      if (!local) {
        if (demoPhoto) throw new DemoStorageError("conflict");
        return createProduct(payload);
      }
      if (payload.business_id !== local.businessId) throw new DemoStorageError("conflict");
      return local.create(payload, demoPhoto);
    },
    onSuccess: async () => {
      if (local) {
        await notifyDemoChange(queryClient);
        if (canUseDemoMarketData()) sileo.success({ title: i18n.t("business:product_created_success") });
        return;
      }
      await queryClient.invalidateQueries({ queryKey: productKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:product_created_success"),
      });
    },
    onError: (error: unknown) => {
      if (local) { notifyCatalogError(local, error); return; }
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();
  const local = useContext(BusinessDemoCatalogContext);

  return useMutation({
    ...(local && { networkMode: "always" as const }),
    mutationFn: ({
      id,
      payload,
      demoPhoto,
    }: {
      id: string;
      payload: import("./types").UpdateProductPayload;
      demoPhoto?: DemoProductImageChange;
    }) => {
      if (local) return local.update(local.businessId, id, payload, demoPhoto);
      if (demoPhoto) throw new DemoStorageError("conflict");
      return updateProduct(id, payload);
    },
    onSuccess: async () => {
      if (local) {
        await notifyDemoChange(queryClient);
        if (canUseDemoMarketData()) sileo.success({ title: i18n.t("business:product_updated_success") });
        return;
      }
      await queryClient.invalidateQueries({ queryKey: productKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      await queryClient.invalidateQueries({ queryKey: productLogKeys.all });
      sileo.success({
        title: i18n.t("business:product_updated_success"),
      });
    },
    onError: (error: unknown) => {
      if (local) { notifyCatalogError(local, error); return; }
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

function notifyCatalogError(catalog: BusinessDemoCatalog, error: unknown) {
  if (!canUseDemoMarketData()) return;
  const key = catalog.errorKey(error) ?? demoStorageErrorKey(error);
  if (key) sileo.error({ title: i18n.t(key) });
}

export const useBulkCreateProducts = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (items: import("./types").CreateProductPayload[]) =>
      bulkCreateProducts(items),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: productKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:products_bulk_created_success", {
          count: data.length,
        }),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useBulkUpdateProducts = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (items: import("./types").BulkUpdateProductItemPayload[]) =>
      bulkUpdateProducts(items),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: productKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      await queryClient.invalidateQueries({ queryKey: productLogKeys.all });
      sileo.success({
        title: i18n.t("business:products_bulk_updated_success", {
          count: data.length,
        }),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

// ----------------------------------------------------
// Provider Hooks
// ----------------------------------------------------




export const useProviders = (
  params?: import("./types").GetProvidersParams,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();
  const normalizedParams = normalizeProviderParams(params);
  return useQuery({
    queryKey: providerKeys.list(normalizedParams),
    queryFn: () => getProviders(normalizedParams),
    placeholderData: keepPreviousData,
    enabled: isSessionActive && (options?.enabled ?? true),
  });
};

export const useCreateProvider = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: import("./types").CreateProviderPayload) =>
      createProvider(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: providerKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:provider_created_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useUpdateProvider = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: import("./types").UpdateProviderPayload;
    }) => updateProvider(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: providerKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:provider_updated_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useBulkCreateProviders = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (items: import("./types").CreateProviderPayload[]) =>
      bulkCreateProviders(items),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: providerKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:providers_bulk_created_success", {
          count: data.length,
        }),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useBulkUpdateProviders = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (items: import("./types").BulkUpdateProviderItemPayload[]) =>
      bulkUpdateProviders(items),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: providerKeys.all });
      await queryClient.invalidateQueries({ queryKey: businessKeys.all });
      sileo.success({
        title: i18n.t("business:providers_bulk_updated_success", {
          count: data.length,
        }),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

// ----------------------------------------------------
// Invoice Hooks
// ----------------------------------------------------


export const useInvoices = (
  params?: import("./types").GetInvoicesParams,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: () => getInvoices(params),
    placeholderData: keepPreviousData,
    enabled: isSessionActive && (options?.enabled ?? true),
  });
};

export const useCreateInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: import("./types").CreateInvoicePayload) =>
      createInvoice(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      sileo.success({
        title: i18n.t("business:invoice_created_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useUpdateInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: import("./types").UpdateInvoicePayload;
    }) => updateInvoice(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      sileo.success({
        title: i18n.t("business:invoice_updated_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};

export const useAnalyzeInvoice = () => {
  return useMutation({
    retry: false,
    mutationFn: (params: import("./types").AnalyzeInvoiceParams) =>
      analyzeInvoice(params),
    onSuccess: (data, variables) => {
      if (variables.signal?.aborted || variables.isCurrent?.() === false) return;
      sileo.success({
        title: i18n.t("business:invoice_analyzed_success", {
          count: data.data?.items?.length || 0,
        }),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>, variables) => {
      if (variables.signal?.aborted || variables.isCurrent?.() === false) return;
      if (!claimHttpErrorNotification(error)) return;
      const serverMessage = getHttpErrorMessage(error);
      const runtimeMessage = invoiceAiAnalysisMessageKey(error);
      const status = error.response?.status;

      let title = i18n.t("core:server_error_toast");
      if (status === 503) {
        title = i18n.t("business:ai_service_unavailable_title");
      } else if (status === 429) {
        title = i18n.t("business:ai_rate_limit_title");
      }

      sileo.error({
        title,
        description:
          runtimeMessage ? i18n.t(runtimeMessage) : serverMessage || i18n.t("business:ai_service_error_generic"),
      });
    },
  });
};

export const useVerifyIaProviders = (options?: { enabled?: boolean; mode?: import("./types").InvoiceAiConnectionMode }) => {
  const { isSessionActive } = useAuth();

  return useQuery({
    queryKey: ["invoice", "verify-ia-providers", options?.mode ?? null],
    queryFn: () => verifyIaProviders(options?.mode),
    placeholderData: keepPreviousData,
    enabled: isSessionActive && (options?.enabled ?? true),
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });
};

export const useInvoiceSelectableModels = (params: InvoiceSelectableModelsParams | null) => {
  const { isSessionActive, sessionVersion } = useAuth();
  return useQuery({
    queryKey: ["invoice", "selectable-models", sessionVersion, params],
    queryFn: params ? ({ signal }) => getInvoiceSelectableModels(params, signal) : skipToken,
    enabled: isSessionActive && params !== null,
  });
};

export const useCreateInvoiceWithFile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: import("./types").CreateInvoiceWithFileParams) =>
      createInvoiceWithFile(params),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      sileo.success({
        title: i18n.t("business:invoice_created_success"),
      });
    },
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("core:server_error_toast"),
        description: serverMessage,
      });
    },
  });
};



export const useProductLogs = (
  params?: import("./types").GetProductLogsParams,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();

  return useQuery({
    queryKey: productLogKeys.list(params),
    queryFn: () => getProductLogs(params),
    enabled: isSessionActive && (options?.enabled ?? true),
    placeholderData: keepPreviousData,
  });
};

export const useQueryProductLogs = (
  payload?: import("./types").QueryProductLogsPayload,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();

  return useQuery({
    queryKey: [...productLogKeys.all, "query", payload] as const,
    queryFn: () => queryProductLogs(payload!),
    enabled: isSessionActive && (options?.enabled ?? true) && Boolean(payload),
    placeholderData: keepPreviousData,
  });
};

export const useExportProductsCsv = () => {
  return useMutation({
    mutationFn: (params?: import("./types").ExportProductsParams) =>
      exportProductsCsv(params),
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("business:download_error"),
        description: serverMessage,
      });
    },
  });
};

export const useImportProviders = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importProviders,
    onSuccess: (data) => {
      sileo.success({ title: i18n.t('business:provider_csv_import_success', { count: data.providers, contacts: data.contacts }) });
      void queryClient.invalidateQueries({ queryKey: providerKeys.all });
      void queryClient.invalidateQueries({ queryKey: businessKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['provider-contacts'] });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      if (!claimHttpErrorNotification(error)) return;
      sileo.error({ title: i18n.t('core:server_error_toast'), description: getHttpErrorMessage(error) });
    },
  });
};

export const useExportProvidersCsv = () => {
  return useMutation({
    mutationFn: (params?: import('./types').ExportProvidersParams) =>
      exportProvidersCsv(params),
    onError: (error: AxiosError<{ message?: string; error?: string }>) => {
      if (!claimHttpErrorNotification(error)) return;
      const serverMessage = getHttpErrorMessage(error);
      sileo.error({
        title: i18n.t("business:download_error"),
        description: serverMessage || i18n.t('core:server_error_toast'),
      });
    },
  });
};
