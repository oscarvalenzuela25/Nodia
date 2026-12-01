import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import useAuth from "../../../hooks/useAuth";
import { getProviders, getInvoices } from "./services";
import { getDemoInvoices } from "./demoBusinessAccountingReads";
import { listDemoSuppliers } from "./demoSuppliers";
import { isDemoPreviewEnabled } from "../../../routes/demoPolicy";
import type { GetProvidersResponse } from "./types";

const useSearch = () => {
  const [input, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const trimmedInput = input.trim();
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(trimmedInput), 300);
    return () => clearTimeout(timer);
  }, [trimmedInput]);
  return { search: debouncedSearch, setSearch };
};

export const usePagedProviderOptions = (businessId: string, enabled = true, options: { useOcrOnly?: boolean; actorScope?: readonly [string, number]; demo?: boolean } = {}) => {
  const { isDemo, isSessionActive, sessionVersion } = useAuth();
  const { search, setSearch } = useSearch();
  const useOcrOnly = options.useOcrOnly === true;
  const query = useInfiniteQuery({
    queryKey: options.demo ? ["demo", "providers", "options", sessionVersion, businessId, search]
      : ["providers", "options", businessId, search, useOcrOnly, ...(options.actorScope ?? [])],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }): Promise<GetProvidersResponse> => options.demo
      ? listDemoSuppliers(businessId, { page: pageParam, limit: 50, search }, signal)
      : getProviders({ page: pageParam, limit: 50, q: { business_id_eq: businessId, name_cont: search || undefined, ...(useOcrOnly ? { use_ocr_eq: true } : {}), s: "name asc" } }),
    getNextPageParam: (page) => page.meta.page < page.meta.total_pages ? page.meta.page + 1 : undefined,
    enabled: (options.demo ? isDemoPreviewEnabled(isDemo) && !useOcrOnly : isSessionActive) && enabled && !!businessId,
    ...(options.demo ? { networkMode: "always" as const, retry: false, meta: { errorNotification: "handled-locally" } } : {}),
  });
  const providers = (query.data?.pages.flatMap((page) => page.data) ?? []).filter(provider => !useOcrOnly || provider.use_ocr === true);
  return { isFetching: query.isFetching, isLoading: query.isLoading, isError: query.isError, error: query.error, refetch: query.refetch, fetchNextPage: query.fetchNextPage, hasNextPage: query.hasNextPage, providers, setSearch, options: providers.map((provider) => ({ value: provider.id, label: provider.name })) };
};

export const usePagedInvoiceCodeOptions = (businessId: string, enabled = true, demo = false) => {
  const { isDemo, isSessionActive, sessionVersion } = useAuth();
  const { search, setSearch } = useSearch();
  const query = useInfiniteQuery({
    queryKey: demo ? ["demo", "invoices", "options", sessionVersion, businessId, search] : ["invoices", "options", businessId, search],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => {
      const params = { page: pageParam, limit: 50, q: { business_id_eq: businessId, code_cont: search || undefined, s: "code asc" } };
      return demo ? getDemoInvoices(businessId, params, signal) : getInvoices(params);
    },
    getNextPageParam: (page) => page.meta.page < page.meta.total_pages ? page.meta.page + 1 : undefined,
    enabled: (demo ? isDemoPreviewEnabled(isDemo) : isSessionActive) && enabled && !!businessId,
    ...(demo ? { networkMode: "always" as const, retry: false, meta: { errorNotification: "handled-locally" } } : {}),
  });
  return { isFetching: query.isFetching, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch, fetchNextPage: query.fetchNextPage, hasNextPage: query.hasNextPage, setSearch, options: Array.from(new Set(query.data?.pages.flatMap((page) => page.data.map((invoice) => invoice.code).filter((code): code is string => typeof code === "string" && code.trim().length > 0)) ?? [])) };
};
