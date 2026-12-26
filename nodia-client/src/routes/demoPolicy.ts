import { BUSINESS_ROUTE } from "../modules/business/constants/routes";
import { PERSONAL_FINANCE_ROUTE } from "../modules/finances/constants/routes";
import { NODIA_AI_ROUTE } from "../modules/nodiaAi/constants/routes";
import { NODIA_CV_ROUTE } from "../modules/nodiaCv/constants/routes";
import { NOTIFICATIONS_ROUTE } from "../modules/notifications/constants/routes";
import { RENTAL_RESERVATIONS_ROUTE } from "../modules/rentals/constants/routes";
import { NODIA_TEACHER_ROUTE } from "../modules/teacher/constants/routes";
import { ADMIN_ROUTES } from "./moduleDestinations";

export interface DemoDestination {
  path: string;
  key: string;
  labelKey: string;
  group: "products" | "settings";
  preview?: "chat" | "teacher";
  localDemo?: true;
  localPreview?: true;
  requiresSession?: true;
}

/** Public presentation only. Session authorization never reads this catalog. */
export const DEMO_DESTINATIONS: readonly DemoDestination[] = [
  { path: NODIA_AI_ROUTE, key: "nodia_ai", labelKey: "modules:routes.nodia_ai", group: "products", preview: "chat" },
  { path: NODIA_TEACHER_ROUTE, key: "nodia_teacher", labelKey: "modules:routes.nodia_teacher", group: "products", preview: "teacher" },
  { path: NODIA_CV_ROUTE, key: "nodia_cv", labelKey: "modules:routes.nodia_cv", group: "products", localDemo: true },
  { path: BUSINESS_ROUTE, key: "business", labelKey: "modules:routes.business", group: "products", localDemo: true },
  { path: PERSONAL_FINANCE_ROUTE, key: "personal_finance", labelKey: "modules:routes.personal_finance", group: "products", localDemo: true },
  { path: RENTAL_RESERVATIONS_ROUTE, key: "rental_reservations", labelKey: "modules:routes.rental_reservations", group: "products", localDemo: true },
  { path: ADMIN_ROUTES.users, key: "users", labelKey: "modules:routes.users", group: "settings" },
  { path: ADMIN_ROUTES.roles, key: "roles", labelKey: "modules:routes.roles", group: "settings" },
  { path: ADMIN_ROUTES.actions, key: "actions", labelKey: "modules:routes.actions", group: "settings" },
  { path: ADMIN_ROUTES.modules, key: "modules", labelKey: "modules:routes.modules", group: "settings" },
  { path: ADMIN_ROUTES.aiProviders, key: "ai_providers", labelKey: "modules:routes.ai_providers", group: "settings" },
  { path: ADMIN_ROUTES.ecommerce, key: "ecommerce_settings", labelKey: "business:ecommerce_settings.title", group: "settings", requiresSession: true },
  { path: NOTIFICATIONS_ROUTE, key: "notifications", labelKey: "notifications:title", group: "settings" },
];

export function isDemoPreviewEnabled(isAnonymous: boolean): boolean {
  return isAnonymous && import.meta.env.VITE_DEMO_MODE === "true";
}
