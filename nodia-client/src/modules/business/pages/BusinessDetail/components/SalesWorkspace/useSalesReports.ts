import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import useAuth from "../../../../../../hooks/useAuth";
import { demoSaleQueryOptions, notifySaleError, useDemoSalePort } from "../../../../infrastructure/demoSalePort";
import { getSalesSummary, getTopProducts } from "../../../../infrastructure/salesServices";
import type { salesPeriod } from "../../../../infrastructure/salesDates";

export function useSalesReports(businessId: string, period: ReturnType<typeof salesPeriod>, metric: "units" | "amount") {
  const demo = useDemoSalePort();
  const { user, sessionVersion, isSessionActive } = useAuth();
  const enabled = Boolean(businessId && (demo ? demo.isCurrent() : isSessionActive && user?.id));
  // Native sale mutations invalidate this shared business prefix.
  const scope = [user?.id ?? "", sessionVersion] as const;
  const summary = useQuery({ queryKey: [...(demo ? ["demo"] : []), "business-sales", businessId, "summary", ...scope, period],
    queryFn: (context) => demo ? demo.getSalesSummary(businessId, period, context.signal) : getSalesSummary(businessId, period),
    enabled, retry: false, refetchOnWindowFocus: false, ...(demo && demoSaleQueryOptions) });
  const top = useQuery({ queryKey: [...(demo ? ["demo"] : []), "business-sales", businessId, "top", ...scope, period, metric],
    queryFn: (context) => {
      const params = { ...period, metric, limit: 10 };
      return demo ? demo.getTopProducts(businessId, params, context.signal) : getTopProducts(businessId, params);
    }, enabled, retry: false, refetchOnWindowFocus: false, ...(demo && demoSaleQueryOptions) });
  useEffect(() => { if (demo && summary.error) notifySaleError(demo, summary.error); }, [demo, summary.error]);
  useEffect(() => { if (demo && top.error) notifySaleError(demo, top.error); }, [demo, top.error]);
  return { summary, top, busy: summary.isFetching || top.isFetching };
}
