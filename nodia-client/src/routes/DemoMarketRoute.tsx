import { useLayoutEffect, useSyncExternalStore } from "react";
import { Alert, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";
import RouteLoader from "../components/RouteLoader";
import {
  canEnterDemoMarket, explicitDemoMarketSignal, openDemoMarketAccess, subscribeToDemoMarketAccess,
} from "../demo/demoMarketAccess";
import BaseLayout from "../layouts/BaseLayout";
import { BUSINESS_ROUTE, DEMO_MARKET_ROUTE, demoBusinessId } from "../modules/business/constants/routes";
import useAuthStore from "../store/authStore";
import { isDemoPreviewEnabled } from "./demoPolicy";
import { lazyWithRetry } from "./lazyRoute";
import RouteContent from "./RouteContent";

const DemoBusiness = lazyWithRetry<{ loginState: { demoReturnPath: string }; explicitMarket?: boolean }>(
  () => import("../modules/business/pages/DemoBusiness"),
);
const loginState = { demoReturnPath: BUSINESS_ROUTE };
const emptyScope = () => undefined;

export default function DemoMarketRoute() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const eligible = useAuthStore(canEnterDemoMarket);
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  const sessionStatus = useAuthStore(state => state.sessionStatus);
  const scope = useSyncExternalStore(subscribeToDemoMarketAccess, explicitDemoMarketSignal, emptyScope);
  const valid = !id || Boolean(demoBusinessId(id));

  useLayoutEffect(() => {
    if (eligible && valid) return openDemoMarketAccess().close;
  }, [eligible, sessionVersion, sessionStatus, valid]);

  if (!isDemoPreviewEnabled(true)) return <Navigate to="/404" replace />;
  if (!valid) return <Navigate to={DEMO_MARKET_ROUTE} replace />;

  return (
    <BaseLayout>
      <RouteContent>
        {eligible && scope ? (
          <Stack spacing={3}>
            <Alert severity="info">{t("core:demo_market_local")}</Alert>
            <DemoBusiness explicitMarket loginState={loginState} />
          </Stack>
        ) : (
          <RouteLoader appearance="access" messageKey="auth:session_restoring" />
        )}
      </RouteContent>
    </BaseLayout>
  );
}
