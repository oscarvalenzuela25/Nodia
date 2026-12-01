import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import useAuthStore from "../store/authStore";
import { isDemoPreviewEnabled } from "../routes/demoPolicy";
import { DemoStorageError, readDemoWorkspace, resetDemoWorkspace, saveDemoShortcut } from "./demoStorage";
import { canUseDemoData, notifyDemoChange, refreshDemoQueries } from "./demoQuerySync";

const workspaceKey = ["demo", "workspace"] as const;

type Operation = { kind: "save"; key: string; expectedRevision: string } | { kind: "reset" };

function getStorageError(error: unknown): DemoStorageError["code"] | undefined {
  if (error == null) return undefined;
  return error instanceof DemoStorageError ? error.code : "failed";
}

export default function useDemoWorkspace() {
  const { t } = useTranslation("home");
  const client = useQueryClient();
  const enabled = useAuthStore(state => isDemoPreviewEnabled(state.sessionStatus === "anonymous"));
  const lifetime = useRef<AbortController | null>(null);
  const operationPending = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    lifetime.current = controller;
    const unsubscribe = useAuthStore.subscribe(state => {
      if (state.sessionStatus !== "anonymous") controller.abort();
    });

    return () => {
      controller.abort();
      lifetime.current = null;
      unsubscribe();
    };
  }, [enabled]);

  const query = useQuery({
    queryKey: workspaceKey,
    queryFn: ({ signal }) => {
      if (!canUseDemoData()) throw new DOMException("Visitor context ended", "AbortError");
      return readDemoWorkspace(signal);
    },
    enabled,
    gcTime: 0,
    networkMode: "always",
    meta: { errorNotification: "handled-locally" },
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  const mutation = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: ({ operation, signal }: { operation: Operation; signal: AbortSignal }) => {
      signal.throwIfAborted();
      if (!canUseDemoData()) throw new DOMException("Visitor context ended", "AbortError");
      return operation.kind === "save"
        ? saveDemoShortcut(operation.key, operation.expectedRevision, signal)
        : resetDemoWorkspace(signal);
    },
    onSuccess: async () => notifyDemoChange(client),
  });

  async function execute(operation: Operation): Promise<boolean> {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || !canUseDemoData() || operationPending.current) return false;
    operationPending.current = true;
    try {
      await mutation.mutateAsync({ operation, signal });
      if (signal.aborted || !canUseDemoData()) return false;
      sileo.success({ title: t(operation.kind === "save" ? "demo_workspace.shortcut_saved" : "demo_workspace.reset_done") });
      return true;
    } catch (error) {
      if (signal.aborted || !canUseDemoData()) return false;
      const code = getStorageError(error) ?? "failed";
      sileo.error({
        title: t(operation.kind === "save" ? "demo_workspace.save_failed" : "demo_workspace.reset_failed"),
        description: t(`demo_workspace.errors.${code}`),
      });
      if (code === "conflict") await refreshDemoQueries(client);
      return false;
    } finally {
      operationPending.current = false;
    }
  }

  const lastOperation = mutation.variables?.operation.kind;
  return {
    workspace: enabled ? query.data : undefined,
    loading: query.isLoading,
    refreshing: query.isRefetching,
    saving: mutation.isPending && lastOperation === "save",
    resetting: mutation.isPending && lastOperation === "reset",
    readError: getStorageError(query.error),
    writeError: lastOperation === "save" ? getStorageError(mutation.error) : undefined,
    resetError: lastOperation === "reset" ? getStorageError(mutation.error) : undefined,
    reload: () => { if (canUseDemoData()) void refreshDemoQueries(client); },
    saveShortcut: (key: string, expectedRevision: string) => execute({ kind: "save", key, expectedRevision }),
    reset: () => execute({ kind: "reset" }),
  };
}
