import type { ReactNode } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import BaseLayout from "../layouts/BaseLayout";
import PublicLayout from "../layouts/PublicLayout";
import NoGuard from "./NoGuard";
import Guard from "./Guard";
import GuardStrict from "./GuardStrict";
import DemoRoute from "./DemoRoute";
import DemoMarketRoute from "./DemoMarketRoute";
import HomeRoute from "./HomeRoute";
import RouteError from "../modules/core/pages/RouteError";
import RouteContent from "./RouteContent";
import { lazyWithRetry } from "./lazyRoute";
import { PERSONAL_FINANCE_ROUTE } from "../modules/finances/constants/routes";
import { RENTAL_RESERVATIONS_ROUTE } from "../modules/rentals/constants/routes";
import { BUSINESS_ROUTE, DEMO_MARKET_ROUTE, PRODUCT_DETAIL_ROUTE } from "../modules/business/constants/routes";
import ProductDetailRoute from "../modules/business/pages/ProductDetail/ProductDetailRoute";
import { NODIA_AI_ROUTE } from "../modules/nodiaAi/constants/routes";
import { NODIA_CV_ROUTE, PUBLIC_CV_ROUTE } from "../modules/nodiaCv/constants/routes";
import { NODIA_TEACHER_ROUTE, TEACHER_NEW_ROUTE, TEACHER_SESSION_ROUTE } from "../modules/teacher/constants/routes";
import { ADMIN_ROUTES, LEGACY_MODULE_DESTINATIONS } from "./moduleDestinations";
import LegacyModuleRedirect from "./LegacyModuleRedirect";
import SessionRouteLayout from "./SessionRouteLayout";
import { NOTIFICATIONS_ROUTE } from "../modules/notifications/constants/routes";
import EditorialThemeProvider from "../providers/EditorialThemeProvider";

// Lazy-loaded route pages (Code Splitting per route)
const NotificationSettings = lazyWithRetry(
  () => import("../modules/notifications/pages/NotificationSettings/NotificationSettings"),
);
const NodiaAI = lazyWithRetry(() => import("../modules/nodiaAi/pages/NodiaAI"));
const NodiaCv = lazyWithRetry(() => import("../modules/nodiaCv/pages/NodiaCv"));
const PublicCv = lazyWithRetry(() => import("../modules/nodiaCv/pages/PublicCv/PublicCv"));
const Teacher = lazyWithRetry(() => import("../modules/teacher/pages/Teacher"));
const TeacherNew = lazyWithRetry(() => import("../modules/teacher/pages/TeacherNew"));
const RentalReservations = lazyWithRetry(
  () => import("../modules/rentals/pages/RentalReservations"),
);
const PersonalFinance = lazyWithRetry(
  () => import("../modules/finances/pages/PersonalFinance"),
);
const Business = lazyWithRetry(
  () => import("../modules/business/pages/Business"),
);
const BusinessDetail = lazyWithRetry(
  () => import("../modules/business/pages/BusinessDetail"),
);
const Users = lazyWithRetry(
  () => import("../modules/generalSettings/pages/Users"),
);
const Roles = lazyWithRetry(
  () => import("../modules/generalSettings/pages/Roles"),
);
const Actions = lazyWithRetry(
  () => import("../modules/generalSettings/pages/Actions"),
);
const Modules = lazyWithRetry(
  () => import("../modules/generalSettings/pages/Modules"),
);
const AiProviders = lazyWithRetry(
  () => import("../modules/generalSettings/pages/AiProviders"),
);
const EcommerceSettings = lazyWithRetry(() => import("../modules/generalSettings/pages/EcommerceSettings"));
const Login = lazyWithRetry(() => import("../modules/auth/pages/Login"));
const Maintenance = lazyWithRetry(
  () => import("../modules/core/pages/Maintenance"),
);
const NotFound = lazyWithRetry(() => import("../modules/core/pages/NotFound"));

const renderLazyPage = (children: ReactNode) => (
  <RouteContent>{children}</RouteContent>
);

const renderLazyPublic = (children: ReactNode) => (
  <RouteContent variant="fullscreen">{children}</RouteContent>
);

const renderModule = (modulePath: string, children: ReactNode) => (
  <DemoRoute path={modulePath}>
    <BaseLayout>
      <GuardStrict modulePath={modulePath}>{renderLazyPage(children)}</GuardStrict>
    </BaseLayout>
  </DemoRoute>
);

const renderSessionPage = (path: string, children: ReactNode) => (
  <DemoRoute path={path}>
    <Guard requireSession>
      <BaseLayout>{renderLazyPage(children)}</BaseLayout>
    </Guard>
  </DemoRoute>
);

const router = createBrowserRouter([
  {
    path: "/",
    element: <SessionRouteLayout />,
    errorElement: <PublicLayout standalone editorial><RouteError /></PublicLayout>,
    children: [
      {
        path: NOTIFICATIONS_ROUTE,
        element: renderSessionPage(NOTIFICATIONS_ROUTE, <NotificationSettings />),
      },
      ...Object.entries(LEGACY_MODULE_DESTINATIONS).map(([path, destination]) => ({
        path,
        element: <LegacyModuleRedirect destination={destination} />,
      })),
      {
        path: "/tools/business/:id",
        element: <LegacyModuleRedirect destination={BUSINESS_ROUTE} />,
      },
      ...[NODIA_TEACHER_ROUTE, TEACHER_SESSION_ROUTE].map(path => ({
        path,
        element: renderModule(NODIA_TEACHER_ROUTE, <EditorialThemeProvider><Teacher /></EditorialThemeProvider>),
      })),
      {
        path: TEACHER_NEW_ROUTE,
        element: renderModule(NODIA_TEACHER_ROUTE, <EditorialThemeProvider><TeacherNew /></EditorialThemeProvider>),
      },
      {
        path: NODIA_CV_ROUTE,
        element: renderModule(NODIA_CV_ROUTE, <EditorialThemeProvider><NodiaCv /></EditorialThemeProvider>),
      },
      {
        path: NODIA_AI_ROUTE,
        element: renderModule(NODIA_AI_ROUTE, <NodiaAI />),
      },
      {
        path: RENTAL_RESERVATIONS_ROUTE,
        element: renderModule(RENTAL_RESERVATIONS_ROUTE, <RentalReservations />),
      },
      {
        path: PERSONAL_FINANCE_ROUTE,
        element: renderModule(PERSONAL_FINANCE_ROUTE, <PersonalFinance />),
      },
      {
        index: true,
        element: (
          <BaseLayout editorial>
            <Guard><HomeRoute /></Guard>
          </BaseLayout>
        ),
      },
      {
        path: BUSINESS_ROUTE,
        element: renderModule(BUSINESS_ROUTE, <Business />),
      },
      {
        path: `${DEMO_MARKET_ROUTE}/:id?`,
        element: <DemoMarketRoute />,
      },
      {
        path: `${BUSINESS_ROUTE}/:id`,
        element: renderModule(BUSINESS_ROUTE, <BusinessDetail />),
      },
      {
        path: PRODUCT_DETAIL_ROUTE,
        element: renderModule(BUSINESS_ROUTE, <ProductDetailRoute />),
      },
      {
        path: ADMIN_ROUTES.users,
        element: renderModule(ADMIN_ROUTES.users, <Users />),
      },
      {
        path: ADMIN_ROUTES.roles,
        element: renderModule(ADMIN_ROUTES.roles, <Roles />),
      },
      {
        path: ADMIN_ROUTES.actions,
        element: renderModule(ADMIN_ROUTES.actions, <Actions />),
      },
      {
        path: ADMIN_ROUTES.modules,
        element: renderModule(ADMIN_ROUTES.modules, <Modules />),
      },
      {
        path: ADMIN_ROUTES.aiProviders,
        element: renderModule(ADMIN_ROUTES.aiProviders, <AiProviders />),
      },
      {
        path: ADMIN_ROUTES.ecommerce,
        element: renderModule(ADMIN_ROUTES.ecommerce, <EcommerceSettings />),
      },
      {
        path: "login",
        element: (
          <NoGuard>
            <PublicLayout editorial><Login /></PublicLayout>
          </NoGuard>
        ),
      },
      {
        path: "maintenance",
        element: (
          <PublicLayout editorial><Maintenance /></PublicLayout>
        ),
      },
      {
        path: "404",
        element: <PublicLayout editorial><NotFound /></PublicLayout>,
      },
      {
        path: "*",
        element: <Navigate to="/404" replace />,
      },
    ],
  },
  {
    path: PUBLIC_CV_ROUTE,
    element: renderLazyPublic(<PublicCv />),
    errorElement: <PublicLayout standalone editorial><RouteError /></PublicLayout>,
  },
]);

export default router;
