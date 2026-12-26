import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import BlockOutlined from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlined from "@mui/icons-material/CheckCircleOutlineOutlined";
import CloudDownloadOutlined from "@mui/icons-material/CloudDownloadOutlined";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import TableChartOutlined from "@mui/icons-material/TableChartOutlined";
import { isAxiosError } from "axios";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import { BusinessCardSkeleton, TableSkeleton } from "../../../../../../components/skeletons";
import EditorialThemeProvider from "../../../../../../providers/EditorialThemeProvider";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";
import { compactTableFrame } from "@nodia/ui-preferences/theme";
import { CatalogResults, CatalogSurface } from "../../../../../generalSettings/catalogStyles";
import ProviderVisitPreference from "../../../../../notifications/components/ProviderVisitPreference";
import BusinessPagination from "../../../../components/BusinessPagination";
import BusinessStatusFilter from "../../../../components/BusinessStatusFilter/BusinessStatusFilter";
import { demoSupplierErrorKey } from "../../../../infrastructure/demoSuppliers";
import type { ProviderEntity } from "../../../../infrastructure/types";
import { useCreateProvider, useExportProvidersCsv, useProviders, useUpdateProvider } from "../../../../infrastructure/useServices";
import { ProviderBulkImport } from "./components/ProviderBulkImport";
import { downloadCSVFile } from "./components/ProviderBulkImport/helpers";
import ProviderModal, { type ProviderFormData } from "./components/ProviderModal";
import useDemoSuppliers from "./hooks/useDemoSuppliers";
import useProviderContactsOpening from "./hooks/useProviderContactsOpening";
import ProviderCatalogResults from "./ProviderCatalogResults";

interface Props {
  businessId: string;
  isCreateModalOpenDirectly?: boolean;
  onCloseDirectCreateModal?: () => void;
  demoLoginState?: { demoReturnPath: string };
}

type ProviderSelection = ProviderEntity & { revision?: number };
type Editor = { action: "create" } | { action: "edit" | "activity"; provider: ProviderSelection } | { action: "import" };
const menuPaper = { sx: { ...clientEditorialTypography, minWidth: 176 } };
const alertSx = {
  flexWrap: { xs: "wrap", sm: "nowrap" },
  "& .MuiAlert-message": { minWidth: 0, overflowWrap: "anywhere" },
  "& .MuiAlert-action": { ml: { xs: 0, sm: "auto" }, alignItems: "center", width: { xs: "100%", sm: "auto" } },
};

function ProviderCatalog({
  businessId, isCreateModalOpenDirectly = false, onCloseDirectCreateModal, demoLoginState,
}: Props) {
  const { t, i18n } = useTranslation(["business", "core", "provider_contacts"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const demo = Boolean(demoLoginState);
  const focusPrefix = useId();
  const root = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const manageButton = useRef<HTMLButtonElement>(null);
  const downloadButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<string | HTMLElement | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | null>("active");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [manageMenu, setManageMenu] = useState<HTMLElement | null>(null);
  const [downloadMenu, setDownloadMenu] = useState<HTMLElement | null>(null);
  const [rowMenu, setRowMenu] = useState<{ anchor: HTMLElement; provider: ProviderEntity; mobile: boolean } | null>(null);
  const [contactsProvider, setContactsProvider] = useState<ProviderEntity | null>(null);
  const { Component: ProviderContacts, open: openContacts, loadingProviderId, failedProvider } =
    useProviderContactsOpening(businessId, setContactsProvider, undefined, demo);

  const active = status === null ? undefined : status === "active";
  const accountProviders = useProviders({
    page: page + 1,
    limit: rowsPerPage,
    q: { business_id_eq: businessId, search: search.trim() || undefined, is_active_eq: active, s: "created_at desc" },
  }, { enabled: !demo });
  const localProviders = useDemoSuppliers(businessId, { page: page + 1, limit: rowsPerPage, search, active }, demo);
  const { data, error, isLoading, isFetching, isError, refetch } = demo ? localProviders.query : accountProviders;
  const accessDenied = isAxiosError(error) && [401, 403, 404].includes(error.response?.status ?? 0);
  const providers = accessDenied ? [] : data?.data ?? [];
  const visiblePage = demo && data && !localProviders.query.isPlaceholderData ? data.meta.page - 1 : page;
  const createMutation = useCreateProvider();
  const updateMutation = useUpdateProvider();
  const exportMutation = useExportProvidersCsv();
  const isSaving = demo ? localProviders.write.isPending : createMutation.isPending || updateMutation.isPending;
  const isBusy = isLoading || isFetching || isSaving || exportMutation.isPending;
  const disabled = isBusy || isError || loadingProviderId !== null;
  const selected = editor?.action === "edit" ? editor.provider : null;
  const activity = editor?.action === "activity" ? editor.provider : null;
  const showEditor = editor?.action === "create" || editor?.action === "edit" || isCreateModalOpenDirectly;
  const layerBusy = isBusy || loadingProviderId !== null || Boolean(editor || showEditor || contactsProvider);
  const triggerId = (provider: ProviderEntity, action: "contacts" | "menu") => `${focusPrefix}-${action}-${provider.id}`;

  useEffect(() => {
    if (layerBusy || !opener.current) return;
    const frame = requestAnimationFrame(() => {
      const surface = root.current;
      const origin = opener.current;
      opener.current = null;
      if (!surface || !origin) return;
      const { activeElement, body } = surface.ownerDocument;
      if (activeElement && activeElement !== body &&
          !activeElement.closest('[role="dialog"], [role="menu"]')) return;
      const target = typeof origin === "string" ? surface.ownerDocument.getElementById(origin) : origin;
      if (target?.isConnected && !target.matches(":disabled, [aria-disabled='true']")) {
        target.focus({ preventScroll: true });
      } else {
        heading.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [layerBusy]);

  // Changing the layout replaces the anchor, so dismiss and focus its replacement.
  useEffect(() => {
    if (rowMenu && mobile !== rowMenu.mobile) {
      const frame = requestAnimationFrame(() => {
        setRowMenu(null);
        root.current?.ownerDocument.getElementById(rowMenu.anchor.id)?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [mobile, rowMenu]);

  const startContacts = (provider: ProviderEntity) => {
    if (disabled) return;
    opener.current = triggerId(provider, "contacts");
    void openContacts(provider);
  };

  const openManageAction = (action: "create" | "import") => {
    opener.current = manageButton.current;
    setManageMenu(null);
    setEditor({ action });
  };

  const openRowAction = (action: "edit" | "activity", provider: ProviderSelection) => {
    opener.current = triggerId(provider, "menu");
    setRowMenu(null);
    setEditor({ action, provider });
  };

  const closeEditor = () => {
    setEditor(null);
    if (isCreateModalOpenDirectly) onCloseDirectCreateModal?.();
  };

  const download = async (current: boolean) => {
    if (disabled || demo) return;
    setDownloadMenu(null);
    if (current && !providers.length) {
      sileo.warning({ title: t("business:download_empty_warning") });
      return;
    }
    opener.current = downloadButton.current;
    const english = i18n.language.startsWith("en");
    const filename = current
      ? (english ? "providers_view.csv" : "proveedores_vista.csv")
      : (english ? "providers_all.csv" : "proveedores_todos.csv");
    try {
      const csv = await exportMutation.mutateAsync({
        business_id: businessId,
        lang: i18n.language,
        ...(current ? { ids: providers.map((provider) => provider.id) } : {}),
      });
      downloadCSVFile(csv, filename);
      sileo.success({ title: t("business:download_success_title") });
    } catch {
      // The export hook reports the failure.
    }
  };

  const confirmActivity = async () => {
    if (!activity || disabled) return;
    try {
      const values = { is_active: !activity.is_active };
      if (demo) await localProviders.write.mutateAsync({ previous: activity, values });
      else await updateMutation.mutateAsync({ id: activity.id, payload: values });
      setEditor(null);
    } catch {
      // Preserve the confirmation and its action after a rejected write.
    }
  };

  const saveProvider = async (payload: ProviderFormData) => {
    if (disabled) return;
    try {
      if (demo) {
        const { name, tax, is_active } = payload;
        await localProviders.write.mutateAsync({ previous: selected ?? undefined, values: { name, tax, is_active } });
      } else if (selected) {
        await updateMutation.mutateAsync({ id: selected.id, payload });
      } else {
        await createMutation.mutateAsync({ business_id: businessId, ...payload });
      }
      closeEditor();
    } catch {
      // The editor keeps the draft and can retry.
    }
  };

  if (editor?.action === "import") return <ProviderBulkImport
    businessId={businessId}
    onCancel={closeEditor}
    onSuccess={() => { closeEditor(); void refetch(); }}
  />;

  if (contactsProvider && ProviderContacts) return <ProviderContacts
    key={contactsProvider.id}
    providerId={contactsProvider.id}
    providerName={contactsProvider.name}
    demoBusinessId={demo ? businessId : undefined}
    onBack={() => setContactsProvider(null)}
  />;

  return <CatalogSurface ref={root} sx={{ display: "grid", gap: 2 }}>
    <Box component="h2" ref={heading} tabIndex={-1} sx={{
      width: "fit-content", m: 0,
      fontFamily: "var(--nodia-editorial-display)",
      fontSize: "clamp(1.625rem, 1.35rem + .9vw, 2.25rem)", fontWeight: 600, lineHeight: 1.12,
    }}>{t("business:tab_providers")}</Box>
    {demoLoginState ? <Alert severity="info" sx={alertSx}
      action={<Button component={Link} to="/login" state={demoLoginState}>{t("auth:login_title")}</Button>}
    >
      {t("business:demo_supplier_reminders_locked")}
    </Alert> : <ProviderVisitPreference businessId={businessId} />}
    {loadingProviderId !== null && <LinearProgress aria-label={t("provider_contacts:loading")} />}
    {failedProvider && <Alert severity="error" sx={alertSx} action={
      <Button disabled={disabled} onClick={() => startContacts(failedProvider)}>{t("core:retry")}</Button>
    }>{t("provider_contacts:load_error")}</Alert>}
    {isError && <Alert severity="error" sx={alertSx} action={
      <Button color="inherit" disabled={isFetching} onClick={(event) => {
        opener.current = event.currentTarget;
        void refetch();
      }}>{t("core:retry")}</Button>
    }>
      {t(demo ? (demoSupplierErrorKey(error) ?? "core:demo_storage_errors.failed") : "core:server_error_alert")}
    </Alert>}
    <Box sx={{
      display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center",
      "& .MuiOutlinedInput-root, & > button": { minHeight: 44 },
    }}>
      <Box sx={{ flex: { xs: "1 1 100%", md: "1 1 18rem" }, minWidth: 0 }}>
        <InputSearch value={search} onChange={(value) => { setSearch(value); setPage(0); }}
          placeholder={t("business:search_providers_placeholder")} fullWidth disabled={disabled} />
      </Box>
      <BusinessStatusFilter value={status} onChange={(value) => { setStatus(value); setPage(0); }} disabled={disabled} />
      {!demo && <Button ref={downloadButton} id={`${focusPrefix}-download-trigger`} variant="outlined" startIcon={<FileDownloadOutlined />} endIcon={<KeyboardArrowDown />}
        disabled={disabled} onClick={(event) => setDownloadMenu(event.currentTarget)}
        aria-haspopup="menu" aria-expanded={Boolean(downloadMenu)}
        aria-controls={downloadMenu ? `${focusPrefix}-downloads` : undefined}
        sx={{ width: { xs: "100%", sm: "auto" }, ml: { sm: "auto", md: 0 } }} data-testid="download-providers-csv-btn"
      >{t("business:download_csv")}</Button>}
      <Button ref={manageButton} id={`${focusPrefix}-manage-trigger`} variant="contained" startIcon={demo ? <AddOutlined /> : undefined}
        endIcon={demo ? undefined : <KeyboardArrowDown />} disabled={disabled}
        aria-haspopup={demo ? undefined : "menu"} aria-expanded={demo ? undefined : Boolean(manageMenu)}
        aria-controls={manageMenu ? `${focusPrefix}-manage` : undefined}
        onClick={(event) => demo ? openManageAction("create") : setManageMenu(event.currentTarget)}
        sx={{ width: { xs: "100%", sm: "auto" }, ml: demo ? { sm: "auto", md: 0 } : 0 }} data-testid="manage-providers-btn"
      >{t(demo ? "business:add_single_provider" : "business:manage_providers")}</Button>
    </Box>
    <CatalogResults aria-busy={isLoading || isFetching}
      sx={(theme) => ({ [theme.breakpoints.up("sm")]: compactTableFrame(theme) })}>
      {isFetching && !isLoading && <LinearProgress sx={{ position: "absolute", insetInline: 0, top: 0, zIndex: 2 }} />}
      <Skeleton loading={isLoading} fallback={mobile ? <Stack spacing={1.5} sx={{ py: 1.5 }}>
        <BusinessCardSkeleton /><BusinessCardSkeleton />
      </Stack> : <Box sx={{ overflow: "hidden" }}><TableSkeleton columns={[
        { header: t("business:provider_name") }, { width: 100, header: t("business:provider_id") },
        { width: 110, align: "right", header: t("business:provider_tax") }, { width: 80, align: "right", header: t("core:actions") },
      ]} rows={Math.min(rowsPerPage, 10)} /></Box>}>
        {providers.length ? <ProviderCatalogResults
          providers={providers} mobile={mobile} disabled={disabled} loadingContactId={loadingProviderId}
          triggerId={triggerId} menuId={`${focusPrefix}-row-menu`} openMenuProviderId={rowMenu?.provider.id}
          onContacts={startContacts}
          onMenu={(event: MouseEvent<HTMLButtonElement>, provider) => setRowMenu({ anchor: event.currentTarget, provider, mobile })}
        /> : !isError && <Box sx={{ py: 4, textAlign: "center" }}>
          <Typography sx={{ fontWeight: 600 }}>{t("business:providers_empty_title")}</Typography>
          <Typography variant="body2" color="text.secondary">{t("business:providers_empty_desc")}</Typography>
        </Box>}
      </Skeleton>
      {!accessDenied && (providers.length > 0 || Boolean(data?.meta.total_items)) && <BusinessPagination
        component="div" count={data?.meta.total_items ?? providers.length} page={visiblePage}
        onPageChange={(_, nextPage) => setPage(nextPage)}
        rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
        rowsPerPageOptions={[25, 50, 100, 150, 200]} disabled={disabled}
        labelRowsPerPage={t("core:pagination.rows_per_page")}
        labelDisplayedRows={({ from, to, count }) => `${from}–${to} ${t("core:pagination.of")} ${count !== -1 ? count : `${t("core:pagination.more_than")} ${to}`}`}
      />}
    </CatalogResults>
    <Menu anchorEl={downloadMenu} open={Boolean(downloadMenu)} onClose={() => setDownloadMenu(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
      slotProps={{ paper: menuPaper, list: { id: `${focusPrefix}-downloads`, "aria-labelledby": `${focusPrefix}-download-trigger` } }}>
      <MenuItem disabled={disabled} onClick={() => void download(true)} data-testid="menu-download-current-view-providers">
        <ListItemIcon><TableChartOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:download_current_view")}</ListItemText>
      </MenuItem>
      <MenuItem disabled={disabled} onClick={() => void download(false)} data-testid="menu-download-all-providers">
        <ListItemIcon><CloudDownloadOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:download_all_data")}</ListItemText>
      </MenuItem>
    </Menu>
    <Menu anchorEl={manageMenu} open={Boolean(manageMenu)} onClose={() => setManageMenu(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
      slotProps={{ paper: menuPaper, list: { id: `${focusPrefix}-manage`, "aria-labelledby": `${focusPrefix}-manage-trigger` } }}>
      <MenuItem disabled={disabled} onClick={() => openManageAction("create")} data-testid="add-single-provider-menu-item">
        <ListItemIcon><AddOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:add_single_provider")}</ListItemText>
      </MenuItem>
      <MenuItem disabled={disabled} onClick={() => openManageAction("import")} data-testid="add-bulk-providers-menu-item">
        <ListItemIcon><CloudUploadOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:add_bulk_providers")}</ListItemText>
      </MenuItem>
    </Menu>
    <Menu anchorEl={rowMenu?.anchor} open={rowMenu?.mobile === mobile} onClose={() => setRowMenu(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
      slotProps={{ paper: menuPaper, list: { id: `${focusPrefix}-row-menu`, "aria-labelledby": rowMenu?.anchor.id } }}>
      <MenuItem disabled={disabled} onClick={() => rowMenu && openRowAction("edit", rowMenu.provider)} data-testid="menu-item-edit-provider">
        <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:action_update")}</ListItemText>
      </MenuItem>
      <MenuItem disabled={disabled} onClick={() => rowMenu && openRowAction("activity", rowMenu.provider)} data-testid="menu-item-toggle-provider">
        <ListItemIcon>{rowMenu?.provider.is_active ? <BlockOutlined fontSize="small" color="error" /> : <CheckCircleOutlineOutlined fontSize="small" color="success" />}</ListItemIcon>
        <ListItemText>{t(rowMenu?.provider.is_active ? "business:action_deactivate" : "business:action_activate")}</ListItemText>
      </MenuItem>
    </Menu>
    {activity && <ConfirmDialog open autoFocusCancel closeOnEscape onClose={closeEditor} onConfirm={confirmActivity}
      title={t(activity.is_active ? "business:confirm_deactivate_provider_title" : "business:confirm_activate_provider_title")}
      message={t(activity.is_active ? "business:confirm_deactivate_provider_message" : "business:confirm_activate_provider_message", { name: activity.name })}
      confirmText={t(activity.is_active ? "business:action_deactivate" : "business:action_activate")}
      confirmDisabled={disabled} isLoading={isSaving}
    />}
    {showEditor && <ProviderModal demo={demo} open onClose={closeEditor} onSubmit={saveProvider} initialData={selected} isSubmitting={disabled} />}
  </CatalogSurface>;
}

export function ProvidersTab(props: Props) {
  return <EditorialThemeProvider><ProviderCatalog key={props.businessId} {...props} /></EditorialThemeProvider>;
}

export default ProvidersTab;
