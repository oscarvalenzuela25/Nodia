import BusinessPagination from "../../../../components/BusinessPagination";
import { TABLE_PANEL_RADIUS } from "../../../../../../theme/tablePanel";
import BusinessStatusFilter from "../../../../components/BusinessStatusFilter/BusinessStatusFilter";
import { ProviderMobileCard } from "../../../../components/BusinessMobileCards/BusinessMobileCards";
import { useMediaQuery, useTheme } from "@mui/material";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import type { FC, MouseEvent } from "react";
import { useState } from "react";
import { Link } from "react-router";
import useProviderContactsOpening from "./hooks/useProviderContactsOpening";
import useDemoSuppliers from "./hooks/useDemoSuppliers";
import { useTranslation } from "react-i18next";
import {
  Box,
  Alert,
  Button,
  Chip,
  IconButton,
  ListItemIcon,
  ListItemText,
  LinearProgress,
  Menu,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import ContactsOutlinedIcon from "@mui/icons-material/ContactsOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import CloudDownloadOutlinedIcon from "@mui/icons-material/CloudDownloadOutlined";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";

import { TableSkeleton } from "../../../../../../components/skeletons";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import ProviderVisitPreference from "../../../../../notifications/components/ProviderVisitPreference";
import {
  useProviders,
  useCreateProvider,
  useUpdateProvider,
  useExportProvidersCsv,
} from "../../../../infrastructure/useServices";
import type { ProviderEntity } from "../../../../infrastructure/types";
import { demoSupplierErrorKey } from "../../../../infrastructure/demoSuppliers";
import ProviderModal, {
  type ProviderFormData,
} from "./components/ProviderModal";
import { ProviderBulkImport } from "./components/ProviderBulkImport";
import {
  downloadCSVFile,
} from "./components/ProviderBulkImport/helpers";
import { StatusDot } from "../../styles";

interface Props {
  businessId: string;
  isCreateModalOpenDirectly?: boolean;
  onCloseDirectCreateModal?: () => void;
  demoLoginState?: { demoReturnPath: string };
}

type ProviderSelection = ProviderEntity & { revision?: number };

export const ProvidersTab: FC<Props> = ({
  businessId,
  isCreateModalOpenDirectly = false,
  onCloseDirectCreateModal,
  demoLoginState,
}) => {
  const { t, i18n } = useTranslation(["business", "core", "provider_contacts"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const demo = Boolean(demoLoginState);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | null>("active");
  const [contactsProvider, setContactsProvider] =
    useState<ProviderEntity | null>(null);
  const { Component: ProviderContacts, open: openContacts, loadingProviderId, failedProvider } =
    useProviderContactsOpening(businessId, setContactsProvider, undefined, demo);
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(50);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] =
    useState<ProviderSelection | null>(null);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [manageMenuAnchorEl, setManageMenuAnchorEl] =
    useState<null | HTMLElement>(null);
  const [downloadMenuAnchorEl, setDownloadMenuAnchorEl] =
    useState<null | HTMLElement>(null);

  // 3-Dots Action Menu state
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [menuProvider, setMenuProvider] = useState<ProviderEntity | null>(null);

  // Confirm Dialog state
  const [confirmToggleProvider, setConfirmToggleProvider] =
    useState<ProviderSelection | null>(null);

  const active = status === null ? undefined : status === "active";
  const accountProviders = useProviders({
    page: page + 1,
    limit: rowsPerPage,
    q: {
      business_id_eq: businessId,
      name_cont: search.trim() || undefined,
      is_active_eq: active,
      s: "created_at desc",
    },
  }, { enabled: !demo });
  const localProviders = useDemoSuppliers(businessId, { page: page + 1, limit: rowsPerPage, search, active }, demo);
  const { data: providersData, isLoading, isFetching, isError, refetch } = demo ? localProviders.query : accountProviders;
  const providers = providersData?.data ?? [];
  const visiblePage = demo && providersData && !localProviders.query.isPlaceholderData ? providersData.meta.page - 1 : page;
  const showInvoiceMappings = providers.some(provider => provider.use_ocr === true);

  const createMutation = useCreateProvider();
  const updateMutation = useUpdateProvider();
  const exportMutation = useExportProvidersCsv();
  const isWriting = demo ? localProviders.write.isPending : createMutation.isPending || updateMutation.isPending || exportMutation.isPending;
  const isBusy = isLoading || isFetching || isWriting;
  const isExporting = exportMutation.isPending;

  const handleDownloadCurrentView = async () => {
    if (demo) return;
    setDownloadMenuAnchorEl(null);
    if (providers.length === 0) {
      sileo.warning({
        title: t("business:download_empty_warning"),
      });
      return;
    }
    try {
      const csvContent = await exportMutation.mutateAsync({
        business_id: businessId,
        lang: i18n.language,
        ids: providers.map((p) => p.id),
      });
      const filename = i18n.language?.startsWith("en")
        ? "providers_view.csv"
        : "proveedores_vista.csv";
      downloadCSVFile(csvContent, filename);
      sileo.success({ title: t("business:download_success_title") });
    } catch { /* Feedback belongs to the export hook. */ }
  };

  const handleDownloadAll = async () => {
    if (demo) return;
    setDownloadMenuAnchorEl(null);
    try {
      const csvData = await exportMutation.mutateAsync({
        business_id: businessId,
        lang: i18n.language,
      });
      const filename = i18n.language?.startsWith("en")
        ? "providers_all.csv"
        : "proveedores_todos.csv";
      downloadCSVFile(csvData, filename);
      sileo.success({
        title: t("business:download_success_title"),
      });
    } catch {
      // Handled by onError in useExportProvidersCsv hook
    }
  };

  const handleOpenCreate = () => {
    setSelectedProvider(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (provider: ProviderEntity) => {
    setSelectedProvider(provider);
    setIsModalOpen(true);
  };

  const handleOpenActionMenu = (
    event: MouseEvent<HTMLButtonElement>,
    provider: ProviderEntity,
  ) => {
    setMenuAnchorEl(event.currentTarget);
    setMenuProvider(provider);
  };

  const handleCloseActionMenu = () => {
    setMenuAnchorEl(null);
  };

  const handleConfirmToggle = async () => {
    if (!confirmToggleProvider) return;
    try {
      const values = { is_active: !confirmToggleProvider.is_active };
      if (demo) await localProviders.write.mutateAsync({ previous: confirmToggleProvider, values });
      else await updateMutation.mutateAsync({ id: confirmToggleProvider.id, payload: values });
      setConfirmToggleProvider(null);
    } catch {
      // Do not close confirm dialog on error
    }
  };

  const handleFormSubmit = async (data: ProviderFormData) => {
    try {
      if (demo) {
        const { name, tax, is_active } = data;
        await localProviders.write.mutateAsync({ previous: selectedProvider ?? undefined, values: { name, tax, is_active } });
      } else if (selectedProvider) {
        await updateMutation.mutateAsync({
          id: selectedProvider.id,
          payload: data,
        });
      } else {
        await createMutation.mutateAsync({
          business_id: businessId,
          ...data,
        });
      }

      setIsModalOpen(false);
      setSelectedProvider(null);
      if (onCloseDirectCreateModal) onCloseDirectCreateModal();
    } catch {
      // Do not close modal on error, allowing user to retry
    }
  };

  // If bulk import view is active
  if (!demo && isBulkMode) {
    return (
      <ProviderBulkImport
        key={businessId}
        businessId={businessId}
        onCancel={() => setIsBulkMode(false)}
        onSuccess={() => {
          setIsBulkMode(false);
          void refetch();
        }}
      />
    );
  }

  if (contactsProvider?.business_id === businessId && ProviderContacts) {
    return (
        <ProviderContacts
          key={contactsProvider.id}
          providerId={contactsProvider.id}
          providerName={contactsProvider.name}
          demoBusinessId={demo ? businessId : undefined}
          onBack={() => setContactsProvider(null)}
        />
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {demoLoginState ? (
        <Alert severity="info" action={<Button component={Link} to="/login" state={demoLoginState}>{t("auth:login_title")}</Button>}>
          {t("business:demo_supplier_reminders_locked")}
        </Alert>
      ) : <ProviderVisitPreference key={businessId} businessId={businessId} />}
      {loadingProviderId !== null && <LinearProgress aria-label={t("provider_contacts:loading")} />}
      {failedProvider && <Alert severity="error" action={<Button variant="outlined" disabled={loadingProviderId !== null || isBusy}
        onClick={() => { if (!isBusy) void openContacts(failedProvider); }}>{t("core:retry")}</Button>}>
        {t("provider_contacts:load_error")}
      </Alert>}
      {demo ? isError && <Alert severity="error" action={<Button variant="outlined" disabled={isFetching} onClick={() => void refetch()}>{t("core:retry")}</Button>}>
        {t(demoSupplierErrorKey(localProviders.query.error) ?? "core:demo_storage_errors.failed")}
      </Alert> : <QueryErrorAlert
        isError={isError}
        isFetching={isFetching}
        onRetry={refetch}
      />}
      <BusinessStatusFilter
        layout="stacked"
        value={status}
        onChange={(value) => {
          setStatus(value);
          setPage(0);
        }}
        disabled={isBusy}
      />
      {/* Toolbar */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box sx={{ width: { xs: "100%", sm: 320 } }}>
          <InputSearch
            value={search}
            onChange={(val: string) => {
              setSearch(val);
              setPage(0);
            }}
            placeholder={t("business:search_providers_placeholder")}
            fullWidth
            disabled={isBusy}
          />
        </Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexDirection: { xs: "column", sm: "row" },
            width: { xs: "100%", sm: "auto" },
            "& > button": {
              width: { xs: "100%", sm: "auto" },
              minHeight: { xs: 44, sm: "auto" },
            },
          }}
        >
          {demo ? <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate} disabled={isBusy}>
            {t("business:add_single_provider")}
          </Button> : <>
          <Button
            variant="outlined"
            startIcon={<FileDownloadOutlinedIcon />}
            endIcon={<KeyboardArrowDownIcon />}
            onClick={(e) => setDownloadMenuAnchorEl(e.currentTarget)}
            disabled={isExporting || isLoading}
            sx={{ borderRadius: 2 }}
            data-testid="download-providers-csv-btn"
          >
            {t("business:download_csv")}
          </Button>

          <Menu
            anchorEl={downloadMenuAnchorEl}
            open={Boolean(downloadMenuAnchorEl)}
            onClose={() => setDownloadMenuAnchorEl(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
          >
            <MenuItem
              onClick={handleDownloadCurrentView}
              data-testid="menu-download-current-view-providers"
            >
              <ListItemIcon>
                <TableChartOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{t("business:download_current_view")}</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={handleDownloadAll}
              data-testid="menu-download-all-providers"
            >
              <ListItemIcon>
                <CloudDownloadOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{t("business:download_all_data")}</ListItemText>
            </MenuItem>
          </Menu>

          <Button
            variant="contained"
            endIcon={<KeyboardArrowDownIcon />}
            onClick={(e) => setManageMenuAnchorEl(e.currentTarget)}
            sx={{ borderRadius: 2 }}
            disabled={isBusy}
            data-testid="manage-providers-btn"
          >
            {t("business:manage_providers")}
          </Button>
          <Menu
            anchorEl={manageMenuAnchorEl}
            open={Boolean(manageMenuAnchorEl)}
            onClose={() => setManageMenuAnchorEl(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
          >
            <MenuItem
              onClick={() => {
                setManageMenuAnchorEl(null);
                handleOpenCreate();
              }}
              data-testid="add-single-provider-menu-item"
            >
              <ListItemIcon>
                <AddIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{t("business:add_single_provider")}</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setManageMenuAnchorEl(null);
                setIsBulkMode(true);
              }}
              data-testid="add-bulk-providers-menu-item"
            >
              <ListItemIcon>
                <CloudUploadOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{t("business:add_bulk_providers")}</ListItemText>
            </MenuItem>
          </Menu>
          </>}
        </Box>
      </Box>

      {/* Table */}
      <Paper
        sx={{
          borderRadius: TABLE_PANEL_RADIUS,
          p: { xs: 0, sm: 0 },
          border: (theme) =>
            mobile ? "none" : `1px solid ${theme.palette.divider}`,
          boxShadow: "none",
          bgcolor: mobile ? "transparent" : "background.paper",
          overflow: "hidden",
        }}
      >
        <Skeleton
          loading={isLoading}
          fallback={
            <TableSkeleton
              columns={[
                { width: 100, header: t("business:provider_id") },
                { header: t("business:provider_name") },
                {
                  width: 110,
                  align: "center",
                  header: t("business:provider_tax"),
                },
                ...(showInvoiceMappings ? [{ header: t("business:provider_fields_label") }] : []),
                { align: "center", header: t("business:product_status") },
                { width: 80, align: "right", header: t("core:actions") },
              ]}
              rows={rowsPerPage > 10 ? 10 : rowsPerPage}
            />
          }
        >
          {mobile ? (
            <Box sx={{ display: "grid", gap: 2 }}>
              {providers.length === 0 && !isError ? (
                <Box sx={{ p: 2, textAlign: "center" }}>
                  <Typography sx={{ fontWeight: 600 }}>
                    {t("business:providers_empty_title")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t("business:providers_empty_desc")}
                  </Typography>
                </Box>
              ) : (
                providers.map((prov) => (
                  <ProviderMobileCard
                    key={prov.id}
                    provider={prov}
                    disabled={isBusy || loadingProviderId !== null}
                    onEdit={handleOpenEdit}
                    onToggle={setConfirmToggleProvider}
                    onContacts={provider => { if (!isBusy) void openContacts(provider); }}
                  />
                ))
              )}
            </Box>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell width={100}>
                      {t("business:provider_id")}
                    </TableCell>
                    <TableCell>{t("business:provider_name")}</TableCell>
                    <TableCell align="center" width={110}>
                      {t("business:provider_tax")}
                    </TableCell>
                    {showInvoiceMappings && <TableCell>{t("business:provider_fields_label")}</TableCell>}
                    <TableCell align="center">
                      {t("business:product_status")}
                    </TableCell>
                    <TableCell align="right" width={80}>
                      {t("core:actions")}
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!isLoading && providers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={showInvoiceMappings ? 6 : 5} align="center" sx={{ py: 6 }}>
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: 600, mb: 0.5 }}
                        >
                          {t("business:providers_empty_title")}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {t("business:providers_empty_desc")}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    providers.map((prov) => (
                      <TableRow
                        key={prov.id}
                        hover
                        data-testid={`provider-row-${prov.id}`}
                      >
                        {/* ID */}
                        <TableCell
                          sx={{
                            fontFamily: "monospace",
                            color: "text.secondary",
                            fontSize: "0.8rem",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {prov.id}
                        </TableCell>

                        {/* Name */}
                        <TableCell sx={{ fontWeight: 600 }}>
                          {prov.name}
                          <Box sx={{ mt: 0.5 }}>
                            <Button
                              size="small"
                              startIcon={
                                <ContactsOutlinedIcon fontSize="small" />
                              }
                              loading={loadingProviderId === prov.id}
                              disabled={isBusy || loadingProviderId !== null}
                              onClick={() => { if (!isBusy) void openContacts(prov); }}
                              data-testid={`provider-contacts-${prov.id}`}
                            >
                              {t("provider_contacts:contacts")}
                            </Button>
                          </Box>
                        </TableCell>

                        {/* Tax */}
                        <TableCell align="center">
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`${prov.tax ?? 19}%`}
                            sx={{ fontWeight: 600, borderRadius: 1.5 }}
                            data-testid={`provider-tax-chip-${prov.id}`}
                          />
                        </TableCell>

                        {/* Fields: Structured format with support for { value, instructions } */}
                        {showInvoiceMappings && <TableCell
                          data-testid={`provider-fields-cell-${prov.id}`}
                        >
                          {prov.use_ocr === true ? (() => {
                            const getFieldConfig = (
                              field: unknown,
                            ): { value: string; instructions: string } => {
                              if (!field)
                                return { value: "", instructions: "" };
                              if (typeof field === "string")
                                return { value: field, instructions: "" };
                              if (
                                typeof field === "object" &&
                                field !== null &&
                                "value" in field
                              ) {
                                const val = (field as Record<string, unknown>)
                                  .value;
                                const inst = (field as Record<string, unknown>)
                                  .instructions;
                                return {
                                  value: typeof val === "string" ? val : "",
                                  instructions:
                                    typeof inst === "string" ? inst : "",
                                };
                              }
                              return { value: "", instructions: "" };
                            };

                            const codeConfig = getFieldConfig(
                              prov.fields?.code,
                            );
                            const costPriceConfig = getFieldConfig(
                              prov.fields?.cost_price,
                            );
                            const costPriceTaxConfig = getFieldConfig(
                              prov.fields?.cost_price_tax,
                            );
                            const packagesConfig = getFieldConfig(
                              prov.fields?.packages,
                            );
                            const unitsPerPackageConfig = getFieldConfig(
                              prov.fields?.units_per_package,
                            );

                            const renderFieldRow = (
                              label: string,
                              config: { value: string; instructions: string },
                              testId: string,
                            ) => (
                              <Typography
                                variant="caption"
                                component="div"
                                sx={{
                                  lineHeight: 1.5,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                }}
                                data-testid={testId}
                              >
                                <Box component="span" sx={{ fontWeight: 600 }}>
                                  {label}:
                                </Box>{" "}
                                <Box
                                  component="span"
                                  sx={{
                                    ml: 0.5,
                                    color: config.value
                                      ? "text.primary"
                                      : "text.secondary",
                                    fontStyle: config.value
                                      ? "normal"
                                      : "italic",
                                  }}
                                >
                                  {config.value || t("business:no_info")}
                                </Box>
                                {config.instructions ? (
                                  <Tooltip
                                    title={`${t("business:mapping_field_instructions_label")}: ${config.instructions}`}
                                    arrow
                                    placement="top"
                                  >
                                    <Box
                                      component="span"
                                      sx={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        cursor: "help",
                                        ml: 0.5,
                                      }}
                                      data-testid={`${testId}-instructions`}
                                    >
                                      <InfoOutlinedIcon
                                        sx={{
                                          fontSize: 13,
                                          color: "info.main",
                                        }}
                                      />
                                    </Box>
                                  </Tooltip>
                                ) : null}
                              </Typography>
                            );

                            return (
                              <Box
                                sx={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 0.25,
                                }}
                              >
                                {renderFieldRow(
                                  t("business:provider_col_code"),
                                  codeConfig,
                                  `provider-field-code-${prov.id}`,
                                )}
                                {renderFieldRow(
                                  t("business:provider_col_cost_price"),
                                  costPriceConfig,
                                  `provider-field-cost-price-${prov.id}`,
                                )}
                                {renderFieldRow(
                                  t("business:provider_col_cost_price_tax"),
                                  costPriceTaxConfig,
                                  `provider-field-cost-price-tax-${prov.id}`,
                                )}
                                {renderFieldRow(
                                  t("business:provider_col_packages"),
                                  packagesConfig,
                                  `provider-field-packages-${prov.id}`,
                                )}
                                {renderFieldRow(
                                  t("business:provider_col_units_per_package"),
                                  unitsPerPackageConfig,
                                  `provider-field-units-per-package-${prov.id}`,
                                )}
                              </Box>
                            );
                          })() : "—"}
                        </TableCell>}

                        {/* Status */}
                        <TableCell align="center">
                          <Box
                            sx={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 1,
                            }}
                          >
                            <StatusDot active={prov.is_active} />
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 600 }}
                            >
                              {prov.is_active
                                ? t("business:status_active")
                                : t("business:status_inactive")}
                            </Typography>
                          </Box>
                        </TableCell>

                        {/* Actions Menu Trigger */}
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={(e) => handleOpenActionMenu(e, prov)}
                            disabled={isBusy}
                            data-testid={`provider-actions-btn-${prov.id}`}
                            aria-label={t("core:actions")}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Skeleton>
        <BusinessPagination
          component="div"
          count={providersData?.meta?.total_items ?? providers.length}
          page={visiblePage}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[25, 50, 100, 150, 200]}
          disabled={isLoading || isFetching || isBusy}
          labelRowsPerPage={t("core:pagination.rows_per_page")}
          labelDisplayedRows={({ from, to, count }) =>
            `${from}–${to} ${t("core:pagination.of")} ${
              count !== -1 ? count : `${t("core:pagination.more_than")} ${to}`
            }`
          }
        />
      </Paper>

      {/* 3-Dots Actions Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleCloseActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: {
            sx: (theme) => ({
              borderRadius: 2,
              minWidth: 160,
              boxShadow: theme.shadows[3],
              border: `1px solid ${theme.palette.divider}`,
            }),
          },
          list: {
            sx: {
              display: "flex",
              flexDirection: "column",
              gap: "4px",
              p: 1,
            },
          },
        }}
      >
        <MenuItem
          onClick={() => {
            if (menuProvider) {
              handleOpenEdit(menuProvider);
            }
            handleCloseActionMenu();
          }}
          sx={{ borderRadius: 1 }}
          data-testid="menu-item-edit-provider"
        >
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary={t("business:action_update")} />
        </MenuItem>

        {menuProvider && (
          <MenuItem
            onClick={() => {
              setConfirmToggleProvider(menuProvider);
              handleCloseActionMenu();
            }}
            sx={{ borderRadius: 1 }}
            data-testid="menu-item-toggle-provider"
          >
            <ListItemIcon>
              {menuProvider.is_active ? (
                <BlockOutlinedIcon fontSize="small" color="error" />
              ) : (
                <CheckCircleOutlineOutlinedIcon
                  fontSize="small"
                  color="success"
                />
              )}
            </ListItemIcon>
            <ListItemText
              primary={
                menuProvider.is_active
                  ? t("business:action_deactivate")
                  : t("business:action_activate")
              }
            />
          </MenuItem>
        )}
      </Menu>

      {/* Confirm Deactivate / Activate Dialog */}
      <ConfirmDialog
        open={Boolean(confirmToggleProvider)}
        onClose={() => setConfirmToggleProvider(null)}
        onCancel={() => setConfirmToggleProvider(null)}
        onConfirm={handleConfirmToggle}
        title={
          confirmToggleProvider?.is_active
            ? t("business:confirm_deactivate_provider_title")
            : t("business:confirm_activate_provider_title")
        }
        message={
          confirmToggleProvider?.is_active
            ? t("business:confirm_deactivate_provider_message", {
                name: confirmToggleProvider.name,
              })
            : t("business:confirm_activate_provider_message", {
                name: confirmToggleProvider?.name,
              })
        }
        confirmText={
          confirmToggleProvider?.is_active
            ? t("business:action_deactivate")
            : t("business:action_activate")
        }
        cancelText={t("core:cancel")}
        isLoading={demo ? localProviders.write.isPending : updateMutation.isPending}
      />

      {/* Create / Edit Modal */}
      {(isModalOpen || isCreateModalOpenDirectly) && (
        <ProviderModal
          demo={demo}
          open={isModalOpen || isCreateModalOpenDirectly}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedProvider(null);
            if (onCloseDirectCreateModal) onCloseDirectCreateModal();
          }}
          onSubmit={handleFormSubmit}
          initialData={selectedProvider}
          isSubmitting={isBusy}
        />
      )}
    </Box>
  );
};

export default ProvidersTab;
