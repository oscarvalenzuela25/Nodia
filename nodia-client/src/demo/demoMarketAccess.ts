import { isDemoPreviewEnabled } from "../routes/demoPolicy";
import useAuthStore, { hasActiveSession } from "../store/authStore";

type Session = ReturnType<typeof useAuthStore.getState>;
let marketScope: AbortSignal | undefined;
const scopeListeners = new Set<() => void>();

export function canEnterDemoMarket(session: Session): boolean {
  return isDemoPreviewEnabled(true) && (session.sessionStatus === "anonymous" || hasActiveSession(session));
}

function setMarketScope(signal: AbortSignal | undefined) {
  marketScope = signal;
  scopeListeners.forEach(listener => listener());
}

export function subscribeToDemoMarketAccess(listener: () => void) {
  scopeListeners.add(listener);
  return () => { scopeListeners.delete(listener); };
}

// Only the explicit demo route owns this lifetime. All other demo stores remain visitor-only.
export function openDemoMarketAccess() {
  const initial = useAuthStore.getState();
  const scope = new AbortController();
  const isCurrent = (session: Session) => canEnterDemoMarket(session) &&
    session.sessionVersion === initial.sessionVersion && session.sessionStatus === initial.sessionStatus;

  const unsubscribe = useAuthStore.subscribe(session => {
    if (!isCurrent(session)) close();
  });

  function close() {
    scope.abort();
    if (marketScope === scope.signal) setMarketScope(undefined);
    unsubscribe();
  }

  if (isCurrent(initial)) setMarketScope(scope.signal);
  else close();

  return { signal: scope.signal, close };
}

export function explicitDemoMarketSignal(): AbortSignal | undefined {
  return canEnterDemoMarket(useAuthStore.getState()) ? marketScope : undefined;
}

export function canUseDemoMarketData(): boolean {
  return Boolean(explicitDemoMarketSignal()) ||
    isDemoPreviewEnabled(useAuthStore.getState().sessionStatus === "anonymous");
}
