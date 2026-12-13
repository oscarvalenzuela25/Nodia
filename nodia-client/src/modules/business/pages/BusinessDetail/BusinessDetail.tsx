import { useMediaQuery, useTheme } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import type { FC, SyntheticEvent } from "react";
import { BUSINESS_ROUTE, DEMO_MARKET_ROUTE } from "../../constants/routes";
import { useEffect, useId, useState } from "react";
import { Navigate, useParams, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Collapse,
  IconButton,
  LinearProgress,
  Tooltip,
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
import KeyboardArrowUpOutlinedIcon from "@mui/icons-material/KeyboardArrowUpOutlined";
import KeyboardArrowDownOutlinedIcon from "@mui/icons-material/KeyboardArrowDownOutlined";
import { Skeleton } from "boneyard-js/react";
import { useIsMutating, useQuery } from "@tanstack/react-query";

import useAuth from "../../../../hooks/useAuth";
import useAuthStore from "../../../../store/authStore";
import useGeneralSettingsStore from "../../../../store/generalSettings/generalSettingsStore";
import { HeaderCardSkeleton } from "../../../../components/skeletons";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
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
  HeaderCard,
  HeaderTopSection,
  BusinessAvatarBox,
  HeaderInfoContainer,
  HeaderTitleRow,
  HeaderMetaRow,
  HeaderActions,
  TabsWrapper,
  StyledTabs,
  StyledTab,
  MarketTabs,
  StatusPill,
  StatusDot,
} from "./styles";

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
  return <CashSection {...scope} />;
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

const BusinessDetail: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isSessionActive, isSessionValid } = useAuth();
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const authorizationLoaded = useGeneralSettingsStore((state) => state.isLoaded);
  const isSuperAdmin = useGeneralSettingsStore((state) => state.roles.includes("super_admin"));
  const { t } = useTranslation(["business", "core"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));

  const [sectionParams, setSectionParams] = useSearchParams();
  const activeSection = sectionParams.get("section") ?? "overview";
  const { data: business, isLoading, isFetching, isError, refetch } = useBusiness(id);
  const routeBusinessId = id?.toLowerCase();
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
  const selectedMarketSection = activeSection === "ecommerce" && !canOpenEcommerce
    ? "products"
    : visibleMarketSections.find(section => section.value === activeSection)?.value;
  const selectedSection = selectedMarketSection ?? sections.find(section => section.value === activeSection && section.value !== "market")?.value ?? "overview";
  const selectedTab = selectedMarketSection ? "market" : selectedSection;
  const saleSection: SaleSection | null = selectedSection === "pos" || selectedSection === "sales" ? selectedSection : null;

  useEffect(() => {
    if (activeSection !== "ecommerce" || canOpenEcommerce || !isSessionActive ||
        !authorizationLoaded || !routeBusinessId || business?.id !== routeBusinessId || isFetching || isError) return;
    setSectionParams((params) => {
      const next = new URLSearchParams(params);
      next.set("section", "products");
      return next;
    }, { replace: true });
  }, [activeSection, canOpenEcommerce, isSessionActive, authorizationLoaded, business?.id, routeBusinessId, isFetching, isError, setSectionParams]);

  const selectSection = (value: unknown) => {
    const target = value === "market" ? selectedMarketSection ?? "products" : value;
    const section = [...sections, ...visibleMarketSections].find(candidate => candidate.value === target);
    if (!section) return;
    setSectionParams((params) => {
      params.set("section", section.value);
      return params;
    });
  };
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCollaboratorModalOpen, setIsCollaboratorModalOpen] = useState(false);
  const [collapsedHeaders, setCollapsedHeaders] = useState<Record<string, boolean>>({});
  const headerId = useId();
  const ecommerceTabId = `${headerId}-ecommerce-tab`;
  const ecommercePanelId = `${headerId}-ecommerce-panel`;
  const headerExpanded = collapsedHeaders[id ?? ""] === false;
  const headerToggleLabel = t(headerExpanded ? "business:detail_header_collapse" : "business:detail_header_expand");

  // Direct modal trigger states (from quick action buttons)
  const [directNewProductOpen, setDirectNewProductOpen] = useState(false);
  const [directNewProviderOpen, setDirectNewProviderOpen] = useState(false);
  const [directNewInvoiceOpen, setDirectNewInvoiceOpen] = useState(false);

  const updateMutation = useUpdateBusiness();
  const canManageBusiness = business?.user_role === "owner" || (!!user && business?.owner_id === user.id);
  const productNavigation = useProductCatalogueNavigation(id, !isError && business?.user_role === "owner", isFetching);

  // Badge counts (products, providers and collaborators are already available in business entity)
  const { data: invoicesData } = useInvoices(
    { q: { business_id_eq: id }, limit: 1 },
    { enabled: Boolean(business) && !isError },
  );

  const totalProducts = business?.products_count ?? 0;
  const totalProviders = business?.total_providers_count ?? 0;
  const totalInvoices = invoicesData?.meta?.total_items ?? 0;
  const totalCollaborators = business?.collaborators?.length ?? business?.collaborators_count ?? 0;
  const sectionCounts: Partial<Record<BusinessTab["value"], number>> = {
    providers: totalProviders, products: totalProducts, invoices: totalInvoices, collaborators: totalCollaborators,
  };

  const isMutating = useIsMutating() > 0;
  const isBusy = isLoading || isFetching || isMutating;

  const sectionLabel = (value: BusinessTab["value"], label: BusinessTab["label"]) =>
    t(value === "ecommerce" && ecommerceDemo ? "business:ecommerce.demo_tab" : label);

  const renderSectionTabs = (items: readonly BusinessTab[]) => items.map(({ value, label, icon: Icon }) => {
    const count = sectionCounts[value];
    const title = sectionLabel(value, label);
    return <StyledTab
      key={value}
      value={value}
      id={value === "ecommerce" ? ecommerceTabId : undefined}
      aria-controls={value === "ecommerce" && selectedSection === value ? ecommercePanelId : undefined}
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
    if (!id) return;
    try {
      await updateMutation.mutateAsync({
        id,
        payload: {
          name: data.name,
          is_active: data.is_active,
          translates: data.translates,
        },
      });
      setIsEditModalOpen(false);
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
            <Button color="inherit" size="small" onClick={() => refetch()}>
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

  const descriptionText = getBusinessDescription(business);
  const businessName = business?.name ?? t("business:detail_title");

  return (
    <DetailContainer>
      {/* Soft loading indicator */}
      {(isFetching || isMutating) && !isLoading && (
        <LinearProgress
          sx={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1200 }}
        />
      )}

      <Typography component="h1" variant="h5" sx={visuallyHidden}>
        {businessName}
      </Typography>

      {/* Header Card with Business Info and Embedded Tabs */}
      <Skeleton loading={isLoading} fallback={<HeaderCardSkeleton />}>
        <HeaderCard>
          <Collapse id={headerId} in={headerExpanded} timeout="auto" aria-hidden={!headerExpanded} inert={!headerExpanded}>
            <HeaderTopSection>
            <HeaderInfoContainer>
              <BusinessAvatarBox>
                <StorefrontOutlinedIcon sx={{ fontSize: 32 }} />
              </BusinessAvatarBox>

              <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                <HeaderTitleRow>
                  <Typography component="span" variant="h6" aria-hidden sx={{ minWidth: 0, fontWeight: 700, lineHeight: 1.25 }}>
                    {businessName}
                  </Typography>
                  <StatusPill active={business?.is_active ?? true} sx={{ flexShrink: 0, whiteSpace: "nowrap" }}>
                    <StatusDot active={business?.is_active ?? true} />
                    {business?.is_active
                      ? t("business:status_active")
                      : t("business:status_inactive")}
                  </StatusPill>
                </HeaderTitleRow>

                <HeaderMetaRow>
                  <Typography variant="caption" color="text.secondary">
                    {`ID: ${business?.id ?? ""}`}
                  </Typography>

                  {business?.owner && (
                    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                      <Avatar
                        src={business.owner.image_url ?? undefined}
                        alt={business.owner.name}
                        sx={{ width: 18, height: 18, fontSize: 10 }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {business.owner.name} ({t("business:owner_badge")})
                      </Typography>
                    </Box>
                  )}
                </HeaderMetaRow>

                {descriptionText && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, lineHeight: 1.5 }}>
                    {descriptionText}
                  </Typography>
                )}
              </Box>
            </HeaderInfoContainer>

            {/* Action buttons */}
            <HeaderActions>
              <Button
                variant="outlined"
                size="small"
                startIcon={<EditOutlinedIcon />}
                onClick={() => { if (canManageBusiness) setIsEditModalOpen(true); }}
                disabled={isBusy || !canManageBusiness}
                sx={{ borderRadius: 2, textTransform: "none" }}
              >
                {t("business:action_update")}
              </Button>
              <Button
                variant="contained"
                size="small"
                startIcon={<GroupAddOutlinedIcon />}
                onClick={() => { if (canManageBusiness) setIsCollaboratorModalOpen(true); }}
                disabled={isBusy || !canManageBusiness}
                sx={{ borderRadius: 2, textTransform: "none" }}
              >
                {t("business:action_add_collaborator")}
              </Button>
            </HeaderActions>
            </HeaderTopSection>
          </Collapse>

          {/* Embedded Navigation Tabs */}
          <TabsWrapper>
            <Box sx={{ display: "flex", gap: 1, alignItems: { xs: "flex-end", sm: "center" } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                {mobile ? (
                  <SelectSingleInput
                    label={t("business:pos.section")}
                    clearable={false}
                    autoFocusSearch={false}
                    value={selectedTab}
                    onChange={selectSection}
                    disabled={isBusy}
                    options={sections.map(({ value, label }) => ({ value, label: t(label) }))}
                  />
                ) : (
                  <StyledTabs
                    orientation="horizontal"
                    value={selectedTab}
                    onChange={handleTabChange}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label={t("business:pos.section")}
                  >
                    {renderSectionTabs(sections)}
                  </StyledTabs>
                )}
              </Box>
              <Tooltip title={headerToggleLabel} describeChild>
                <Box component="span" sx={{ display: "flex", flexShrink: 0 }}>
                  <IconButton
                    aria-label={headerToggleLabel}
                    aria-expanded={headerExpanded}
                    aria-controls={headerId}
                    disabled={isBusy || !id || !business}
                    onClick={() => { if (id) setCollapsedHeaders(previous => ({ ...previous, [id]: !(previous[id] ?? true) })); }}
                    sx={{ width: 44, height: 44 }}
                  >
                    {headerExpanded ? <KeyboardArrowUpOutlinedIcon /> : <KeyboardArrowDownOutlinedIcon />}
                  </IconButton>
                </Box>
              </Tooltip>
            </Box>
            {mobile && selectedMarketSection && (
              <Box sx={{ mt: 2 }}>
                <SelectSingleInput
                  label={t("business:market_lists.market")}
                  clearable={false}
                  autoFocusSearch={false}
                  value={selectedMarketSection}
                  onChange={selectSection}
                  disabled={isBusy}
                  options={visibleMarketSections.map(({ value, label }) => {
                    const count = sectionCounts[value];
                    const title = sectionLabel(value, label);
                    return { value, label: count === undefined ? title : `${title} (${count})` };
                  })}
                />
              </Box>
            )}
          </TabsWrapper>
          {!mobile && selectedMarketSection && <MarketTabs
            value={selectedMarketSection}
            onChange={handleTabChange}
            aria-label={t("business:market_lists.market")}
            variant="scrollable"
            scrollButtons="auto"
          >
            {renderSectionTabs(visibleMarketSections)}
          </MarketTabs>}
        </HeaderCard>
      </Skeleton>

      {/* Tab Panels */}
      {business && (
        <Box sx={{ width: "100%", mt: 1 }}>
          {selectedSection === "overview" && (
            <OverviewTab
              businessId={business.id}
              onOpenInvoices={() => selectSection("invoices")}
              onOpenNewProvider={() => {
                selectSection("providers");
                setDirectNewProviderOpen(true);
              }}
              onOpenNewProduct={() => {
                selectSection("products");
                setDirectNewProductOpen(true);
              }}
              onOpenNewInvoice={() => {
                selectSection("invoices");
                setDirectNewInvoiceOpen(true);
              }}
            />
          )}

          {selectedSection === "providers" && (
            <ProvidersTab
              businessId={business.id}
              isCreateModalOpenDirectly={directNewProviderOpen}
              onCloseDirectCreateModal={() => setDirectNewProviderOpen(false)}
            />
          )}

          {selectedSection === "products" && (
            <ProductsTab
              key={business.id}
              businessId={business.id}
              productNavigation={productNavigation}
              isCreateModalOpenDirectly={directNewProductOpen}
              onCloseDirectCreateModal={() => setDirectNewProductOpen(false)}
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
            <Box
              role={mobile ? "region" : "tabpanel"}
              id={ecommercePanelId}
              aria-label={mobile ? t("business:ecommerce.tab") : undefined}
              aria-labelledby={mobile ? undefined : ecommerceTabId}
              tabIndex={mobile ? undefined : 0}
            >
              <EcommerceSectionEntry
                key={`${ecommerceScope.businessId}:${ecommerceScope.actorId}:${ecommerceScope.sessionVersion}`}
                {...ecommerceScope}
                businessName={business.name}
                ownerControls={ecommerceOwnerControls}
              />
            </Box>
          )}

          {selectedSection === "invoices" && (
            <InvoicesTab
              businessId={business.id}
              isCreateModalOpenDirectly={directNewInvoiceOpen}
              onCloseDirectCreateModal={() => setDirectNewInvoiceOpen(false)}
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
              onOpenAddCollaborator={() => { if (canManageBusiness) setIsCollaboratorModalOpen(true); }}
              isBusy={isBusy}
              isLoading={isLoading}
            />
          )}
        </Box>
      )}

      {/* Header Modals */}
      {business && (
        <>
          <BusinessModal
            open={isEditModalOpen && canManageBusiness}
            onClose={() => setIsEditModalOpen(false)}
            onSubmit={handleUpdateSubmit}
            initialData={business}
            isSubmitting={updateMutation.isPending}
          />

          <BusinessCollaboratorModal
            open={isCollaboratorModalOpen && canManageBusiness}
            onClose={() => setIsCollaboratorModalOpen(false)}
            businessId={business.id}
            businessName={business.name}
            initialCollaborators={business.collaborators}
          />
        </>
      )}
    </DetailContainer>
  );
};

export default BusinessDetail;
