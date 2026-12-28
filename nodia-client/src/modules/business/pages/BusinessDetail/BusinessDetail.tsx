import { useMediaQuery, useTheme } from "@mui/material";
import type { SyntheticEvent } from "react";
import { BUSINESS_ROUTE, DEMO_MARKET_ROUTE } from "../../constants/routes";
import { useEffect, useId, useRef, useState } from "react";
import { Navigate, useLocation, useNavigationType, useParams, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  LinearProgress,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import FormatListBulletedOutlinedIcon from "@mui/icons-material/FormatListBulletedOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import PointOfSaleOutlinedIcon from "@mui/icons-material/PointOfSaleOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import PeopleOutlinedIcon from "@mui/icons-material/PeopleOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import GroupAddOutlinedIcon from "@mui/icons-material/GroupAddOutlined";
import { Skeleton } from "boneyard-js/react";
import { useIsMutating, useQuery } from "@tanstack/react-query";

import useAuth from "../../../../hooks/useAuth";
import useAuthStore from "../../../../store/authStore";
import useGeneralSettingsStore from "../../../../store/generalSettings/generalSettingsStore";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import { CatalogSurface } from "../../../generalSettings/catalogStyles";
import BusinessDetailHeading, { BusinessDetailDisclosure, BusinessDetailHeaderSkeleton, BusinessDetailHeaderSurface } from "../../components/BusinessDetailHeading";
import BusinessModal from "../Business/components/BusinessModal";
import BusinessCollaboratorModal from "../Business/components/BusinessCollaboratorModal";
import {
  useBusiness,
  useUpdateBusiness,
  useInvoices,
} from "../../infrastructure/useServices";
import type { BusinessFormData } from "../../infrastructure/types";
import { getBusinessDescription } from "../../infrastructure/businessDescription";
import { useProductCatalogueNavigation } from "../../infrastructure/productDetailNavigation";

import OverviewTab from "./components/OverviewTab";
import ProductsTab from "./components/ProductsTab";
import ProvidersTab from "./components/ProvidersTab";
import InvoicesTab from "./components/InvoicesTab";
import CollaboratorsTab from "./components/CollaboratorsTab";
import SalesWorkspace from "./components/SalesWorkspace";
import type { CashScope } from "../../infrastructure/cashTypes";
import type { EcommerceScope } from "./components/EcommerceTab/types";
import type { SaleSection } from "../../infrastructure/salesTypes";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";

import {
  DetailContainer,
  StyledTabs,
  StyledTab,
  MarketTabs,
} from "./styles";
import { BusinessDetailNavigation, DetailHeaderMeta } from "./editorialStyles";

const sections = [
  { value: "overview", label: "business:tab_overview", icon: DashboardOutlinedIcon },
  { value: "cash", label: "business:tab_cash", icon: AccountBalanceWalletOutlinedIcon },
  { value: "market", label: "business:market_lists.market", icon: StorefrontOutlinedIcon },
  { value: "pos", label: "business:pos.title", icon: PointOfSaleOutlinedIcon },
  { value: "sales", label: "business:pos.sales", icon: ShoppingBagOutlinedIcon },
  { value: "collaborators", label: "business:tab_collaborators", icon: PeopleOutlinedIcon },
] as const;

const marketSections = [
  { value: "providers", label: "business:tab_providers", icon: LocalShippingOutlinedIcon },
  { value: "products", label: "business:tab_products", icon: Inventory2OutlinedIcon },
  { value: "invoices", label: "business:tab_invoices", icon: ReceiptLongOutlinedIcon },
  { value: "lists", label: "business:market_lists.title", icon: FormatListBulletedOutlinedIcon },
  { value: "ecommerce", label: "business:ecommerce.tab", icon: ShoppingCartOutlinedIcon },
] as const;

type BusinessTab = (typeof sections | typeof marketSections)[number];
type QuickCreateSection = "providers" | "products" | "invoices";
type QuickCreateIntent = { businessId: string; section: QuickCreateSection };
type HeaderDialog = "edit" | "collaborator";

function CashSectionEntry(scope: CashScope) {
  const { t } = useTranslation("business");
  const section = useQuery({
    queryKey: ["business-cash-section-code"],
    queryFn: () => import("./CashSection"),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });

  if (!section.data) {
    return section.isError ? (
      <QueryErrorAlert isError isFetching={section.isFetching} onRetry={section.refetch} />
    ) : (
      <LinearProgress aria-label={t("business:tab_cash")} />
    );
  }
  const CashSection = section.data.default;
  return <CashSection {...scope} editorial />;
}

function ListsSectionEntry(scope: CashScope) {
  const { t } = useTranslation(["business", "core"]);
  const section = useQuery({
    queryKey: ["business-shopping-lists-section-code"],
    queryFn: () => import("./components/ListsTab"),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });

  if (!section.data) {
    return section.isError ? (
      <QueryErrorAlert isError isFetching={section.isFetching} onRetry={section.refetch} />
    ) : (
      <LinearProgress aria-label={t("business:market_lists.title")} />
    );
  }
  const ListsTab = section.data.default;
  return <ListsTab {...scope} />;
}

function EcommerceSectionEntry({ businessName, ownerControls, ...scope }: EcommerceScope & {
  businessName: string;
  ownerControls: boolean;
}) {
  const { t } = useTranslation("business");
  const section = useQuery({
    queryKey: ["business-ecommerce-section-code"],
    queryFn: async ({ signal }) => {
      const module = await import("./components/EcommerceTab");
      signal.throwIfAborted();
      return module;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
    retry: false,
  });

  if (!section.data) {
    return section.errorUpdatedAt > 0 ? (
      <QueryErrorAlert isError isFetching={section.isFetching} onRetry={section.refetch} />
    ) : (
      <LinearProgress aria-label={t("business:ecommerce.tab")} />
    );
  }
  const EcommerceTab = section.data.default;
  return <EcommerceTab {...scope} businessName={businessName} ownerControls={ownerControls} />;
}

function BusinessDetail({
  id, sessionVersion, headerExpanded, onToggleHeader,
}: {
  id?: string;
  sessionVersion: number;
  headerExpanded: boolean;
  onToggleHeader: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const { user, isSessionActive, isSessionValid } = useAuth();
  const authorizationLoaded = useGeneralSettingsStore((state) => state.isLoaded);
  const isSuperAdmin = useGeneralSettingsStore((state) => state.roles.includes("super_admin"));
  const { t } = useTranslation(["business", "core"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));

  const [sectionParams, setSectionParams] = useSearchParams();
  const activeSection = sectionParams.get("section") ?? "overview";
  const query = useBusiness(id);
  const { isLoading, isFetching, refetch } = query;
  const routeBusinessId = id?.toLowerCase();
  const business = query.data?.id === routeBusinessId ? query.data : undefined;
  const isError = query.isError || (query.isSuccess && !business);
  const ecommerceOwnerControls = Boolean(user?.id && (business?.owner_id === user.id || isSuperAdmin));
  const marketBusiness = isSessionValid && business?.id === routeBusinessId && !isError ? business : undefined;
  const ecommerceDemo = isSessionActive && marketBusiness?.ecommerce_access === "demo";
  const ecommerceScope: EcommerceScope | undefined =
    marketBusiness && !ecommerceDemo && user?.id &&
    (ecommerceOwnerControls || marketBusiness.user_role === "collaborator")
      ? { businessId: marketBusiness.id, actorId: user.id, sessionVersion, canOpenProduct: marketBusiness.user_role === "owner" }
      : undefined;
  const canOpenEcommerce = ecommerceDemo || Boolean(ecommerceScope);
  const visibleMarketSections = canOpenEcommerce ? marketSections : marketSections.filter(({ value }) => value !== "ecommerce");
  const selectedMarketSection = activeSection === "market" || (activeSection === "ecommerce" && !canOpenEcommerce)
    ? "products"
    : visibleMarketSections.find(section => section.value === activeSection)?.value;
  const selectedSection = selectedMarketSection ?? sections.find(section => section.value === activeSection && section.value !== "market")?.value ?? "overview";
  const selectedTab = selectedMarketSection ? "market" : selectedSection;
  const saleSection: SaleSection | null = selectedSection === "pos" || selectedSection === "sales" ? selectedSection : null;
  const routeState = location.state as { businessQuickCreate?: QuickCreateIntent } | null;
  const intent = routeState?.businessQuickCreate;
  const quickCreate = navigationType === "PUSH" && business && intent?.businessId === business.id &&
    intent.section === selectedSection ? intent.section : undefined;

  useEffect(() => {
    if (activeSection !== "ecommerce" || canOpenEcommerce || !isSessionActive ||
        !authorizationLoaded || !routeBusinessId || business?.id !== routeBusinessId || isFetching || isError) return;
    setSectionParams((params) => {
      const next = new URLSearchParams(params);
      next.set("section", "products");
      return next;
    }, { replace: true });
  }, [activeSection, canOpenEcommerce, isSessionActive, authorizationLoaded, business?.id, routeBusinessId, isFetching, isError, setSectionParams]);

  const selectSection = (value: unknown, quick?: QuickCreateSection) => {
    const target = value === "market" ? selectedMarketSection ?? "products" : value;
    const section = [...sections, ...visibleMarketSections].find(candidate => candidate.value === target);
    if (!section || (quick && (!business || quick !== section.value))) return;
    const params = new URLSearchParams(sectionParams);
    params.set("section", section.value);
    navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash }, {
      preventScrollReset: true,
      state: quick && business ? { businessQuickCreate: { businessId: business.id, section: quick } } : null,
    });
  };
  const [headerDialog, setHeaderDialog] = useState<HeaderDialog>();
  const [headerDialogOpen, setHeaderDialogOpen] = useState(false);
  const headerId = useId();
  const tabId = (value: string) => `${headerId}-tab-${value}`;
  const panelId = (value: string) => `${headerId}-panel-${value}`;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const disclosureRef = useRef<HTMLButtonElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
  const headerDialogOrigin = useRef<HTMLElement | null>(null);
  const restoreNavigationFocus = useRef(false);

  const updateMutation = useUpdateBusiness();
  const canManageBusiness = business?.user_role === "owner" || (!!user && business?.owner_id === user.id);
  const productNavigation = useProductCatalogueNavigation(id, !isError && business?.user_role === "owner", isFetching);

  // Badge counts (products, providers and collaborators are already available in business entity)
  const invoicesCount = useInvoices(
    { q: { business_id_eq: id }, limit: 1 },
    { enabled: Boolean(business) && !isError },
  );

  const sectionCounts: Partial<Record<BusinessTab["value"], number>> = {
    providers: business?.total_providers_count,
    products: business?.products_count,
    invoices: invoicesCount.isError ? undefined : invoicesCount.data?.meta?.total_items,
    collaborators: business?.collaborators?.length ?? business?.collaborators_count,
  };

  const isMutating = useIsMutating() > 0;
  const isBusy = isLoading || isFetching || isMutating;

  useEffect(() => {
    if (!restoreNavigationFocus.current || isBusy || isError) return;
    const nav = navigationRef.current;
    if (!nav) return;
    restoreNavigationFocus.current = false;
    const { activeElement, body } = nav.ownerDocument;
    if (activeElement !== body) return;
    const currentTab = mobile
      ? nav.querySelectorAll<HTMLElement>('[role="button"][aria-haspopup="listbox"]')[selectedMarketSection ? 1 : 0]
      : nav.ownerDocument.getElementById(`${headerId}-tab-${selectedSection}`);
    (currentTab ?? disclosureRef.current)?.focus({ preventScroll: true });
  }, [headerId, isBusy, isError, location.key, mobile, selectedMarketSection, selectedSection]);

  const closeQuickCreate = () => {
    if (!quickCreate) return;
    restoreNavigationFocus.current = true;
    navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, {
      replace: true, state: null, preventScrollReset: true,
    });
  };

  const openHeaderDialog = (kind: HeaderDialog) => {
    if (!canManageBusiness || isBusy) return;
    const active = headingRef.current?.ownerDocument.activeElement;
    headerDialogOrigin.current = active instanceof HTMLElement ? active : null;
    setHeaderDialog(kind);
    setHeaderDialogOpen(true);
  };

  const finishHeaderDialog = () => {
    const origin = headerDialogOrigin.current;
    headerDialogOrigin.current = null;
    setHeaderDialog(undefined);
    (origin?.isConnected && !origin.matches(":disabled") ? origin : disclosureRef.current)?.focus({ preventScroll: true });
  };

  const sectionLabel = (value: BusinessTab["value"], label: BusinessTab["label"]) =>
    t(value === "ecommerce" && ecommerceDemo ? "business:ecommerce.demo_tab" : label);

  const renderSectionTabs = (items: readonly BusinessTab[]) => items.map(({ value, label, icon: Icon }) => {
    const count = sectionCounts[value];
    const title = sectionLabel(value, label);
    return <StyledTab
      key={value}
      value={value}
      id={tabId(value)}
      aria-controls={value === selectedSection || value === selectedTab ? panelId(value) : undefined}
      icon={<Icon sx={{ fontSize: 18 }} />}
      iconPosition="start"
      disabled={isBusy}
      label={count === undefined ? title :
        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
          {title}
          <Chip label={count} size="small" sx={{ height: 18, fontSize: "0.68rem" }} />
        </Box>}
      data-testid={`tab-${value}`}
    />;
  });

  const handleTabChange = (_event: SyntheticEvent, newValue: unknown) => {
    selectSection(newValue);
  };

  const handleUpdateSubmit = async (data: BusinessFormData) => {
    if (!business || !canManageBusiness) return;
    try {
      await updateMutation.mutateAsync({
        id: business.id,
        payload: {
          name: data.name,
          is_active: data.is_active,
          translates: data.translates,
        },
      });
      setHeaderDialogOpen(false);
    } catch {
      // Do not close modal on error, allowing user to retry
    }
  };

  if (isError) {
    return (
      <DetailContainer>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate(BUSINESS_ROUTE)}
          sx={{ alignSelf: "flex-start", borderRadius: 2 }}
        >
          {t("business:back_to_list")}
        </Button>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" disabled={isFetching} onClick={(event) => {
              restoreNavigationFocus.current = event.currentTarget === event.currentTarget.ownerDocument.activeElement;
              void refetch({ cancelRefetch: false });
            }}>
              {t("core:retry")}
            </Button>
          }
        >
          {t("core:server_error_alert")}
        </Alert>
      </DetailContainer>
    );
  }

  if (activeSection === "ecommerce" && ecommerceDemo && !isFetching) {
    return <Navigate to={DEMO_MARKET_ROUTE} replace />;
  }

  const selectedItem = [...sections, ...visibleMarketSections].find(({ value }) => value === selectedSection);
  const panelLabel = selectedItem ? sectionLabel(selectedItem.value, selectedItem.label) : t("business:tab_overview");

  return (
    <DetailContainer>
      {(isFetching || isMutating) && !isLoading && (
        <LinearProgress aria-label={t("core:loading_route")}
          sx={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1200 }} />
      )}

      <EditorialThemeProvider>
        <Skeleton loading={isLoading} fallback={<BusinessDetailHeaderSkeleton expanded={headerExpanded} />}>
          {business && <BusinessDetailHeaderSurface data-business-header>
            <BusinessDetailHeading
              name={business.name}
              active={business.is_active}
              description={getBusinessDescription(business)}
              expanded={headerExpanded}
              detailsId={headerId}
              headingRef={headingRef}
              meta={<DetailHeaderMeta>
                <Typography variant="caption" color="text.secondary">{`ID: ${business.id}`}</Typography>
                {business.owner && <Box component="span" sx={{ display: "inline-flex", minWidth: 0, alignItems: "center", gap: 0.75 }}>
                  <Avatar src={business.owner.image_url ?? undefined} alt="" sx={{ width: 20, height: 20, fontSize: 10 }} />
                  <Typography variant="caption" color="text.secondary">
                    {business.owner.name} ({t("business:owner_badge")})
                  </Typography>
                </Box>}
              </DetailHeaderMeta>}
              actions={<>
                <Button variant="outlined" startIcon={<EditOutlinedIcon />} onClick={() => openHeaderDialog("edit")} disabled={isBusy || !canManageBusiness}>
                  {t("business:action_update")}
                </Button>
                <Button variant="contained" startIcon={<GroupAddOutlinedIcon />} onClick={() => openHeaderDialog("collaborator")} disabled={isBusy || !canManageBusiness}>
                  {t("business:action_add_collaborator")}
                </Button>
              </>}
            />
            <BusinessDetailNavigation ref={navigationRef} aria-label={t("business:pos.section")}>
              <Box sx={{ display: "flex", gap: 1, alignItems: "flex-end" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {mobile ? <SelectSingleInput
                    label={t("business:pos.section")}
                    clearable={false}
                    autoFocusSearch={false}
                    value={selectedTab}
                    onChange={(value) => selectSection(value)}
                    disabled={isBusy}
                    options={sections.map(({ value, label }) => ({ value, label: t(label) }))}
                  /> : <StyledTabs
                    value={selectedTab}
                    onChange={handleTabChange}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label={t("business:pos.section")}
                  >
                    {renderSectionTabs(sections)}
                  </StyledTabs>}
                </Box>
                <BusinessDetailDisclosure
                  expanded={headerExpanded}
                  detailsId={headerId}
                  onToggle={onToggleHeader}
                  disabled={isBusy}
                  buttonRef={disclosureRef}
                />
              </Box>
              {selectedMarketSection && <Box id={panelId("market")}>
                {mobile ? <SelectSingleInput
                  label={t("business:market_lists.market")}
                  clearable={false}
                  autoFocusSearch={false}
                  value={selectedMarketSection}
                  onChange={(value) => selectSection(value)}
                  disabled={isBusy}
                  options={visibleMarketSections.map(({ value, label }) => {
                    const count = sectionCounts[value];
                    const title = sectionLabel(value, label);
                    return { value, label: count === undefined ? title : `${title} (${count})` };
                  })}
                /> : <MarketTabs
                  value={selectedMarketSection}
                  onChange={handleTabChange}
                  aria-label={t("business:market_lists.market")}
                  variant="scrollable"
                  scrollButtons="auto"
                  sx={{ px: 0 }}
                >
                  {renderSectionTabs(visibleMarketSections)}
                </MarketTabs>}
              </Box>}
            </BusinessDetailNavigation>
          </BusinessDetailHeaderSurface>}
        </Skeleton>
      </EditorialThemeProvider>

      {/* Tab Panels */}
      {business && (
        <Box sx={{ width: "100%", minWidth: 0 }}
          role={mobile ? "region" : "tabpanel"}
          id={panelId(selectedSection)}
          aria-label={mobile ? panelLabel : undefined}
          aria-labelledby={mobile ? undefined : tabId(selectedSection)}
          tabIndex={mobile ? undefined : 0}
        >
          {selectedSection === "overview" && (
            <EditorialThemeProvider>
              <CatalogSurface as="div">
                <OverviewTab
                  businessId={business.id}
                  onOpenInvoices={() => selectSection("invoices")}
                  onOpenNewProvider={() => selectSection("providers", "providers")}
                  onOpenNewProduct={() => selectSection("products", "products")}
                  onOpenNewInvoice={() => selectSection("invoices", "invoices")}
                />
              </CatalogSurface>
            </EditorialThemeProvider>
          )}

          {selectedSection === "providers" && (
            <ProvidersTab
              businessId={business.id}
              isCreateModalOpenDirectly={quickCreate === "providers"}
              onCloseDirectCreateModal={closeQuickCreate}
            />
          )}

          {selectedSection === "products" && (
            <ProductsTab
              key={business.id}
              businessId={business.id}
              editorial
              productNavigation={productNavigation}
              isCreateModalOpenDirectly={quickCreate === "products"}
              onCloseDirectCreateModal={closeQuickCreate}
            />
          )}

          {selectedSection === "lists" && user?.id && (
            <ListsSectionEntry
              key={`${business.id}:${user.id}:${sessionVersion}`}
              businessId={business.id}
              actorId={user.id}
              sessionVersion={sessionVersion}
            />
          )}

          {selectedSection === "ecommerce" && ecommerceScope && (
            <EcommerceSectionEntry
              key={`${ecommerceScope.businessId}:${ecommerceScope.actorId}:${ecommerceScope.sessionVersion}`}
              {...ecommerceScope}
              businessName={business.name}
              ownerControls={ecommerceOwnerControls}
            />
          )}

          {selectedSection === "invoices" && (
            <InvoicesTab
              businessId={business.id}
              isCreateModalOpenDirectly={quickCreate === "invoices"}
              onCloseDirectCreateModal={closeQuickCreate}
            />
          )}

          {saleSection && <SalesWorkspace key={`${business.id}:${user?.id ?? ""}`} businessId={business.id} businessName={business.name} section={saleSection} />}

          {selectedSection === "cash" && user?.id && (
            <CashSectionEntry
              key={`${business.id}:${user.id}:${sessionVersion}`}
              businessId={business.id}
              actorId={user.id}
              sessionVersion={sessionVersion}
            />
          )}

          {selectedSection === "collaborators" && (
            <CollaboratorsTab
              businessId={business.id}
              businessName={business.name}
              collaborators={business.collaborators}
              canManage={canManageBusiness}
              onOpenAddCollaborator={() => openHeaderDialog("collaborator")}
              isBusy={isBusy}
              isLoading={isLoading}
            />
          )}
        </Box>
      )}

      {/* Header Modals */}
      {business && headerDialog && (
        <EditorialThemeProvider>
          {headerDialog === "edit" ? <BusinessModal
            open={headerDialogOpen && canManageBusiness}
            onClose={() => setHeaderDialogOpen(false)}
            onExited={finishHeaderDialog}
            onSubmit={handleUpdateSubmit}
            initialData={business}
            isSubmitting={updateMutation.isPending}
          /> : <BusinessCollaboratorModal
            open={headerDialogOpen && canManageBusiness}
            onClose={() => setHeaderDialogOpen(false)}
            onExited={finishHeaderDialog}
            businessId={business.id}
            businessName={business.name}
            initialCollaborators={business.collaborators}
          />}
        </EditorialThemeProvider>
      )}
    </DetailContainer>
  );
}

export default function BusinessDetailRoute() {
  const { id } = useParams<{ id: string }>();
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const [expansion, setExpansion] = useState<{ sessionVersion: number; byBusiness: Record<string, boolean> }>();
  const businessKey = id?.toLowerCase() ?? "";
  const byBusiness = expansion?.sessionVersion === sessionVersion ? expansion.byBusiness : undefined;
  const expanded = byBusiness?.[businessKey] ?? false;
  return <BusinessDetail
    key={`${businessKey}:${sessionVersion}`}
    id={id}
    sessionVersion={sessionVersion}
    headerExpanded={expanded}
    onToggleHeader={() => setExpansion({ sessionVersion, byBusiness: { ...byBusiness, [businessKey]: !expanded } })}
  />;
}
