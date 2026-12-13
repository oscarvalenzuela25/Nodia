import { lazy, Suspense, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, Chip, LinearProgress, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router";
import { sileo } from "sileo";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import InputSearch from "../../../../components/inputs/InputSearch";
import ActiveStatusSelect from "../../../../components/Filter/components/ActiveStatusSelect";
import type { ActiveFilterStatus } from "../../../../components/Filter/components/ActiveStatusSelect/types";
import DemoEcommerceEntry from "./DemoEcommerceEntry";
import RouteLoader from "../../../../components/RouteLoader";
import { canUseDemoMarketData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import BusinessPagination from "../../components/BusinessPagination";
import { BUSINESS_ROUTE, DEMO_MARKET_ROUTE, demoBusinessHref, demoBusinessId, isDemoBusinessSegment } from "../../constants/routes";
import { getBusinessDescription } from "../../infrastructure/businessDescription";
import { BusinessDemoCatalogProvider } from "../../infrastructure/demoBusinessCatalogProvider";
import { readDemoBusinessDirectory, readDemoBusinessSummary, saveDemoBusiness } from "../../infrastructure/demoBusinessDirectory";
import { DemoBusinessError, type DemoBusiness } from "../../infrastructure/demoBusinessState";
import type { BusinessFormData } from "../../infrastructure/types";
import BusinessModal from "../Business/components/BusinessModal";
import { BusinessCard, BusinessName, CardFooter, CardHeader, CardsGrid, DescriptionLine, PageTitle } from "../Business/styles";
import { StyledTab, StyledTabs } from "../BusinessDetail/styles";
import DemoBusinessOverview from "./DemoBusinessOverview";
import { BusinessFilters, BusinessNotice, BusinessToolbar } from "./styles";

const DemoProvidersTab = lazy(() => import("../BusinessDetail/components/ProvidersTab"));
const DemoProductsTab = lazy(() => import("../BusinessDetail/components/ProductsTab/DemoProductsTab"));
const DemoInvoicesTab = lazy(() => import("../BusinessDetail/components/InvoicesTab"));
const DemoListsTab = lazy(() => import("../BusinessDetail/components/ListsTab/DemoListsTab"));
const DemoCashSection = lazy(async () => ({ default: (await import("../BusinessDetail/CashSection")).DemoCashSection }));
const DemoSalesWorkspace = lazy(() => import("../BusinessDetail/components/SalesWorkspace/DemoSalesWorkspace"));

type LoginState = { demoReturnPath: string };

const queryKey = ["demo", "business"] as const;
const linkButton = { alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 44 };
const sections = [
  { key: "overview", label: "business:tab_overview" },
  { key: "cash", label: "business:tab_cash" },
  { key: "providers", label: "business:tab_providers" },
  { key: "products", label: "business:tab_products" },
  { key: "ecommerce", label: "business:ecommerce.tab" },
  { key: "invoices", label: "business:tab_invoices" },
  { key: "lists", label: "business:market_lists.title" },
  { key: "pos", label: "business:pos.title" },
  { key: "sales", label: "business:pos.sales" },
  { key: "collaborators", label: "business:tab_collaborators" },
] as const;
const queryOptions = { networkMode: "always", retry: false, meta: { errorNotification: "handled-locally" } } as const;

function errorKey(error: unknown) {
  return error instanceof DemoBusinessError ? error.key : demoStorageErrorKey(error);
}

function useBusinessSave(onSaved: () => void) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveDemoBusiness,
    onSuccess: async (_entry, command) => {
      await notifyDemoChange(client);
      if (!canUseDemoMarketData()) return;
      sileo.success({ title: t(command.previous ? "business:updated_success" : "business:created_success") });
      onSaved();
    },
    onError: error => {
      const key = errorKey(error);
      if (key && canUseDemoMarketData()) sileo.error({ title: t(key) });
    },
  });
}

function BusinessLoadError({ error, busy, onRetry }: { error: unknown; busy: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  const key = errorKey(error);
  if (!key) return null;
  return <Alert severity="error" action={
    <Button variant="outlined" color="inherit" disabled={busy} onClick={onRetry}>{t("core:retry")}</Button>
  }>{t(key)}</Alert>;
}

function DemoBusinessDirectory({ explicitMarket }: { explicitMarket: boolean }) {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<ActiveFilterStatus>("active");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [editor, setEditor] = useState<DemoBusiness | null>();
  const save = useBusinessSave(() => setEditor(undefined));
  const query = useQuery({ ...queryOptions, queryKey: [...queryKey, "directory"], queryFn: ({ signal }) => readDemoBusinessDirectory(signal) });
  const busy = query.isFetching || save.isPending;
  const term = search.trim().toLocaleLowerCase(i18n.language);
  const entries = (query.data ?? []).filter(entry =>
    (status === "all" || (status === "active") === entry.is_active) && entry.name.toLocaleLowerCase(i18n.language).includes(term))
    .sort((left, right) => left.name.localeCompare(right.name, i18n.language) || left.id.localeCompare(right.id));
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(entries.length / limit) - 1));
  if (query.data && visiblePage !== page) setPage(visiblePage);

  return (
    <Stack spacing={3}>
      <BusinessToolbar>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
          <StorefrontOutlined color="primary" />
          <PageTitle variant="h1">{t("business:title")}</PageTitle>
        </Stack>
        <Button variant="contained" startIcon={<AddOutlined />} disabled={busy || query.isError}
          onClick={() => setEditor(null)} sx={linkButton}>{t("business:new_business")}</Button>
      </BusinessToolbar>
      <BusinessFilters>
        <InputSearch value={search} onChange={value => { setSearch(value); setPage(0); }}
          ariaLabel={t("business:search_placeholder")} placeholder={t("business:search_placeholder")}
          disabled={busy || query.isError} />
        <ActiveStatusSelect value={status} onChange={value => { setStatus(value); setPage(0); }} disabled={busy || query.isError} />
      </BusinessFilters>
      {query.isError && <BusinessLoadError error={query.error} busy={busy} onRetry={() => { void query.refetch(); }} />}
      {query.isFetching && query.data && <LinearProgress aria-label={t("business:demo_business_loading")} />}
      <Skeleton loading={query.isLoading} name="demo-business-directory">
        {query.isLoading && <BusinessNotice variant="outlined" sx={{ height: 140 }} />}
        {query.data && entries.length === 0 && !query.isError && (
          <BusinessNotice variant="outlined">
            <Typography component="h2" variant="h6">{t("business:empty_title")}</Typography>
            <Typography color="text.secondary">{t("business:empty_description")}</Typography>
          </BusinessNotice>
        )}
        <CardsGrid>
          {entries.slice(visiblePage * limit, (visiblePage + 1) * limit).map(entry => (
            <BusinessCard key={entry.id} role="article">
              <CardHeader>
                <BusinessName to={demoBusinessHref(entry.id, explicitMarket)} aria-disabled={busy || query.isError}
                  tabIndex={busy || query.isError ? -1 : 0}
                  onClick={event => { if (busy || query.isError) event.preventDefault(); }}>{entry.name}</BusinessName>
                <Chip size="small" label={t(entry.is_active ? "business:status_active" : "business:status_inactive")} />
              </CardHeader>
              {getBusinessDescription(entry) && <DescriptionLine>{getBusinessDescription(entry)}</DescriptionLine>}
              <CardFooter>
                <Typography variant="body2" color="text.secondary">{t("business:products_count", { count: entry.productsCount })}</Typography>
                <Button variant="outlined" onClick={() => setEditor(entry)} disabled={busy}
                  aria-label={t("business:demo_business_edit_named", { name: entry.name })}>{t("business:action_update")}</Button>
              </CardFooter>
            </BusinessCard>
          ))}
        </CardsGrid>
      </Skeleton>
      {entries.length > 10 && <BusinessPagination component="div" count={entries.length} page={visiblePage}
        onPageChange={(_event, next) => setPage(next)} rowsPerPage={limit} disabled={busy} rowsPerPageOptions={[10, 15, 20, 25]}
        onRowsPerPageChange={event => { setLimit(Number(event.target.value)); setPage(0); }} labelRowsPerPage={t("core:pagination.rows_per_page")}
        labelDisplayedRows={({ from, to, count }) => t("core:pagination.displayed_rows", { from, to, count })} />}
      {editor !== undefined && <BusinessModal open initialData={editor} isSubmitting={save.isPending}
        onClose={() => { if (!save.isPending) setEditor(undefined); }} onSubmit={values => save.mutate({ values, previous: editor ?? undefined })} />}
    </Stack>
  );
}

function BlockedBusinessSection({ loginState, message }: { loginState: LoginState; message: string }) {
  const { t } = useTranslation();
  return <BusinessNotice variant="outlined">
    <LockOutlined color="primary" />
    <Typography>{t(message)}</Typography>
    <Button component={Link} to="/login" state={loginState} variant="contained" sx={linkButton}>{t("auth:login_title")}</Button>
  </BusinessNotice>;
}

function DemoBusinessDetail({ id, loginState, explicitMarket }: { id: string; loginState: LoginState; explicitMarket: boolean }) {
  const { t } = useTranslation();
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const region = useId();
  const [params, setParams] = useSearchParams();
  const [editor, setEditor] = useState<DemoBusiness>();
  const save = useBusinessSave(() => setEditor(undefined));
  const query = useQuery({ ...queryOptions, queryKey: [...queryKey, "detail", id], queryFn: ({ signal }) => readDemoBusinessSummary(id, signal) });
  const business = query.data;
  const removed = query.error instanceof DemoBusinessError && query.error.key === "business:demo_business_missing";
  const selected = sections.find(entry => entry.key === params.get("section")) ?? sections[0];
  const select = (value: string | null) => {
    if (sections.some(entry => entry.key === value)) {
      setParams(previous => {
        const next = new URLSearchParams(previous);
        if (value) next.set("section", value);
        return next;
      });
    }
  };
  const saveDetails = (values: BusinessFormData) => save.mutate({ values, previous: editor });
  const saleSection = selected.key === "pos" || selected.key === "sales" ? selected.key : undefined;

  return <Stack spacing={3}>
    <Button component={Link} to={explicitMarket ? DEMO_MARKET_ROUTE : BUSINESS_ROUTE} startIcon={<ArrowBackOutlined />} sx={linkButton}>{t("business:back_to_list")}</Button>
    {query.isLoading && <Skeleton loading name="demo-business-detail"><BusinessNotice variant="outlined" sx={{ height: 140 }} /></Skeleton>}
    {removed ? <Alert severity="info">{t("business:demo_business_missing")}</Alert> :
      query.isError && <BusinessLoadError error={query.error} busy={query.isFetching} onRetry={() => { void query.refetch(); }} />}
    {business && !removed && <>
      <BusinessToolbar>
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <PageTitle variant="h1" sx={{ overflowWrap: "anywhere" }}>{business.name}</PageTitle>
          {!!getBusinessDescription(business) && <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{getBusinessDescription(business)}</Typography>}
        </Stack>
        <Button variant="outlined" sx={linkButton} onClick={() => setEditor(business)} disabled={query.isFetching || query.isError || save.isPending}>
          {t("business:edit_business")}
        </Button>
      </BusinessToolbar>
      {mobile ? <SelectSingleInput label={t("business:demo_business_section")} value={selected.key} onChange={select} clearable={false}
        options={sections.map(entry => ({ value: entry.key, label: t(entry.label) }))} /> :
        <StyledTabs value={selected.key} onChange={(_event, value: string) => select(value)} variant="scrollable" scrollButtons="auto"
          aria-label={t("business:demo_business_section")}>
          {sections.map(entry => <StyledTab key={entry.key} type="button" value={entry.key} label={t(entry.label)}
            id={`${region}-tab-${entry.key}`} aria-controls={`${region}-panel`} />)}
        </StyledTabs>}
      <Box role={mobile ? "region" : "tabpanel"} id={`${region}-panel`} aria-label={mobile ? t(selected.label) : undefined}
        aria-labelledby={mobile ? undefined : `${region}-tab-${selected.key}`} sx={{ minWidth: 0 }}>
        <Suspense fallback={<RouteLoader />}>
          {selected.key === "overview" && <DemoBusinessOverview businessId={id} onOpenInvoices={() => select("invoices")} />}
          {selected.key === "cash" && <DemoCashSection businessId={id} />}
          {selected.key === "providers" && <DemoProvidersTab businessId={id} demoLoginState={loginState} />}
          {selected.key === "products" && <DemoProductsTab businessId={id} />}
          {selected.key === "ecommerce" && <DemoEcommerceEntry businessId={id} businessName={business.name}
            onOpenProducts={() => select("products")} />}
          {selected.key === "invoices" && <Stack spacing={2}>
            <BlockedBusinessSection loginState={loginState} message="business:demo_invoice_locked" />
            <DemoInvoicesTab businessId={id} demo />
          </Stack>}
          {selected.key === "lists" && <DemoListsTab businessId={id} />}
          {saleSection && <DemoSalesWorkspace businessId={id} businessName={business.name} section={saleSection} />}
          {selected.key === "collaborators" && <BlockedBusinessSection loginState={loginState} message="core:demo_preview.function_locked" />}
        </Suspense>
      </Box>
      {editor && <BusinessModal open initialData={editor} isSubmitting={save.isPending}
        onClose={() => { if (!save.isPending) setEditor(undefined); }} onSubmit={saveDetails} />}
    </>}
  </Stack>;
}

export default function DemoBusinessPage({ loginState, explicitMarket = false }: { loginState: LoginState; explicitMarket?: boolean }) {
  const { id: segment } = useParams<{ id: string }>();
  if (!segment) return <DemoBusinessDirectory explicitMarket={explicitMarket} />;
  const id = demoBusinessId(segment);
  if (id) return <BusinessDemoCatalogProvider businessId={id}>
    <DemoBusinessDetail key={id} id={id} loginState={loginState} explicitMarket={explicitMarket} />
  </BusinessDemoCatalogProvider>;
  return <BlockedBusinessSection loginState={loginState}
    message={isDemoBusinessSegment(segment) ? "business:demo_business_missing" : "core:demo_preview.section_locked"} />;
}
