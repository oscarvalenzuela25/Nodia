import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import type { ReferenceScenarioKind } from "../../../../../../../shared/ecommerce/reference-channel";
import { getHttpErrorMessage } from "../../../../../config/httpFeedback";
import { isDemoPreviewEnabled } from "../../../../../routes/demoPolicy";
import useAuthStore, { hasActiveSession } from "../../../../../store/authStore";
import { readScenarioDemoStorefront } from "../../../../business/infrastructure/demoEcommerce";
import { readReferenceSettings, readReferenceStorefront, saveReferenceScenario } from "./services";
import type { ScenarioIntent } from "./services";

export type ReferenceScope = { actorId?: string; sessionVersion: number };
export const referenceLeaseMs = 7500;

function settingsKey({ actorId, sessionVersion }: ReferenceScope) {
  return ["ecommerce-reference", actorId, sessionVersion, "settings"] as const;
}

function isCurrent(scope: ReferenceScope) {
  const auth = useAuthStore.getState();
  return Boolean(scope.actorId && auth.user?.id === scope.actorId && auth.sessionVersion === scope.sessionVersion &&
    hasActiveSession(auth));
}

export function useReferenceSettings(scope: ReferenceScope, viewing: boolean) {
  return useQuery({
    queryKey: settingsKey(scope),
    queryFn: ({ signal }) => readReferenceSettings(signal),
    enabled: isCurrent(scope),
    refetchInterval: query => viewing && query.state.status !== "error" ? 2500 : false,
    refetchIntervalInBackground: true,
  });
}

export function useReferenceStorefront(scope: ReferenceScope, revision: string | null) {
  return useQuery({
    queryKey: ["ecommerce-reference", scope.actorId, scope.sessionVersion, "storefront", revision],
    queryFn: ({ signal }) => readReferenceStorefront(revision!, signal),
    enabled: Boolean(revision) && isCurrent(scope),
    gcTime: 0,
  });
}

export function useScenarioStorefront(scope: ReferenceScope, viewing: boolean) {
  return useQuery({
    queryKey: ["demo", "ecommerce-reference-scenario", scope.actorId, scope.sessionVersion],
    queryFn: ({ signal }) => readScenarioDemoStorefront(signal),
    enabled: viewing && isDemoPreviewEnabled(true) && isCurrent(scope),
    networkMode: "always",
    gcTime: 0,
    refetchInterval: query => viewing && query.state.status !== "error" ? 4000 : false,
    meta: { errorNotification: "handled-locally" },
  });
}

export function useSaveReferenceScenario(scope: ReferenceScope) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const active = useRef<AbortController | null>(null);
  const pendingIntent = useRef<ScenarioIntent | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const write = useMutation({
    mutationFn: ({ intent, signal }: { intent: ScenarioIntent; signal: AbortSignal }) => saveReferenceScenario(intent, signal),
    onSuccess: async (_, { signal }) => {
      pendingIntent.current = null;
      if (signal.aborted || !isCurrent(scope)) return;
      sileo.success({ title: t("business:ecommerce_settings.saved") });
      await client.invalidateQueries({ queryKey: settingsKey(scope) });
    },
    onError: (error, { signal }) => {
      if (signal.aborted || !isCurrent(scope)) return;
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status !== undefined && status >= 400 && status < 500) pendingIntent.current = null;
      if (status === 409) void client.invalidateQueries({ queryKey: settingsKey(scope) });
      sileo.error({ title: t("business:ecommerce_settings.save_error"), description: getHttpErrorMessage(error) });
    },
    onSettled: () => { active.current = null; },
  });

  function save(kind: ReferenceScenarioKind, expectedVersion: string, onSuccess: () => void) {
    if (active.current || !isCurrent(scope)) return;
    const controller = new AbortController();
    active.current = controller;
    const intent = pendingIntent.current?.kind === kind
      ? pendingIntent.current : { kind, expectedVersion, requestKey: crypto.randomUUID() };
    pendingIntent.current = intent;
    write.mutate({ intent, signal: controller.signal }, {
      onSuccess: () => {
        if (!controller.signal.aborted && isCurrent(scope)) onSuccess();
      },
    });
  }

  return { save, saving: write.isPending };
}
