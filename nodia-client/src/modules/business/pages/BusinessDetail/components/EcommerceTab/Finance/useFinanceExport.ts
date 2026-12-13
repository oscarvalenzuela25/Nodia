import { useQueryClient } from "@tanstack/react-query";
import { isCancel } from "axios";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { getHttpErrorMessage, notifyHttpError } from "../../../../../../../config/httpFeedback";
import { isEcommerceAccessError } from "../infrastructure/services";
import { assertEcommerceSession, ecommerceKeys, ownsEcommerceSession, useActiveEcommerce } from "../infrastructure/useServices";
import type { StoreScope } from "../types";
import type { ReportCriteria } from "./schemas";
import { downloadReport } from "./services";

export function useFinanceExport(scope: StoreScope, allowed: boolean) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const active = useActiveEcommerce(scope);
  const request = useRef<AbortController | undefined>(undefined);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  const disabled = !active || !allowed || isEcommerceAccessError(error);
  useLayoutEffect(() => {
    if (disabled) request.current?.abort();
    return () => request.current?.abort();
  }, [disabled, scope.businessId, scope.storeId, scope.sessionVersion]);

  const save = async (criteria: ReportCriteria) => {
    if (disabled || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError(undefined);
    try {
      assertEcommerceSession(scope);
      const csv = await downloadReport(scope, criteria, controller.signal);
      if (controller.signal.aborted || !ownsEcommerceSession(scope)) return;
      const url = URL.createObjectURL(csv);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ecommerce-financial-report.csv";
      try {
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      sileo.success({ title: t("business:ecommerce.finance_export_ready") });
    } catch (failure) {
      if (controller.signal.aborted || !ownsEcommerceSession(scope) || isCancel(failure)) return;
      setError(failure);
      if (isEcommerceAccessError(failure)) {
        void client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true });
      }
      notifyHttpError(failure);
    } finally {
      if (request.current === controller) {
        request.current = undefined;
        setPending(false);
      }
    }
  };
  return { save, pending, disabled, message: error ? getHttpErrorMessage(error) : undefined };
}
