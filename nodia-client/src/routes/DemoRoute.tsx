import type { PropsWithChildren } from "react";
import { Navigate, useLocation, useParams } from "react-router";
import useAuth from "../hooks/useAuth";
import BaseLayout from "../layouts/BaseLayout";
import { BUSINESS_ROUTE, isDemoBusinessSegment } from "../modules/business/constants/routes";
import { PERSONAL_FINANCE_ROUTE } from "../modules/finances/constants/routes";
import { NODIA_CV_ROUTE } from "../modules/nodiaCv/constants/routes";
import { RENTAL_RESERVATIONS_ROUTE } from "../modules/rentals/constants/routes";
import EditorialThemeProvider from "../providers/EditorialThemeProvider";
import { DEMO_DESTINATIONS, isDemoPreviewEnabled, type DemoDestination } from "./demoPolicy";
import { demoLoginState } from "./loginReturnPath";
import { lazyWithRetry } from "./lazyRoute";
import RouteContent from "./RouteContent";

const DemoRoutePreview = lazyWithRetry(() => import("../components/DemoRoutePreview"));
type LocalPageProps = { loginState: ReturnType<typeof demoLoginState> };
const DemoCvProfiles = lazyWithRetry<LocalPageProps>(() => import("../modules/nodiaCv/pages/DemoCvProfiles"));
const DemoPersonalFinance = lazyWithRetry<LocalPageProps>(() => import("../modules/finances/pages/DemoPersonalFinance"));
const DemoRentalReservations = lazyWithRetry<LocalPageProps>(() => import("../modules/rentals/pages/DemoRentalReservations"));
const DemoBusiness = lazyWithRetry<LocalPageProps>(() => import("../modules/business/pages/DemoBusiness"));

function VisitorPage({ destination, loginState }: LocalPageProps & { destination: DemoDestination }) {
  if (destination.localDemo) {
    switch (destination.path) {
      case NODIA_CV_ROUTE: return <EditorialThemeProvider><DemoCvProfiles loginState={loginState} /></EditorialThemeProvider>;
      case PERSONAL_FINANCE_ROUTE: return <DemoPersonalFinance loginState={loginState} />;
      case RENTAL_RESERVATIONS_ROUTE: return <DemoRentalReservations loginState={loginState} />;
      case BUSINESS_ROUTE: return <DemoBusiness loginState={loginState} />;
    }
  }
  return <DemoRoutePreview destination={destination} loginState={loginState} />;
}

export default function DemoRoute({ path, children }: PropsWithChildren<{ path: string }>) {
  const { isDemo } = useAuth();
  const { pathname } = useLocation();
  const { id } = useParams<{ id: string }>();
  const destination = isDemoPreviewEnabled(isDemo) ? DEMO_DESTINATIONS.find(item => item.path === path) : undefined;

  if (!destination && path === BUSINESS_ROUTE && isDemoBusinessSegment(id)) {
    return <Navigate to={BUSINESS_ROUTE} replace />;
  }
  if (!destination) return children;
  const loginState = demoLoginState(path, pathname);

  return (
    <BaseLayout>
      <RouteContent>
        <VisitorPage destination={destination} loginState={loginState} />
      </RouteContent>
    </BaseLayout>
  );
}
