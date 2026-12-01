import { useEffect } from "react";
import { Outlet } from "react-router";
import { queryClient } from "../config/reactQuery";
import { connectDemoQuerySync } from "../demo/demoQuerySync";
import useAuth from "../hooks/useAuth";
import AuthSessionProvider from "../providers/AuthSessionProvider";
import ConnectionNotice from "../pwa/ConnectionNotice";
import { isDemoPreviewEnabled } from "./demoPolicy";

export default function SessionRouteLayout() {
  const { isDemo } = useAuth();
  const demoEnabled = isDemoPreviewEnabled(isDemo);
  useEffect(() => demoEnabled ? connectDemoQuerySync(queryClient) : undefined, [demoEnabled]);

  return (
    <AuthSessionProvider recoveryNotice={<ConnectionNotice inRecovery />}>
      <Outlet />
    </AuthSessionProvider>
  );
}
