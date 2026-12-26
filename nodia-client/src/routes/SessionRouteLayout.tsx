import { useEffect, useSyncExternalStore } from "react";
import { Outlet, useLocation } from "react-router";
import { queryClient } from "../config/reactQuery";
import { explicitDemoMarketSignal, subscribeToDemoMarketAccess } from "../demo/demoMarketAccess";
import { connectDemoQuerySync } from "../demo/demoQuerySync";
import useAuth from "../hooks/useAuth";
import AuthSessionProvider from "../providers/AuthSessionProvider";
import ConnectionNotice from "../pwa/ConnectionNotice";
import { isDemoPreviewEnabled } from "./demoPolicy";

const emptyScope = () => undefined;
const editorialEntries = new Set(["/", "/login", "/maintenance", "/404"]);

export default function SessionRouteLayout() {
  const { pathname } = useLocation();
  const { isDemo } = useAuth();
  const market = useSyncExternalStore(subscribeToDemoMarketAccess, explicitDemoMarketSignal, emptyScope);
  const demoEnabled = isDemoPreviewEnabled(isDemo) || Boolean(market);
  useEffect(() => demoEnabled ? connectDemoQuerySync(queryClient) : undefined, [demoEnabled]);

  return (
    <AuthSessionProvider
      editorialRecovery={editorialEntries.has(pathname)}
      deferAdmission={pathname === "/"}
      recoveryNotice={<ConnectionNotice inRecovery />}
    >
      <Outlet />
    </AuthSessionProvider>
  );
}
