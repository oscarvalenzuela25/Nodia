import type { QueryClient } from "@tanstack/react-query";
import { isDemoPreviewEnabled } from "../routes/demoPolicy";
import useAuthStore from "../store/authStore";
import { DemoStorageError } from "./demoStorage";
import { canUseDemoMarketData } from "./demoMarketAccess";

export { canUseDemoMarketData };

const demoDataKey = ["demo"] as const;
const changeEvent = "workspace-changed";
let activeChannel: BroadcastChannel | null = null;

function createChangeChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel !== "function") return null;
  try { return new BroadcastChannel("nodia-demo"); } catch { return null; }
}

export function canUseDemoData(): boolean {
  return isDemoPreviewEnabled(useAuthStore.getState().sessionStatus === "anonymous");
}

export function demoStorageErrorKey(error: unknown): string | undefined {
  if (error instanceof DOMException && error.name === "AbortError") return undefined;
  const code = error instanceof DemoStorageError ? error.code : "failed";
  return `core:demo_storage_errors.${code}`;
}

export async function refreshDemoQueries(client: QueryClient): Promise<void> {
  if (!canUseDemoMarketData()) return;
  // A read already in flight may predate the commit, including the initial read.
  await client.cancelQueries({ queryKey: demoDataKey });
  if (canUseDemoMarketData()) await client.invalidateQueries({ queryKey: demoDataKey });
}

export async function notifyDemoChange(client: QueryClient): Promise<void> {
  try {
    activeChannel?.postMessage(changeEvent);
  } catch {
    // Other tabs can still pick up the commit when they regain focus.
  }
  await refreshDemoQueries(client);
}

export function connectDemoQuerySync(client: QueryClient): () => void {
  const channel = createChangeChannel();
  activeChannel = channel;
  const refresh = () => { void refreshDemoQueries(client); };
  const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
  const onMessage = (event: MessageEvent<unknown>) => { if (event.data === changeEvent) refresh(); };
  channel?.addEventListener("message", onMessage);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    if (activeChannel === channel) activeChannel = null;
    channel?.close();
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
