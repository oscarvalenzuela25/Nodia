import { lazy, Suspense, useId, useLayoutEffect, useRef, useState } from "react";
import type { MouseEventHandler } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, Chip, IconButton, LinearProgress, ListItemIcon, Menu, MenuItem, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import BlockOutlined from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlined from "@mui/icons-material/CheckCircleOutlineOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import PersonAddOutlined from "@mui/icons-material/PersonAddOutlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { Link, useNavigationType, useParams, useSearchParams } from "react-router";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import InputSearch from "../../../../components/inputs/InputSearch";
import ActiveStatusSelect from "../../../../components/Filter/components/ActiveStatusSelect";
import type { ActiveFilterStatus } from "../../../../components/Filter/components/ActiveStatusSelect/types";
import DemoEcommerceEntry from "./DemoEcommerceEntry";
import RouteLoader from "../../../../components/RouteLoader";
import { canUseDemoMarketData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import BusinessDetailHeading, { BusinessDetailDisclosure, BusinessDetailHeaderSkeleton, BusinessDetailHeaderSurface } from "../../components/BusinessDetailHeading";
import {
  BusinessDirectoryCard, BusinessDirectorySkeleton, BusinessDirectorySurface, DirectoryCards, DirectoryEmpty, DirectoryFilters, DirectoryPagination,
} from "../../components/BusinessDirectory";
import BusinessPagination from "../../components/BusinessPagination";
import { BUSINESS_ROUTE, DEMO_MARKET_ROUTE, demoBusinessHref, demoBusinessId, isDemoBusinessSegment } from "../../constants/routes";
import { getBusinessDescription } from "../../infrastructure/businessDescription";
import { BusinessDemoCatalogProvider } from "../../infrastructure/demoBusinessCatalogProvider";
import { readDemoBusinessDirectory, readDemoBusinessSummary, saveDemoBusiness, type DemoBusinessWrite } from "../../infrastructure/demoBusinessDirectory";
import { DemoBusinessError, type DemoBusiness } from "../../infrastructure/demoBusinessState";
import type { BusinessFormData } from "../../infrastructure/types";
import BusinessModal from "../Business/components/BusinessModal";
import { BusinessCard, BusinessName, CardFooter, CardHeader, CardsGrid, DescriptionLine, PageTitle } from "../Business/styles";
import { MarketTabs, StyledTab, StyledTabs } from "../BusinessDetail/styles";
import DemoBusinessOverview from "./DemoBusinessOverview";
import { BusinessFilters, BusinessNotice, BusinessToolbar, DemoDetailNav, DemoDetailNavRow, DemoDetailSurface } from "./styles";

const DemoProvidersTab = lazy(() => import("../BusinessDetail/components/ProvidersTab"));
const DemoProductsTab = lazy(() => import("../BusinessDetail/components/ProductsTab/DemoProductsTab"));
const DemoInvoicesTab = lazy(() => import("../BusinessDetail/components/InvoicesTab"));
const DemoListsTab = lazy(() => import("../BusinessDetail/components/ListsTab/DemoListsTab"));
const DemoCashSection = lazy(async () => ({ default: (await import("../BusinessDetail/CashSection")).DemoCashSection }));
const DemoSalesWorkspace = lazy(() => import("../BusinessDetail/components/SalesWorkspace/DemoSalesWorkspace"));

type LoginState = { demoReturnPath: string };

const queryKey = ["demo", "business"] as const;
const linkButton = { alignSelf: { xs: "stretch", sm: "flex-start" }, minHeight: 44 };
const baseSections = [
  { key: "overview", label: "business:tab_overview" },
  { key: "cash", label: "business:tab_cash" },
] as const;
const marketSections = [
  { key: "providers", label: "business:tab_providers" },
  { key: "products", label: "business:tab_products" },
  { key: "ecommerce", label: "business:ecommerce.tab" },
  { key: "invoices", label: "business:tab_invoices" },
  { key: "lists", label: "business:market_lists.title" },
] as const;
const operationSections = [
  { key: "pos", label: "business:pos.title" },
  { key: "sales", label: "business:pos.sales" },
  { key: "collaborators", label: "business:tab_collaborators" },
] as const;
const sections = [...baseSections, ...marketSections, ...operationSections] as const;
const primarySections = [...baseSections, { key: "market", label: "business:market_lists.market" }, ...operationSections] as const;
const defaultMarketSection = "products";
type QuickCreateSection = "providers" | "invoices";
const queryOptions = { networkMode: "always", retry: false, meta: { errorNotification: "handled-locally" } } as const;

function errorKey(error: unknown) {
  return error instanceof DemoBusinessError ? error.key : demoStorageErrorKey(error);
}

type BusinessSave = DemoBusinessWrite & { changeActivity?: boolean };

function useBusinessSave(onSaved: () => void) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (command: BusinessSave) => saveDemoBusiness(command),
    onSuccess: async (_entry, command) => {
      await notifyDemoChange(client);
      if (!canUseDemoMarketData()) return;
      const title = command.changeActivity ? "business:status_updated_success" :
        command.previous ? "business:updated_success" : "business:created_success";
      sileo.success({ title: t(title) });
      onSaved();
    },
    onError: error => {
      const key = errorKey(error);
      if (key && canUseDemoMarketData()) sileo.error({ title: t(key) });
    },
  });
}

function BusinessLoadError({ error, busy, onRetry }: { error: unknown; busy: boolean; onRetry: MouseEventHandler<HTMLButtonElement> }) {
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
  const [menu, setMenu] = useState<{ anchor: HTMLButtonElement; entry: DemoBusiness }>();
  const [activityTarget, setActivityTarget] = useState<DemoBusiness>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLButtonElement>(null);
  const retryFocus = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const submitting = useRef(false);
  const save = useBusinessSave(() => {
    if (explicitMarket) setEditor(undefined);
    else setDialogOpen(false);
  });
  const query = useQuery({ ...queryOptions, queryKey: [...queryKey, "directory"], queryFn: ({ signal }) => readDemoBusinessDirectory(signal) });
  const busy = query.isFetching || save.isPending;
  const blocked = busy || query.isError;
  const term = search.trim().toLocaleLowerCase(i18n.language);
  const entries = (query.data ?? []).filter(entry =>
    (status === "all" || (status === "active") === entry.is_active) && entry.name.toLocaleLowerCase(i18n.language).includes(term))
    .sort((left, right) => left.name.localeCompare(right.name, i18n.language) || left.id.localeCompare(right.id));
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(entries.length / limit) - 1));
  if (query.data && visiblePage !== page) setPage(visiblePage);

  useLayoutEffect(() => {
    const origin = retryFocus.current;
    if (!origin || busy) return;
    retryFocus.current = null;
    if (origin.ownerDocument.activeElement !== origin.ownerDocument.body) return;
    (origin.isConnected && !origin.disabled ? origin : titleRef.current)?.focus({ preventScroll: true });
  }, [busy, query.dataUpdatedAt, query.errorUpdatedAt]);

  const submitDirectory = async (command: BusinessSave) => {
    if (submitting.current) return;
    submitting.current = true;
    try {
      await save.mutateAsync(command);
    } catch {
      // Feedback belongs to the mutation. Keep the current editor or confirmation open.
    } finally {
      submitting.current = false;
    }
  };
  const openCreate: MouseEventHandler<HTMLButtonElement> = event => {
    returnFocus.current = event.currentTarget;
    save.reset();
    setEditor(null);
    setDialogOpen(true);
  };
  const openMenuAction = (kind: "edit" | "activity") => {
    if (!menu || blocked) return;
    returnFocus.current = menu.anchor;
    save.reset();
    if (kind === "edit") setEditor(menu.entry);
    else setActivityTarget(menu.entry);
    setMenu(undefined);
    setDialogOpen(true);
  };
  const closeDialog = () => {
    if (save.isPending) return;
    if (explicitMarket) setEditor(undefined);
    else setDialogOpen(false);
  };
  const finishDialog = () => {
    const origin = returnFocus.current;
    returnFocus.current = null;
    setEditor(undefined);
    setActivityTarget(undefined);
    (origin?.isConnected && !origin.disabled ? origin : titleRef.current)?.focus({ preventScroll: true });
  };
  const confirmActivity = () => {
    if (!activityTarget) return;
    void submitDirectory({
      changeActivity: true,
      previous: activityTarget,
      values: { name: activityTarget.name, is_active: !activityTarget.is_active },
    });
  };
  const retryList: MouseEventHandler<HTMLButtonElement> = event => {
    if (!explicitMarket && event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
      retryFocus.current = event.currentTarget;
    }
    void query.refetch();
  };
  const listError = query.isError && <BusinessLoadError error={query.error} busy={busy} onRetry={retryList} />;
  const listBusy = query.isFetching && query.data && <LinearProgress aria-label={t("business:demo_business_loading")} />;
  const empty = query.data && entries.length === 0 && !query.isError;
  const visibleEntries = entries.slice(visiblePage * limit, (visiblePage + 1) * limit);
  const searchControl = (
    <InputSearch value={search} onChange={value => { setSearch(value); setPage(0); }}
      variant={explicitMarket ? "standard" : "outlined"}
      ariaLabel={t("business:search_placeholder")} placeholder={t("business:search_placeholder")}
      disabled={blocked} />
  );
  const activityControl = (
    <ActiveStatusSelect value={status} onChange={value => { setStatus(value); setPage(0); }} disabled={blocked} />
  );
  const Pagination = explicitMarket ? BusinessPagination : DirectoryPagination;
  const pagination = entries.length > 10 && <Pagination component="div" count={entries.length} page={visiblePage}
    onPageChange={(_event, next) => setPage(next)} rowsPerPage={limit} disabled={busy} rowsPerPageOptions={[10, 15, 20, 25]}
    onRowsPerPageChange={event => { setLimit(Number(event.target.value)); setPage(0); }} labelRowsPerPage={t("core:pagination.rows_per_page")}
    labelDisplayedRows={({ from, to, count }) => t(explicitMarket ? "core:pagination.displayed_rows" : "core:displayed_rows", { from, to, count })} />;
  const form = editor !== undefined && <BusinessModal open={explicitMarket || dialogOpen} initialData={editor} isSubmitting={save.isPending}
    editActivity={explicitMarket || !editor}
    onClose={closeDialog} onExited={explicitMarket ? undefined : finishDialog}
    onSubmit={values => submitDirectory({ values, previous: editor ?? undefined })} />;
  const notice = <>
    <Typography component="h2" variant="h6">{t("business:empty_title")}</Typography>
    <Typography color="text.secondary">{t("business:empty_description")}</Typography>
  </>;

  if (!explicitMarket) {
    const pendingAction = activityTarget?.is_active ? "deactivate" : "activate";
    const activityIssue = save.isError ? errorKey(save.error) : undefined;
    return (
      <BusinessDirectorySurface onCreate={openCreate} busy={blocked} titleRef={titleRef}>
        <DirectoryFilters sx={{ alignItems: { sm: "flex-end" } }}>
          {searchControl}
          <Box sx={{ width: { sm: "14rem" } }}>{activityControl}</Box>
        </DirectoryFilters>
        {listError}
        <Box aria-busy={busy}>
          {listBusy}
          <Skeleton loading={query.isLoading} name="demo-business-directory" fallback={<BusinessDirectorySkeleton />}>
            {empty && <DirectoryEmpty>{notice}</DirectoryEmpty>}
            <DirectoryCards>
              {visibleEntries.map(entry => (
                <BusinessDirectoryCard key={entry.id} name={entry.name} to={demoBusinessHref(entry.id)}
                  active={entry.is_active} description={getBusinessDescription(entry)} productsCount={entry.productsCount}
                  blocked={blocked}
                  actions={<IconButton aria-label={`${t("business:actions_menu")} · ${entry.name}`}
                    aria-haspopup="menu" aria-expanded={menu?.entry.id === entry.id}
                    aria-controls={menu?.entry.id === entry.id ? menuId : undefined}
                    disabled={blocked} onClick={event => setMenu({ anchor: event.currentTarget, entry })}>
                    <MoreVertOutlined />
                  </IconButton>}
                />
              ))}
            </DirectoryCards>
          </Skeleton>
        </Box>
        {pagination}
        <Menu open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(undefined)}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          slotProps={{
            list: { id: menuId, "aria-label": t("business:actions_menu") },
            paper: { sx: { minWidth: 200, "& .MuiMenuItem-root": { minHeight: 44 } } },
          }}>
          <MenuItem onClick={() => openMenuAction("edit")} disabled={blocked}>
            <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
            {t("business:action_update")}
          </MenuItem>
          <MenuItem onClick={() => openMenuAction("activity")} disabled={blocked}>
            <ListItemIcon>{menu?.entry.is_active ?
              <BlockOutlined fontSize="small" /> : <CheckCircleOutlineOutlined fontSize="small" />}</ListItemIcon>
            {t(menu?.entry.is_active ? "business:action_deactivate" : "business:action_activate")}
          </MenuItem>
        </Menu>
        {form}
        {activityTarget && <ConfirmDialog open={dialogOpen} autoFocusCancel closeOnEscape
          title={t(`business:confirm_${pendingAction}_title`)}
          message={t("business:demo_business_confirm_activity", { name: activityTarget.name,
            state: t(activityTarget.is_active ? "business:status_inactive" : "business:status_active") })}
          confirmText={t(`business:action_${pendingAction}`)}
          isLoading={save.isPending} confirmDisabled={blocked}
          onClose={closeDialog} onExited={finishDialog}
          onConfirm={confirmActivity}
        >{activityIssue && <Alert severity="error">{t(activityIssue)}</Alert>}</ConfirmDialog>}
      </BusinessDirectorySurface>
    );
  }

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
      <BusinessFilters>{searchControl}{activityControl}</BusinessFilters>
      {listError}
      {listBusy}
      <Skeleton loading={query.isLoading} name="demo-business-directory">
        {query.isLoading && <BusinessNotice variant="outlined" sx={{ height: 140 }} />}
        {empty && <BusinessNotice variant="outlined">{notice}</BusinessNotice>}
        <CardsGrid>
          {visibleEntries.map(entry => (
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
      {pagination}
      {form}
    </Stack>
  );
}

function BlockedBusinessSection({ loginState, message, inline = false }: { loginState: LoginState; message: string; inline?: boolean }) {
  const { t } = useTranslation();
  const messageId = useId();
  const login = <Button component={Link} to="/login" state={loginState} variant={inline ? "outlined" : "contained"}
    aria-describedby={messageId} sx={linkButton}>{t("auth:login_title")}</Button>;
  if (inline) {
    return <Box sx={{ display: "flex", justifyContent: "space-between", flexDirection: { xs: "column", sm: "row" },
      alignItems: { sm: "center" }, gap: 1.5, py: 1.5, borderBlock: 1, borderColor: "divider" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
        <LockOutlined fontSize="small" color="primary" />
        <Typography id={messageId} variant="body2">{t(message)}</Typography>
      </Box>
      {login}
    </Box>;
  }
  return <BusinessNotice variant="outlined">
    <LockOutlined color="primary" />
    <Typography id={messageId}>{t(message)}</Typography>
    {login}
  </BusinessNotice>;
}

function DemoBusinessDetail({ id, loginState, explicitMarket }: { id: string; loginState: LoginState; explicitMarket: boolean }) {
  const { t } = useTranslation();
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const region = useId();
  const detailId = `${region}-detail`;
  const [params, setParams] = useSearchParams();
  const navigationType = useNavigationType();
  const [editor, setEditor] = useState<DemoBusiness>();
  const [editorOpen, setEditorOpen] = useState(false);
  const [headerExpanded, setHeaderExpanded] = useState(true);
  const [directCreate, setDirectCreate] = useState<QuickCreateSection>();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const editOrigin = useRef<HTMLButtonElement>(null);
  const retryOrigin = useRef<HTMLButtonElement>(null);
  const restoreQuickFocus = useRef(false);
  const save = useBusinessSave(() => {
    if (explicitMarket) setEditor(undefined);
    else setEditorOpen(false);
  });
  const query = useQuery({ ...queryOptions, queryKey: [...queryKey, "detail", id], queryFn: ({ signal }) => readDemoBusinessSummary(id, signal) });
  const business = query.data;
  const busy = query.isFetching || save.isPending;
  const removed = query.error instanceof DemoBusinessError && query.error.key === "business:demo_business_missing";
  const sectionParam = params.get("section");
  const selected = sections.find(entry => entry.key === (!explicitMarket && sectionParam === "market" ? defaultMarketSection : sectionParam))
    ?? sections[0];
  const inMarket = !explicitMarket && marketSections.some(entry => entry.key === selected.key);
  const openDirectly = navigationType !== "POP" && selected.key === directCreate;
  const marketSelectId = `${region}-market-select`;
  const quickFocusId = mobile ? marketSelectId : `${region}-tab-${selected.key}`;

  useLayoutEffect(() => {
    const origin = retryOrigin.current;
    if (!origin || busy) return;
    retryOrigin.current = null;
    if (origin.ownerDocument.activeElement !== origin.ownerDocument.body) return;
    (origin.isConnected && !origin.disabled ? origin : headingRef.current)?.focus({ preventScroll: true });
  }, [busy, query.dataUpdatedAt, query.errorUpdatedAt]);

  useLayoutEffect(() => {
    const document = headingRef.current?.ownerDocument;
    if (!document || !restoreQuickFocus.current || openDirectly || busy) return;
    const task = window.requestAnimationFrame(() => {
      restoreQuickFocus.current = false;
      if (document.activeElement === document.body) document.getElementById(quickFocusId)?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(task);
  }, [busy, openDirectly, quickFocusId]);

  const select = (value: string | null, create?: QuickCreateSection) => {
    const nextSection = !explicitMarket && value === "market" ? defaultMarketSection : value;
    if (!nextSection || !sections.some(entry => entry.key === nextSection)) return;
    setDirectCreate(create);
    setParams(previous => {
      const next = new URLSearchParams(previous);
      next.set("section", nextSection);
      return next;
    });
  };
  const saveDetails = async (values: BusinessFormData) => {
    if (!editor) return;
    try {
      await save.mutateAsync({ values, previous: editor });
    } catch {
      // Keep the draft open. The mutation reports the local storage error.
    }
  };
  const editBusiness: MouseEventHandler<HTMLButtonElement> = event => {
    if (!business || busy || query.isError) return;
    editOrigin.current = event.currentTarget;
    setEditor(business);
    setEditorOpen(true);
  };
  const retryDetail: MouseEventHandler<HTMLButtonElement> = event => {
    if (!explicitMarket && event.currentTarget.ownerDocument.activeElement === event.currentTarget) {
      retryOrigin.current = event.currentTarget;
    }
    void query.refetch();
  };
  const closeQuickCreate = () => {
    if (!openDirectly) return;
    restoreQuickFocus.current = true;
    setDirectCreate(undefined);
  };
  const saleSection = selected.key === "pos" || selected.key === "sales" ? selected.key : undefined;
  const tabOptions = explicitMarket ? sections : primarySections;
  const sectionValue = inMarket ? "market" : selected.key;
  const renderTabs = (options: ReadonlyArray<{key: string; label: string}>) => options.map(entry => (
    <StyledTab key={entry.key} type="button" value={entry.key} label={t(entry.label)}
      id={`${region}-tab-${entry.key}`} aria-controls={`${region}-panel`} />
  ));
  const mainNavigation = mobile ? (
    <SelectSingleInput label={t("business:demo_business_section")} value={sectionValue} onChange={select} clearable={false}
      options={tabOptions.map(entry => ({ value: entry.key, label: t(entry.label) }))} />
  ) : (
    <StyledTabs value={sectionValue} onChange={(_event, value: string) => select(value)}
      variant="scrollable" scrollButtons="auto" aria-label={t("business:demo_business_section")}>
      {renderTabs(tabOptions)}
    </StyledTabs>
  );
  const editorDialog = editor && <BusinessModal open={explicitMarket || editorOpen} initialData={editor} isSubmitting={save.isPending}
    onClose={() => {
      if (save.isPending) return;
      if (explicitMarket) setEditor(undefined);
      else setEditorOpen(false);
    }}
    onExited={explicitMarket ? undefined : () => {
      const origin = editOrigin.current;
      editOrigin.current = null;
      setEditor(undefined);
      (origin?.isConnected && !origin.disabled ? origin : headingRef.current)?.focus({ preventScroll: true });
    }}
    onSubmit={saveDetails} />;
  const top = <>
    <Button component={Link} to={explicitMarket ? DEMO_MARKET_ROUTE : BUSINESS_ROUTE}
      startIcon={<ArrowBackOutlined />} sx={explicitMarket ? linkButton : undefined}>
      {t("business:back_to_list")}
    </Button>
    {query.isLoading && (explicitMarket
      ? <Skeleton loading name="demo-business-detail"><BusinessNotice variant="outlined" sx={{ height: 140 }} /></Skeleton>
      : <Skeleton loading name="demo-business-detail" fallback={<BusinessDetailHeaderSkeleton expanded={headerExpanded} />}>
        <BusinessDetailHeaderSurface aria-hidden="true" sx={{ minHeight: 104 }} />
      </Skeleton>)}
    {removed ? <Alert severity="info">{t("business:demo_business_missing")}</Alert> :
      query.isError && <BusinessLoadError error={query.error} busy={query.isFetching} onRetry={retryDetail} />}
  </>;
  const header = business && !removed && (explicitMarket ? (
    <>
      <BusinessToolbar>
        <Stack spacing={0.5} sx={{ minWidth: 0 }}>
          <PageTitle variant="h1" sx={{ overflowWrap: "anywhere" }}>{business.name}</PageTitle>
          {!!getBusinessDescription(business) && <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{getBusinessDescription(business)}</Typography>}
        </Stack>
        <Button variant="outlined" sx={linkButton} onClick={() => setEditor(business)} disabled={busy || query.isError}>
          {t("business:edit_business")}
        </Button>
      </BusinessToolbar>
      {mainNavigation}
    </>
  ) : (
    <BusinessDetailHeaderSurface>
      <BusinessDetailHeading name={business.name} active={business.is_active} description={getBusinessDescription(business)}
        expanded={headerExpanded} detailsId={detailId} headingRef={headingRef}
        actions={<>
          <Button variant="outlined" startIcon={<EditOutlined />} disabled={busy || query.isError} onClick={editBusiness}>
            {t("business:edit_business")}
          </Button>
          <Button variant="outlined" startIcon={<PersonAddOutlined />} disabled={busy}
            onClick={() => select("collaborators")}>{t("business:action_add_collaborator")}</Button>
        </>}
      />
      <DemoDetailNav>
        <DemoDetailNavRow>
          {mainNavigation}
          <BusinessDetailDisclosure expanded={headerExpanded} detailsId={detailId}
            onToggle={() => setHeaderExpanded(previous => !previous)} disabled={busy} />
        </DemoDetailNavRow>
        {inMarket && (mobile ? (
          <Box sx={{ pt: 1 }}>
            <SelectSingleInput id={marketSelectId} label={t("business:market_lists.market")} value={selected.key} onChange={select}
              clearable={false} options={marketSections.map(entry => ({ value: entry.key, label: t(entry.label) }))} />
          </Box>
        ) : (
          <MarketTabs value={selected.key} onChange={(_event, value: string) => select(value)}
            variant="scrollable" scrollButtons="auto" aria-label={t("business:market_lists.market")}>
            {renderTabs(marketSections)}
          </MarketTabs>
        ))}
      </DemoDetailNav>
    </BusinessDetailHeaderSurface>
  ));

  return <Stack spacing={3}>
    {explicitMarket ? <Box data-business-header sx={{ display: "contents" }}>{top}{header}</Box> : <EditorialThemeProvider>
      <DemoDetailSurface data-business-header>{top}{header}{editorDialog}</DemoDetailSurface>
    </EditorialThemeProvider>}
    {business && !removed && <>
      <Box role={mobile ? "region" : "tabpanel"} id={`${region}-panel`} aria-label={mobile ? t(selected.label) : undefined}
        aria-labelledby={mobile ? undefined : `${region}-tab-${selected.key}`} sx={{ minWidth: 0 }}>
        <Suspense fallback={<RouteLoader />}>
          {selected.key === "overview" && (explicitMarket ? (
            <DemoBusinessOverview businessId={id} onOpenInvoices={() => select("invoices")} />
          ) : (
            <EditorialThemeProvider>
              <DemoBusinessOverview businessId={id} editorial onOpenInvoices={() => select("invoices")}
                onCreateInvoice={() => select("invoices", "invoices")}
                onCreateProvider={() => select("providers", "providers")} />
            </EditorialThemeProvider>
          ))}
          {selected.key === "cash" && <DemoCashSection businessId={id} editorial={!explicitMarket} />}
          {selected.key === "providers" && <DemoProvidersTab businessId={id} demoLoginState={loginState}
            isCreateModalOpenDirectly={openDirectly} onCloseDirectCreateModal={closeQuickCreate} />}
          {selected.key === "products" && <EditorialThemeProvider enabled={!explicitMarket}>
            <DemoProductsTab businessId={id}
              invoiceGate={<BlockedBusinessSection inline loginState={loginState} message="business:demo_invoice_locked" />} />
          </EditorialThemeProvider>}
          {selected.key === "ecommerce" && <DemoEcommerceEntry businessId={id} businessName={business.name}
            onOpenProducts={() => select("products")} />}
          {selected.key === "invoices" && <Stack spacing={2}>
            <EditorialThemeProvider enabled={!explicitMarket}>
              <BlockedBusinessSection loginState={loginState} message="business:demo_invoice_locked" />
            </EditorialThemeProvider>
            <DemoInvoicesTab businessId={id} demo isCreateModalOpenDirectly={openDirectly}
              onCloseDirectCreateModal={closeQuickCreate} />
          </Stack>}
          {selected.key === "lists" && <DemoListsTab businessId={id} />}
          {saleSection && <DemoSalesWorkspace businessId={id} businessName={business.name} section={saleSection} />}
          {selected.key === "collaborators" && <BlockedBusinessSection loginState={loginState} message="core:demo_preview.function_locked" />}
        </Suspense>
      </Box>
      {explicitMarket && editorDialog}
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
