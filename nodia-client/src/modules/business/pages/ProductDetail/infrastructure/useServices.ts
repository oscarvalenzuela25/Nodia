import { useEffect } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { sileo } from "sileo";
import { notifyHttpError } from "../../../../../config/httpFeedback";
import i18n from "../../../../../translate";
import { productKeys } from "../../../infrastructure/queryKeys";
import { getProductDetail, isProductDetailUnavailable } from "./services";

export type ProductDetailScope = {
  actorId: string;
  sessionVersion: number;
  businessId: string;
  productId: string;
};

export const productDetailKey = (scope: ProductDetailScope | null) => [
  ...productKeys.all, "detail", scope?.actorId, scope?.sessionVersion, scope?.businessId, scope?.productId,
] as const;

export function useProductDetail(scope: ProductDetailScope | null, active: boolean) {
  const query = useQuery({
    queryKey: productDetailKey(scope),
    queryFn: scope ? async ({ signal }) => {
      try {
        const detail = await getProductDetail(scope.businessId, scope.productId, signal);
        return { kind: "available", detail } as const;
      } catch (error) {
        if (isProductDetailUnavailable(error)) return { kind: "unavailable" } as const;
        throw error;
      }
    } : skipToken,
    enabled: Boolean(scope) && active,
    gcTime: 0,
    networkMode: "always",
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    meta: { errorNotification: "handled-locally" },
  });
  // Replace the previous authorized data. Later transient errors must preserve
  // the denial instead of exposing the previous successful response.
  const unavailable = query.data?.kind === "unavailable";

  useEffect(() => {
    if (unavailable) sileo.error({ title: i18n.t("product:detail.unavailable") });
  }, [unavailable]);

  useEffect(() => {
    if (query.error) notifyHttpError(query.error);
  }, [query.error]);

  return {
    unavailable,
    data: query.data?.kind === "available" ? query.data.detail : undefined,
    isError: query.isError,
    isPending: query.isPending,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
