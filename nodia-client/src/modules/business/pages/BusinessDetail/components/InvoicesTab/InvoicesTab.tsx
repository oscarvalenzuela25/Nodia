import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import BlockOutlined from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlined from "@mui/icons-material/CheckCircleOutlineOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import { BusinessCardSkeleton, TableSkeleton } from "../../../../../../components/skeletons";
import { canUseDemoMarketData, demoStorageErrorKey } from "../../../../../../demo/demoQuerySync";
import EditorialThemeProvider from "../../../../../../providers/EditorialThemeProvider";
import useAuthStore from "../../../../../../store/authStore";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";
import { compactTableFrame } from "@nodia/ui-preferences/theme";
import { CatalogResults, CatalogSurface } from "../../../../../generalSettings/catalogStyles";
import BusinessPagination from "../../../../components/BusinessPagination";
import { getDemoInvoices } from "../../../../infrastructure/demoBusinessAccountingReads";
import { formatClp, moneyInteger } from "../../../../infrastructure/salesPolicies";
import type { InvoiceEntity } from "../../../../infrastructure/types";
import { useCashMutation } from "../../../../infrastructure/useCashServices";
import { useInvoices, useUpdateInvoice } from "../../../../infrastructure/useServices";
import { formatOverviewInvoiceDate, isOverviewScopeError, overviewLocale } from "../OverviewTab/overviewValues";
import InvoiceEditor from "./components/InvoiceModal/InvoiceEditor";
import InvoicePreviewModal, { DemoInvoicePreview } from "./components/InvoicePreviewModal/InvoicePreviewModal";
import InvoiceCatalogFilters from "./InvoiceCatalogFilters";
import InvoiceCatalogRecords, { type InvoiceRowAction } from "./InvoiceCatalogRecords";
import { initialInvoiceFilters, type InvoiceFilters } from "./invoiceFilters";

interface Props {
  businessId: string;
  isCreateModalOpenDirectly?: boolean;
  onCloseDirectCreateModal?: () => void;
  demo?: boolean;
}

type Layer =
  | { kind: "editor"; invoiceId?: string }
  | { kind: "activity"; invoice: InvoiceEntity }
  | { kind: "preview"; invoice: InvoiceEntity; open: boolean };

function InvoiceCatalog({
  businessId, isCreateModalOpenDirectly = false, onCloseDirectCreateModal, demo = false,
  actorId, sessionVersion,
}: Props & { actorId: string; sessionVersion: number }) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const demoActive = demo && canUseDemoMarketData();
  const scope = { businessId, actorId, sessionVersion, ...(demo ? { local: true as const } : {}) };
  const locale = overviewLocale(i18n.resolvedLanguage ?? i18n.language);
  const formatDate = (date?: string) => formatOverviewInvoiceDate(date, locale);
  const prefix = useId();
  const surface = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<string | HTMLElement | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [filters, setFilters] = useState(initialInvoiceFilters);
  const [layer, setLayer] = useState<Layer | null>(null);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; invoice: InvoiceEntity; mobile: boolean } | null>(null);
  const [menuFocus, setMenuFocus] = useState<string | null>(null);

  const params = {
    q: {
      business_id_eq: businessId,
      code_cont: search || undefined,
      code_in: filters.codes.length ? filters.codes : undefined,
      provider_id_in: filters.providers.length ? filters.providers : undefined,
      issue_date_gteq: filters.from || undefined,
      issue_date_lteq: filters.to || undefined,
      is_active_eq: filters.active === null ? undefined : filters.active === "active",
      s: "created_at desc",
    },
    page: page + 1,
    limit: rowsPerPage,
  };
  const accountQuery = useInvoices(params, { enabled: !demo });
  const demoQuery = useQuery({
    queryKey: ["demo", "business-invoices", sessionVersion, businessId, params],
    queryFn: ({ signal }) => getDemoInvoices(businessId, params, signal),
    enabled: demoActive,
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const query = demo ? demoQuery : accountQuery;
  const { data, isLoading, isFetching, isError, error, refetch } = query;
  const validPage = Array.isArray(data?.data) && data.data.every((invoice) =>
    invoice?.business_id === businessId && Boolean(invoice.id) &&
    typeof invoice.is_active === "boolean" && moneyInteger(invoice.total_amount) !== null &&
    (invoice.code == null || typeof invoice.code === "string") &&
    (!invoice.path_storage || typeof invoice.path_storage === "string"),
  );
  const unavailable = isOverviewScopeError(error) || (Boolean(data) && !validPage);
  const readError = isError || unavailable;
  const invoices = unavailable || !validPage ? [] : data.data;
  const count = unavailable ? 0 : data?.meta?.total_items ?? invoices.length;
  const lastPage = Math.max(0, Math.ceil(count / rowsPerPage) - 1);
  const summaryTotal = invoices.reduce((sum, invoice) => sum + BigInt(moneyInteger(invoice.total_amount) ?? "0"), 0n);

  const updateMutation = useUpdateInvoice();
  const demoUpdate = useCashMutation(scope);
  const updating = demo ? demoUpdate.busy : updateMutation.isPending;
  const busy = isLoading || isFetching || updating || (demo && !demoActive);
  const disabled = busy || readError;
  const directOpen = isCreateModalOpenDirectly && !unavailable;
  const layerBusy = busy || Boolean(layer || directOpen);
  const activity = layer?.kind === "activity" ? layer.invoice : undefined;
  const preview = layer?.kind === "preview" ? layer : undefined;
  const editId = layer?.kind === "editor" ? layer.invoiceId : undefined;
  const editorOpen = layer?.kind === "editor" || directOpen;

  if (validPage && !isFetching && !readError && page > lastPage) setPage(lastPage);
  if (unavailable) {
    if (layer) setLayer(null);
    if (menu) setMenu(null);
  } else if (menu && menu.mobile !== mobile) {
    setMenuFocus(menu.anchor.id);
    setMenu(null);
  }

  useEffect(() => {
    if (!menuFocus) return;
    const frame = requestAnimationFrame(() => {
      surface.current?.ownerDocument.getElementById(menuFocus)?.focus();
      setMenuFocus(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [menuFocus]);

  useEffect(() => {
    if (layerBusy || !opener.current) return;
    const frame = requestAnimationFrame(() => {
      const root = surface.current;
      const origin = opener.current;
      opener.current = null;
      if (!root || !origin) return;
      const { activeElement, body } = root.ownerDocument;
      if (activeElement && activeElement !== body && !root.contains(activeElement) &&
          !activeElement.closest('[role="dialog"], [role="menu"]')) return;
      const target = typeof origin === "string" ? root.ownerDocument.getElementById(origin) : origin;
      if (target?.isConnected && !target.matches(":disabled, [aria-disabled='true']")) {
        target.focus({ preventScroll: true });
      } else {
        heading.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [layerBusy, query.dataUpdatedAt, query.errorUpdatedAt]);

  const demoError = demo && error ? (demoStorageErrorKey(error) ?? "core:demo_storage_errors.failed") : undefined;
  useEffect(() => {
    if (demoError) sileo.error({ title: i18n.t(demoError) });
  }, [demoError, i18n, query.errorUpdatedAt]);

  const triggerId = (invoice: InvoiceEntity, action: InvoiceRowAction) => `${prefix}-${action}-${invoice.id}`;
  const apply = (next: InvoiceFilters) => {
    setFilters(next);
    setPage(0);
  };
  const remove = (next: InvoiceFilters) => {
    opener.current = heading.current;
    apply(next);
  };
  const openPreview = (invoice: InvoiceEntity, origin: InvoiceRowAction = "preview") => {
    if (disabled || !invoice.path_storage) return;
    opener.current = triggerId(invoice, origin);
    setMenu(null);
    setLayer({ kind: "preview", invoice, open: true });
  };
  const closeEditor = () => {
    setLayer(null);
    if (isCreateModalOpenDirectly) onCloseDirectCreateModal?.();
  };
  const chooseRowAction = (kind: "activity" | "editor", invoice: InvoiceEntity) => {
    if (disabled) return;
    opener.current = triggerId(invoice, "menu");
    setMenu(null);
    setLayer(kind === "editor" ? { kind, invoiceId: invoice.id } : { kind, invoice });
  };
  const confirmToggle = async () => {
    if (!activity || disabled) return;
    const values = { is_active: !activity.is_active };
    if (demo) {
      if (activity.version === undefined) return;
      const outcome = await demoUpdate.submit({ operation: "invoice_update", id: activity.id,
        fields: { expected_version: activity.version, ...values } });
      if (outcome?.status === "committed") setLayer(null);
      return;
    }
    try {
      await updateMutation.mutateAsync({ id: activity.id, payload: values });
      setLayer(null);
    } catch {
      // Keep the confirmation on a rejected update.
    }
  };
  const copy = async (invoice: InvoiceEntity) => {
    if (disabled || !invoice.path_storage) return;
    setMenu(null);
    try {
      await navigator.clipboard.writeText(invoice.path_storage);
      sileo.success({ title: t("business:invoice_path_copied_toast"), description: invoice.path_storage });
    } catch {
      sileo.error({ title: t("core:server_error_toast") });
    }
  };

  return <CatalogSurface ref={surface} sx={{ display: "grid", gap: 2 }}>
    <Box component="h2" ref={heading} tabIndex={-1} sx={{
      width: "fit-content", m: 0, fontFamily: "var(--nodia-editorial-display)",
      fontSize: "clamp(1.625rem, 1.35rem + .9vw, 2.25rem)", fontWeight: 600, lineHeight: 1.12,
    }}>{t("business:tab_invoices")}</Box>
    {readError && <Alert severity="error" action={
      <Button color="inherit" disabled={isFetching} onClick={(event) => {
        opener.current = event.currentTarget;
        void refetch({ cancelRefetch: false });
      }}>{t("core:retry")}</Button>
    } sx={{ flexWrap: { xs: "wrap", sm: "nowrap" }, "& .MuiAlert-action": { ml: { xs: 0, sm: "auto" } } }}>
      {t(demoError ?? "core:server_error_alert")}
    </Alert>}
    <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>
      <Box sx={{ flex: { xs: "1 1 100%", md: "1 1 18rem" }, minWidth: 0 }}>
        <InputSearch value={search} onChange={(value) => { setSearch(value); setPage(0); }}
          placeholder={t("business:search_invoices_placeholder")} disabled={disabled} fullWidth />
      </Box>
      {!unavailable && <InvoiceCatalogFilters value={filters} disabled={disabled} businessId={businessId} demo={demo}
        onApply={apply} onRemove={remove} formatDate={formatDate} />}
      <Button variant="contained" startIcon={<AddOutlined />} disabled={disabled}
        onClick={(event) => { opener.current = event.currentTarget; setLayer({ kind: "editor" }); }}
        sx={{ ml: { sm: "auto", md: 0 }, width: { xs: "100%", sm: "auto" }, minHeight: 44 }}
        data-testid="new-invoice-btn">
        {t("business:new_invoice_btn")}
      </Button>
    </Box>
    {!unavailable && <Box data-testid="invoices-visible-summary" aria-hidden={!data || undefined} sx={{
      display: "flex", flexWrap: "wrap", gap: { xs: 1.5, sm: 3 }, alignItems: "baseline",
      minHeight: 52, pb: 1, fontVariantNumeric: "tabular-nums",
    }}>
      {data && <>
      <Typography variant="body2" color="text.secondary">
        {t("business:invoices_visible_count_label")}:{" "}
        <Box component="strong" color="text.primary" data-testid="invoices-visible-count">{invoices.length}</Box>
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t("business:invoices_visible_total_label")}:{" "}
        <Box component="strong" color="text.primary" data-testid="invoices-visible-total">
          {formatClp(summaryTotal.toString(), i18n.language)}
        </Box>
      </Typography>
      <Box component="details" sx={{ "&[open]": { flexBasis: "100%" } }}>
        <Box component="summary" aria-label={t("business:invoices_visible_info_label")} data-testid="invoices-visible-info-icon"
          sx={{ cursor: "pointer", width: "fit-content", minHeight: 44, px: 0.75, lineHeight: "44px", color: "text.secondary" }}>
          <InfoOutlined sx={{ fontSize: 18, verticalAlign: "text-bottom" }} />
        </Box>
        <Typography variant="body2" color="text.secondary">{t("business:invoices_visible_info_tooltip")}</Typography>
      </Box>
      </>}
    </Box>}
    <CatalogResults aria-busy={isLoading || isFetching}
      sx={(theme) => ({ [theme.breakpoints.up("sm")]: compactTableFrame(theme) })}>
      {isFetching && !isLoading && <LinearProgress sx={{ position: "absolute", insetInline: 0, top: 0, zIndex: 2 }} />}
      <Skeleton loading={isLoading} fallback={mobile ? <Stack spacing={1.5} sx={{ py: 1.5 }}>
        <BusinessCardSkeleton /><BusinessCardSkeleton />
      </Stack> : <Box sx={{ overflow: "hidden" }}><TableSkeleton columns={[
        { header: t("business:invoice_document_column") },
        { header: t("business:invoice_issue_date_col") }, { align: "right", header: t("business:invoice_total") },
        { header: t("business:invoice_path") }, { align: "right", header: t("core:actions") },
      ]} rows={8} /></Box>}>
        {invoices.length ? <InvoiceCatalogRecords invoices={invoices} mobile={mobile} disabled={disabled}
          triggerId={triggerId} menuId={`${prefix}-menu`} openMenuInvoiceId={menu?.invoice.id} formatDate={formatDate}
          onPreview={openPreview} onCopy={(invoice) => { void copy(invoice); }}
          onMenu={(event: MouseEvent<HTMLButtonElement>, invoice) => setMenu({ anchor: event.currentTarget, invoice, mobile })}
        /> : !readError && <Box sx={{ py: 4, textAlign: "center" }}>
          <Typography sx={{ fontWeight: 600 }}>{t("business:invoices_empty_title")}</Typography>
          <Typography variant="body2" color="text.secondary">{t("business:invoices_empty_desc")}</Typography>
        </Box>}
      </Skeleton>
      {count > 0 && <BusinessPagination component="div"
        count={count} page={Math.min(page, lastPage)} rowsPerPage={rowsPerPage} rowsPerPageOptions={[25, 50, 100]}
        onPageChange={(_event, nextPage) => setPage(nextPage)}
        onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
        disabled={disabled}
        labelRowsPerPage={t("core:rows_per_page")}
        labelDisplayedRows={({ from, to, count: total }) => t("core:displayed_rows", { from, to, count: total })}
      />}
    </CatalogResults>
    <Menu anchorEl={menu?.anchor} open={menu?.mobile === mobile} onClose={() => setMenu(null)}
      anchorOrigin={{ horizontal: "right", vertical: "bottom" }} transformOrigin={{ horizontal: "right", vertical: "top" }}
      slotProps={{
        paper: { sx: { ...clientEditorialTypography, minWidth: 176 } },
        list: { id: `${prefix}-menu`, "aria-labelledby": menu?.anchor.id },
      }}>
      {!mobile && menu?.invoice.path_storage && <MenuItem disabled={disabled}
        onClick={() => openPreview(menu.invoice, "menu")} data-testid="menu-item-view-invoice-file">
        <ListItemIcon><VisibilityOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:invoice_view_file_tooltip")}</ListItemText>
      </MenuItem>}
      {mobile && menu?.invoice.path_storage && <MenuItem disabled={disabled} onClick={() => { void copy(menu.invoice); }}>
        <ListItemIcon><ContentCopyOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:invoice_copy_path_tooltip")}</ListItemText>
      </MenuItem>}
      <MenuItem disabled={disabled} onClick={() => menu && chooseRowAction("editor", menu.invoice)} data-testid="menu-item-edit-invoice">
        <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:action_update")}</ListItemText>
      </MenuItem>
      <MenuItem disabled={disabled} onClick={() => menu && chooseRowAction("activity", menu.invoice)} data-testid="menu-item-toggle-invoice">
        <ListItemIcon>{menu?.invoice.is_active ? <BlockOutlined fontSize="small" color="error" /> : <CheckCircleOutlineOutlined fontSize="small" color="success" />}</ListItemIcon>
        <ListItemText>{t(menu?.invoice.is_active ? "business:action_deactivate" : "business:action_activate")}</ListItemText>
      </MenuItem>
    </Menu>
    {activity && <ConfirmDialog open closeOnEscape autoFocusCancel
      onClose={() => setLayer(null)} onConfirm={confirmToggle}
      title={t(activity.is_active ? "business:confirm_deactivate_invoice_title" : "business:confirm_activate_invoice_title")}
      message={t(activity.is_active ? "business:confirm_deactivate_invoice_message" : "business:confirm_activate_invoice_message")}
      confirmText={t(activity.is_active ? "business:action_deactivate" : "business:action_activate")}
      confirmDisabled={disabled} isLoading={updating}
    />}
    {editorOpen && (demoActive || (!demo && actorId)) && <InvoiceEditor
      key={editId ?? "create"} scope={scope} invoiceId={editId} onClose={closeEditor}
    />}
    {preview && (demo ? (demoActive && <DemoInvoicePreview
      businessId={businessId} invoice={preview.invoice} open={preview.open}
      onClose={() => setLayer({ ...preview, open: false })} onExited={() => setLayer(null)}
    />) : <InvoicePreviewModal
      invoice={preview.invoice} open={preview.open}
      onClose={() => setLayer({ ...preview, open: false })} onExited={() => setLayer(null)}
    />)}
  </CatalogSurface>;
}

export function InvoicesTab(props: Props) {
  const actorId = useAuthStore((state) => state.user?.id) ?? "";
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  return <EditorialThemeProvider>
    <InvoiceCatalog key={`${props.businessId}:${actorId}:${sessionVersion}:${Boolean(props.demo)}`}
      {...props} actorId={actorId} sessionVersion={sessionVersion} />
  </EditorialThemeProvider>;
}

export default InvoicesTab;
