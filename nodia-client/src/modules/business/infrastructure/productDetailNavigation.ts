import type { MouseEvent, MouseEventHandler } from "react";
import { useLocation, useNavigate } from "react-router";
import useAuthStore, { hasValidatedSession } from "../../../store/authStore";
import { BUSINESS_ROUTE, businessProductsPath, productDetailPath } from "../constants/routes";
import type { PriceChangeStatus } from "../pages/BusinessDetail/components/ProductsTab/helpers";

export type ProductCatalogueState = {
  search: string;
  showAdditionalColumns: boolean;
  page: number;
  rowsPerPage: number;
  codePresence: "present" | "missing" | null;
  barcodePresence: "present" | "missing" | null;
  appliedFilterProviders: string[];
  appliedStockMaximum: number | null;
  appliedFilterActive: "active" | "inactive" | null;
  appliedFilterPriceChange: PriceChangeStatus[];
  expandedRows: Record<string, boolean>;
};

type ProductDetailTrigger = "shortcut" | "menu";
type Visit = {
  businessId: string;
  productId: string;
  trigger: ProductDetailTrigger;
  catalogue: ProductCatalogueState;
};

export type ProductDetailLink = {
  to: string;
  state: { productCatalogueKey: string };
  onClick: MouseEventHandler<HTMLAnchorElement>;
};

export type ProductCatalogueNavigation = {
  resume?: Visit;
  disabled: boolean;
  link: (productId: string, trigger: ProductDetailTrigger, catalogue: ProductCatalogueState) => ProductDetailLink;
};

const maxRememberedVisits = 8;
const visits = new Map<string, Visit>();
let lastSession: string | undefined;

function useSessionScope() {
  return useAuthStore((state) =>
    hasValidatedSession(state) && state.user?.id ? `${state.user.id}:${state.sessionVersion}` : undefined,
  );
}

function isInPlaceClick(event: MouseEvent<HTMLAnchorElement>) {
  return !event.defaultPrevented && event.button === 0 && !event.altKey && !event.ctrlKey &&
    !event.metaKey && !event.shiftKey;
}

export function productCatalogueFocusId(productId: string, trigger: ProductDetailTrigger) {
  return `catalogue-product-${trigger}-${productId}`;
}

export function useProductCatalogueNavigation(businessId?: string, canOpen = false, disabled = false): ProductCatalogueNavigation | undefined {
  const location = useLocation();
  const session = useSessionScope();
  const cataloguePath = businessProductsPath(businessId);
  if (!canOpen || !businessId || !session || cataloguePath === BUSINESS_ROUTE ||
    `${location.pathname.replace(/\/$/u, "")}?section=products`.toLowerCase() !== cataloguePath.toLowerCase() ||
    new URLSearchParams(location.search).get("section") !== "products") return;

  const key = location.key;
  const visit = session === lastSession ? visits.get(key) : undefined;

  return {
    resume: visit?.businessId === businessId ? visit : undefined,
    disabled,
    link: (productId, trigger, catalogue) => ({
      to: productDetailPath(businessId, productId),
      state: { productCatalogueKey: key },
      onClick: (event) => {
        if (!isInPlaceClick(event)) return;
        if (lastSession !== session) visits.clear();
        lastSession = session;
        visits.delete(key);
        visits.set(key, { businessId, productId, trigger, catalogue });
        if (visits.size > maxRememberedVisits) {
          const oldest = visits.keys().next().value;
          if (oldest !== undefined) visits.delete(oldest);
        }
      },
    }),
  };
}

export function useProductDetailReturn(businessId?: string, productId?: string) {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSessionScope();
  const key: unknown = location.state?.productCatalogueKey;
  const visit = session && session === lastSession && typeof key === "string" ? visits.get(key) : undefined;

  return {
    to: businessProductsPath(businessId),
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (visit && visit.businessId === businessId && visit.productId === productId && isInPlaceClick(event)) {
        event.preventDefault();
        void navigate(-1);
      }
    },
  };
}
