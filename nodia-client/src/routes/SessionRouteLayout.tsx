import { useEffect, useSyncExternalStore } from "react";
import { Outlet } from "react-router";
import { queryClient } from "../config/reactQuery";
import { explicitDemoMarketSignal, subscribeToDemoMarketAccess } from "../demo/demoMarketAccess";
import { connectDemoQuerySync } from "../demo/demoQuerySync";
import useAuth from "../hooks/useAuth";
import AuthSessionProvider from "../providers/AuthSessionProvider";
import ConnectionNotice from "../pwa/ConnectionNotice";
import { isDemoPreviewEnabled } from "./demoPolicy";

const emptyScope = () => undefined;

export default function SessionRouteLayout() {
  const { isDemo } = useAuth();
  const market = useSyncExternalStore(subscribeToDemoMarketAccess, explicitDemoMarketSignal, emptyScope);
  const demoEnabled = isDemoPreviewEnabled(isDemo) || Boolean(market);
  useEffect(() => demoEnabled ? connectDemoQuerySync(queryClient) : undefined, [demoEnabled]);

  return (
    <AuthSessionProvider recoveryNotice={<ConnectionNotice inRecovery />}>
      <Outlet />
    </AuthSessionProvider>
  );
}
