import BusinessPagination from "../../../../components/BusinessPagination";
import { ProductMobileCard } from "../../../../components/BusinessMobileCards/BusinessMobileCards";
import { useMediaQuery, useTheme } from "@mui/material";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { usePagedProviderOptions } from "../../../../infrastructure/usePagedOptions";
import type { FC, MouseEvent } from "react";
import { useEffect, useState, useMemo, useRef, useId, Fragment } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Skeleton as MuiSkeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import ReceiptIcon from "@mui/icons-material/Receipt";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";
import CalculateOutlinedIcon from "@mui/icons-material/CalculateOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import CloudDownloadOutlinedIcon from "@mui/icons-material/CloudDownloadOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import { isAxiosError } from "axios";

import EditorialThemeProvider from "../../../../../../providers/EditorialThemeProvider";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";
import { TableSkeleton } from "../../../../../../components/skeletons";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import SelectMultipleInput from "../../../../../../components/inputs/SelectMultipleInput";
import ActiveStatusSelect from "../../../../../../components/Filter/components/ActiveStatusSelect";
import TextInput from "../../../../../../components/inputs/TextInput";
import { formatStock, parseStockQuantity } from "../../../../infrastructure/productStock";
import { formatQuantity } from "../../../../infrastructure/saleQuantities";
import { formatClp } from "../../../../infrastructure/salesPolicies";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import Filter from "../../../../../../components/Filter";
import FilterChips from "../../../../../../components/Filter/components/FilterChips";
import MenuItemWithHelp, { MenuWithHelp } from "../../../../../../components/MenuItemWithHelp";
import {
  useProducts,
  useCreateProduct,
  useUpdateProduct,
  useExportProductsCsv,
} from "../../../../infrastructure/useServices";
import type {
  ProductEntity,
  ProductLogEntity,
  CreateProductPayload,
} from "../../../../infrastructure/types";
import { buildCatalogProductUpdate } from "../../../../infrastructure/catalogProductUpdate";
import {
  productCatalogueFocusId,
  type ProductCatalogueNavigation,
  type ProductCatalogueState,
} from "../../../../infrastructure/productDetailNavigation";
import ProductModal, { type ProductFormData } from "./components/ProductModal";
import ProductImageModal from "./components/ProductImageModal";
import ProductHistoryDrawer from "./components/ProductHistoryDrawer";
import ProductImageThumbnail from "./components/ProductImageThumbnail";
import ProductBarcodeIndicator from "./components/ProductBarcodeIndicator";
import ProductSalePrice from "./components/ProductSalePrice";
import type { ProductSaveTarget } from "./components/ProductModal/hooks/useDeferredProductSave";
import ProductBulkImport from "./components/ProductBulkImport";
import ProductInvoiceImport from "./components/ProductInvoiceImport";
import InvoicePriceDivision from "./components/ProductInvoiceImport/InvoicePriceDivision";
import PriceRuleEditor from "./components/PriceRuleEditor";
import {
  downloadCSVFile,
} from "./components/ProductBulkImport/helpers";
import {
  calculatePriceDiff,
  resolveHistoricalLog,
  getPriceChangeStatus,
  priceMeasurementsComparable,
  type PriceChangeStatus,
} from "./helpers";
import { StatusDot } from "../../styles";
import { zeroSalePriceSx } from "./productRowStyles";
import { ProductCatalog, ProductCatalogHeading, ProductCatalogResults, ProductCatalogTableScroll } from "./catalogStyles";

const ActiveFilters = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  alignItems: "center",
}));

const AdditionalColumnHeader = styled(TableCell)(({ theme }) => ({
  "&&": {
    backgroundColor: theme.editorial ? alpha(theme.palette.primary.main, 0.07) : theme.palette.primary.dark,
    color: theme.editorial ? theme.palette.text.primary : theme.palette.getContrastText(theme.palette.primary.dark),
  },
}));

interface Props {
  businessId: string;
  editorial?: boolean;
  productNavigation?: ProductCatalogueNavigation;
  isCreateModalOpenDirectly?: boolean;
  onCloseDirectCreateModal?: () => void;
}

export const ProductsTab: FC<Props> = ({
  businessId,
  editorial = false,
  productNavigation,
  isCreateModalOpenDirectly = false,
  onCloseDirectCreateModal,
}) => {
  const { t, i18n } = useTranslation(["business", "core"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return "-";
      const locale = i18n.language.startsWith("en") ? "en-US" : "es-ES";
      return d.toLocaleDateString(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "-";
    }
  };

  const resume = productNavigation?.resume;
  const restored = resume?.catalogue;
  const focusOnReturn = useRef(resume);
  const catalogueRoot = useRef<HTMLDivElement>(null);
  const catalogueHeading = useRef<HTMLHeadingElement>(null);
  const layerOpener = useRef<{ trigger: HTMLElement | string; menu?: Element | null } | null>(null);
  const manageButton = useRef<HTMLButtonElement>(null);
  const downloadButton = useRef<HTMLButtonElement>(null);
  const menuIds = useId();
  const [search, setSearch] = useState(restored?.search ?? "");
  const [showAdditionalColumns, setShowAdditionalColumns] = useState(restored?.showAdditionalColumns ?? false);
  const [page, setPage] = useState(restored?.page ?? 0);
  const [rowsPerPage, setRowsPerPage] = useState(restored?.rowsPerPage ?? 25);
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [isInvoiceMode, setIsInvoiceMode] = useState(false);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [downloadMenuAnchorEl, setDownloadMenuAnchorEl] =
    useState<null | HTMLElement>(null);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [imageProduct, setImageProduct] = useState<ProductEntity | null>(null);
  const [priceRuleSource, setPriceRuleSource] = useState<ProductEntity | null>(null);
  const [ocrDivisionProduct, setOcrDivisionProduct] = useState<ProductEntity | null>(null);
  const [imageBusinessId, setImageBusinessId] = useState(businessId);
  if (imageBusinessId !== businessId) { setImageBusinessId(businessId); setImageProduct(null); }
  const [selectedProduct, setSelectedProduct] = useState<ProductEntity | null>(
    null,
  );

  // 3-Dots Action Menu state
  const [actionMenuAnchorEl, setActionMenuAnchorEl] =
    useState<null | HTMLElement>(null);
  const [menuProduct, setMenuProduct] = useState<ProductEntity | null>(null);
  const [historyProduct, setHistoryProduct] = useState<ProductEntity | null>(null);
  if (historyProduct && historyProduct.business_id !== businessId) setHistoryProduct(null);

  // Confirm Dialog state
  const [confirmToggleProduct, setConfirmToggleProduct] =
    useState<ProductEntity | null>(null);

  // Filter modal draft state
  const [draftCodePresence, setDraftCodePresence] = useState<"present" | "missing" | null>(null);
  const [draftBarcodePresence, setDraftBarcodePresence] = useState<"present" | "missing" | null>(null);
  const [draftFilterProviders, setDraftFilterProviders] = useState<string[]>(
    [],
  );
  const [draftFilterStock, setDraftFilterStock] = useState("");
  const draftStockMaximum = parseStockQuantity(draftFilterStock);
  const stockMaximumInvalid = draftFilterStock.trim() !== "" && draftStockMaximum === null;
  const [draftFilterActive, setDraftFilterActive] = useState<
    "active" | "inactive" | null
  >("active");
  const [draftFilterPriceChange, setDraftFilterPriceChange] = useState<
    PriceChangeStatus[]
  >([]);

  // Applied filter state
  const [codePresence, setCodePresence] = useState<"present" | "missing" | null>(restored?.codePresence ?? null);
  const [barcodePresence, setBarcodePresence] = useState<"present" | "missing" | null>(restored?.barcodePresence ?? null);
  const [appliedFilterProviders, setAppliedFilterProviders] = useState<
    string[]
  >(restored?.appliedFilterProviders ?? []);
  const [appliedStockMaximum, setAppliedStockMaximum] = useState<number | null>(restored?.appliedStockMaximum ?? null);
  const [appliedFilterActive, setAppliedFilterActive] = useState<
    "active" | "inactive" | null
  >(restored ? restored.appliedFilterActive : "active");
  const [appliedFilterPriceChange, setAppliedFilterPriceChange] = useState<
    PriceChangeStatus[]
  >(restored?.appliedFilterPriceChange ?? []);

  // Expanded rows state for historical log
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>(restored?.expandedRows ?? {});

  const handleToggleExpand = (productId: string) => {
    setExpandedRows((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  };

  const providerQuery = usePagedProviderOptions(businessId);
  const providers = providerQuery.providers;
  const providerOptions = providerQuery.options;

  const priceChangeOptions = useMemo(
    () => [
      { value: "increased", label: t("business:price_change_increased") },
      { value: "decreased", label: t("business:price_change_decreased") },
    ],
    [t],
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (codePresence) count += 1;
    if (barcodePresence) count += 1;
    if (appliedFilterProviders.length > 0)
      count += appliedFilterProviders.length;
    if (appliedStockMaximum !== null) count += 1;
    if (appliedFilterActive !== null) count += 1;
    if (appliedFilterPriceChange.length > 0)
      count += appliedFilterPriceChange.length;
    return count;
  }, [
    codePresence, barcodePresence,
    appliedFilterProviders,
    appliedStockMaximum,
    appliedFilterActive,
    appliedFilterPriceChange,
  ]);

  const productFilters = {
      business_id_eq: businessId,
      catalog_search: search.trim() || undefined,
      code_presence: codePresence ?? undefined,
      barcode_presence: barcodePresence ?? undefined,
      provider_id_in:
        appliedFilterProviders.length > 0 ? appliedFilterProviders : undefined,
      tracked_stock_lteq: appliedStockMaximum ?? undefined,
      price_change_in:
        appliedFilterPriceChange.length > 0
          ? appliedFilterPriceChange
          : undefined,
      is_active_eq:
        appliedFilterActive === "active"
          ? true
          : appliedFilterActive === "inactive"
            ? false
            : undefined,
      s: "created_at desc",
  };
  const {
    data: productsData,
    isLoading,
    isFetching,
    isError,
    isPlaceholderData,
    error,
    refetch,
  } = useProducts({
    page: page + 1,
    limit: rowsPerPage,
    includes: true,
    q: productFilters,
  });
  const errorStatus = isAxiosError(error) ? error.response?.status : undefined;
  const denied = errorStatus === 401 || errorStatus === 403 || errorStatus === 404;
  const snapshot = editorial && denied ? undefined : productsData;
  const products = useMemo(() => snapshot?.data ?? [], [snapshot?.data]);
  const lastPage = Math.max(0, Math.ceil((snapshot?.meta?.total_items ?? products.length) / rowsPerPage) - 1);
  if (editorial && snapshot && !isFetching && !isPlaceholderData && !isError && page > lastPage) {
    setPage(lastPage);
  }

  // Server supplies one bounded, authoritative previous normal-price snapshot per product.
  const productLogs = useMemo(() => products.flatMap((product) => product.previous_price_snapshot ? [product.previous_price_snapshot] : []), [products]);

  const logsByProductId = useMemo(() => {
    const map = new Map<string, ProductLogEntity[]>();
    for (const log of productLogs) {
      if (!log.product_id) continue;
      const arr = map.get(log.product_id) || [];
      arr.push(log);
      map.set(log.product_id, arr);
    }
    return map;
  }, [productLogs]);

  const logsByCode = useMemo(() => {
    const map = new Map<string, ProductLogEntity[]>();
    for (const log of productLogs) {
      if (!log.code) continue;
      const key = log.code.trim().toLowerCase();
      const arr = map.get(key) || [];
      arr.push(log);
      map.set(key, arr);
    }
    return map;
  }, [productLogs]);

  const displayedProducts = useMemo(() => {
    if (appliedFilterPriceChange.length === 0) return products;
    return products.filter((prod) => {
      const pLogs = (logsByProductId.get(prod.id) || []).concat(
        (prod.code ? logsByCode.get(prod.code.trim().toLowerCase()) : undefined) || [],
      );
      const histLog = resolveHistoricalLog(prod, pLogs);
      if (histLog && !priceMeasurementsComparable(prod, histLog)) return false;
      const status = getPriceChangeStatus(prod, histLog);
      return appliedFilterPriceChange.includes(status);
    });
  }, [products, appliedFilterPriceChange, logsByProductId, logsByCode]);

  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const exportMutation = useExportProductsCsv();
  const isBusy =
    isLoading ||
    isFetching ||
    createMutation.isPending ||
    updateMutation.isPending;
  const isExporting = exportMutation.isPending;
  const unavailable = editorial && isError;
  const controlsDisabled = isBusy || (editorial && denied);
  const detailDisabled = controlsDisabled || unavailable || productNavigation?.disabled === true;
  const layerBusy = controlsDisabled || isExporting || isBulkMode || isInvoiceMode ||
    Boolean(confirmToggleProduct || historyProduct || priceRuleSource || ocrDivisionProduct || imageProduct ||
      isSingleModalOpen || isCreateModalOpenDirectly);

  useEffect(() => {
    if (layerBusy || !layerOpener.current) return;
    const frame = requestAnimationFrame(() => {
      const root = catalogueRoot.current;
      const origin = layerOpener.current;
      layerOpener.current = null;
      if (!root || !origin) return;
      const { activeElement, body } = root.ownerDocument;
      if (activeElement && activeElement !== body && !root.contains(activeElement) &&
        !origin.menu?.contains(activeElement) && !activeElement.closest('[role="dialog"]')) return;
      const target = typeof origin.trigger === "string"
        ? root.ownerDocument.getElementById(origin.trigger)
        : origin.trigger;
      if (target?.isConnected && !target.matches(":disabled, [aria-disabled='true']")) {
        target.focus({ preventScroll: true });
      } else {
        (catalogueHeading.current ?? root).focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [layerBusy]);

  useEffect(() => {
    const origin = focusOnReturn.current;
    const root = catalogueRoot.current;
    if (detailDisabled || !origin || !root) return;

    const trigger = root.ownerDocument.getElementById(productCatalogueFocusId(origin.productId, origin.trigger));
    (trigger ?? root).focus();
    focusOnReturn.current = undefined;
  }, [detailDisabled]);

  const catalogueState: ProductCatalogueState = {
    search,
    showAdditionalColumns,
    page,
    rowsPerPage,
    codePresence,
    barcodePresence,
    appliedFilterProviders,
    appliedStockMaximum,
    appliedFilterActive,
    appliedFilterPriceChange,
    expandedRows,
  };
  const renderProductShortcut = (product: ProductEntity) => {
    const link = productNavigation?.link(product.id, "shortcut", catalogueState);
    if (!link) return null;

    const accessibleName = t("business:product_detail_open_for", { name: product.name });
    return (
      <Tooltip title={t("business:product_detail_open")} describeChild>
        <span>
          {detailDisabled ? (
            <IconButton disabled aria-label={accessibleName} sx={{ width: 44, height: 44 }}>
              <ArrowForwardOutlinedIcon fontSize="small" />
            </IconButton>
          ) : (
            <IconButton
              component={Link}
              {...link}
              id={productCatalogueFocusId(product.id, "shortcut")}
              aria-label={accessibleName}
              color="primary"
              sx={{ width: 44, height: 44, "&.Mui-focusVisible": { outline: "2px solid currentColor", outlineOffset: -2 } }}
            >
              <ArrowForwardOutlinedIcon fontSize="small" />
            </IconButton>
          )}
        </span>
      </Tooltip>
    );
  };

  const handleOpenMenu = (e: MouseEvent<HTMLButtonElement>) => {
    setMenuAnchorEl(e.currentTarget);
  };

  const handleCloseMenu = () => {
    setMenuAnchorEl(null);
  };

  const handleOpenDownloadMenu = (e: MouseEvent<HTMLButtonElement>) => {
    setDownloadMenuAnchorEl(e.currentTarget);
  };

  const handleCloseDownloadMenu = () => {
    setDownloadMenuAnchorEl(null);
  };

  const rememberOpener = (trigger: HTMLElement | string | null) => {
    if (editorial && trigger) {
      layerOpener.current = { trigger, menu: document.activeElement?.closest('[role="menu"]') };
    }
  };

  const rememberProductMenu = (product: ProductEntity) => rememberOpener(productCatalogueFocusId(product.id, "menu"));

  const openImage = (product: ProductEntity) => {
    if (controlsDisabled || unavailable) return;
    const active = document.activeElement;
    rememberOpener(active instanceof HTMLButtonElement ? active : productCatalogueFocusId(product.id, "menu"));
    setImageProduct(product);
  };

  const handleDownloadCurrentView = async () => {
    handleCloseDownloadMenu();
    if (products.length === 0) {
      sileo.warning({
        title: t("business:download_empty_warning"),
      });
      return;
    }
    rememberOpener(downloadButton.current);
    try {
      const csvContent = await exportMutation.mutateAsync({ business_id: businessId, lang: i18n.language, q: productFilters });
      const filename = i18n.language?.startsWith("en") ? "products_view.csv" : "productos_vista.csv";
      downloadCSVFile(csvContent, filename);
      sileo.success({ title: t("business:download_success_title") });
    } catch {
      // useExportProductsCsv reports the request error.
    }
  };

  const handleDownloadAll = async () => {
    rememberOpener(downloadButton.current);
    handleCloseDownloadMenu();
    try {
      const csvData = await exportMutation.mutateAsync({
        business_id: businessId,
        lang: i18n.language,
      });
      const filename = i18n.language?.startsWith("en")
        ? "products_all.csv"
        : "productos_todos.csv";
      downloadCSVFile(csvData, filename);
      sileo.success({
        title: t("business:download_success_title"),
      });
    } catch {
      // Handled by onError in useExportProductsCsv hook
    }
  };

  const handleOpenAddSingle = () => {
    rememberOpener(manageButton.current);
    handleCloseMenu();
    setSelectedProduct(null);
    setIsSingleModalOpen(true);
  };

  const handleOpenBulk = () => {
    rememberOpener(manageButton.current);
    handleCloseMenu();
    setIsBulkMode(true);
  };

  const handleOpenInvoice = () => {
    rememberOpener(manageButton.current);
    handleCloseMenu();
    setIsInvoiceMode(true);
  };

  const handleOpenEdit = (product: ProductEntity) => {
    if (controlsDisabled || unavailable) return;
    rememberProductMenu(product);
    setSelectedProduct(product);
    setIsSingleModalOpen(true);
  };

  const handleOpenActionMenu = (
    e: MouseEvent<HTMLButtonElement>,
    product: ProductEntity,
  ) => {
    setActionMenuAnchorEl(e.currentTarget);
    setMenuProduct(product);
  };

  const handleCloseActionMenu = () => {
    setActionMenuAnchorEl(null);
  };

  const handleConfirmToggle = async () => {
    if (!confirmToggleProduct || isBusy || unavailable) return;
    try {
      await updateMutation.mutateAsync({
        id: confirmToggleProduct.id,
        payload: { is_active: !confirmToggleProduct.is_active },
      });
      setConfirmToggleProduct(null);
    } catch {
      // Keep confirm dialog open on error
    }
  };

  const handleOpenFilters = () => {
    setDraftCodePresence(codePresence);
    setDraftBarcodePresence(barcodePresence);
    setDraftFilterProviders(appliedFilterProviders);
    setDraftFilterPriceChange(appliedFilterPriceChange);
    setDraftFilterActive(appliedFilterActive);
    setDraftFilterStock(appliedStockMaximum === null ? "" : String(appliedStockMaximum));
  };

  const handleApplyFilters = () => {
    setCodePresence(draftCodePresence);
    setBarcodePresence(draftBarcodePresence);
    setAppliedFilterProviders(draftFilterProviders);
    setAppliedStockMaximum(draftStockMaximum);
    setAppliedFilterActive(draftFilterActive);
    setAppliedFilterPriceChange(draftFilterPriceChange);
    setPage(0);
  };

  const handleClearFilters = () => {
    setDraftCodePresence(null); setDraftBarcodePresence(null);
    setCodePresence(null); setBarcodePresence(null);
    setDraftFilterProviders([]);
    setDraftFilterStock("");
    setDraftFilterActive("active");
    setDraftFilterPriceChange([]);
    setAppliedFilterProviders([]);
    setAppliedStockMaximum(null);
    setAppliedFilterActive("active");
    setAppliedFilterPriceChange([]);
    setPage(0);
  };

  const handleFormSubmit = async (data: ProductFormData, target?: ProductSaveTarget): Promise<ProductEntity> => {
      const productId = target?.id ?? selectedProduct?.id;
      if (productId) {
        const payload = buildCatalogProductUpdate(data, target, selectedProduct?.version);
        return updateMutation.mutateAsync({ id: productId, payload });
      } else {
        const payload: CreateProductPayload = {
          business_id: businessId,
          code: data.code,
          measurement_unit: data.measurement_unit,
          name: data.name,
          alias: data.alias,
          cost_price: data.cost_price,
          cost_price_tax: data.cost_price_tax,
          sale_price: data.sale_price,
          barcode: data.barcode,
          offer_price: data.offer_price,
          is_offer_enabled: data.is_offer_enabled,
          track_stock: data.track_stock,
          allow_zero_stock_sales: data.allow_zero_stock_sales,
          stock: data.stock,
          provider_id: data.provider_id || null,
          is_active: data.is_active,
        };
        return createMutation.mutateAsync(payload);
      }
  };

  // If bulk import view is active
  if (isBulkMode) {
    return (
      <EditorialThemeProvider enabled={editorial}>
        <ProductBulkImport
          businessId={businessId}
          onCancel={() => setIsBulkMode(false)}
          onSuccess={() => {
            setIsBulkMode(false);
            void refetch();
          }}
        />
      </EditorialThemeProvider>
    );
  }

  // If invoice import view is active
  if (isInvoiceMode) {
    return (
      <EditorialThemeProvider enabled={editorial}>
        <ProductInvoiceImport
          businessId={businessId}
          onCancel={() => setIsInvoiceMode(false)}
          onSuccess={() => {
            setIsInvoiceMode(false);
            void refetch();
          }}
        />
      </EditorialThemeProvider>
    );
  }

  const menuDetailLink = menuProduct && productNavigation?.link(menuProduct.id, "menu", catalogueState);
  const columnsLabel = editorial
    ? t(showAdditionalColumns ? "product:table_hide_catalog_details" : "product:table_show_catalog_details")
    : t(showAdditionalColumns ? "product:table_hide_additional_columns" : "product:table_show_additional_columns");
  const filter = (
        <Filter
          disabled={controlsDisabled}
          onOpen={handleOpenFilters}
          applyDisabled={stockMaximumInvalid}
          onFilter={handleApplyFilters}
          onClear={handleClearFilters}
          activeCount={activeFiltersCount}
          title={t("business:filter_products_title")}
          subtitle={t("business:filter_products_subtitle")}
        >
          <SelectSingleInput label={t("business:product_code_presence")} value={draftCodePresence ?? "all"} clearable={false} searchable={false}
            disabled={isBusy} options={[{ value: "all", label: t("business:product_presence_all") }, { value: "present", label: t("business:product_presence_present") }, { value: "missing", label: t("business:product_presence_missing") }]}
            onChange={value => setDraftCodePresence(value === "present" || value === "missing" ? value : null)} />
          <SelectSingleInput label={t("business:product_barcode_presence")} value={draftBarcodePresence ?? "all"} clearable={false} searchable={false}
            disabled={isBusy} options={[{ value: "all", label: t("business:product_presence_all") }, { value: "present", label: t("business:product_presence_present") }, { value: "missing", label: t("business:product_presence_missing") }]}
            onChange={value => setDraftBarcodePresence(value === "present" || value === "missing" ? value : null)} />

          <SelectMultipleInput
            label={t("business:filter_provider_label")}
            placeholder={t("business:filter_provider_placeholder")}
            options={providerOptions}
            onSearchChange={providerQuery.setSearch}
            hasMore={providerQuery.hasNextPage}
            onLoadMore={() => {
              void providerQuery.fetchNextPage();
            }}
            loadingOptions={providerQuery.isFetching}
            value={draftFilterProviders}
            onChange={setDraftFilterProviders}
            disabled={isLoading || isFetching}
          />

          <TextInput
            label={t("business:stock_tracking.maximum")}
            inputMode="decimal"
            value={draftFilterStock}
            onChange={(event) => setDraftFilterStock(event.target.value)}
            error={stockMaximumInvalid}
            helperText={stockMaximumInvalid ? t("business:stock_tracking.invalid") : undefined}
            disabled={isBusy}
          />

          <SelectMultipleInput
            label={t("business:filter_price_change_label")}
            placeholder={t("business:filter_price_change_placeholder")}
            options={priceChangeOptions}
            value={draftFilterPriceChange}
            onChange={(vals) =>
              setDraftFilterPriceChange(vals.filter((value) => value === "increased" || value === "decreased"))
            }
            disabled={isLoading || isFetching}
          />
          <ActiveStatusSelect
            value={draftFilterActive ?? "all"}
            onChange={(value) => setDraftFilterActive(value === "all" ? null : value)}
            disabled={isBusy}
          />
        </Filter>
  );

  const appliedFilters = activeFiltersCount > 0 && (
        <ActiveFilters sx={{ mb: 2 }}>
          {codePresence && <FilterChips label={`${t("business:product_code_presence")}: ${t(`business:product_presence_${codePresence}`)}`}
            disabled={isBusy} onAction={() => { setCodePresence(null); setDraftCodePresence(null); setPage(0); }} />}
          {barcodePresence && <FilterChips label={`${t("business:product_barcode_presence")}: ${t(`business:product_presence_${barcodePresence}`)}`}
            disabled={isBusy} onAction={() => { setBarcodePresence(null); setDraftBarcodePresence(null); setPage(0); }} />}
          {appliedFilterProviders.map((provId) => {
            const prov = providers.find((p) => p.id === provId);
            const provName = prov?.name || provId;
            return (
              <FilterChips
                key={`prov-${provId}`}
                label={t("business:filter_chips_provider", { value: provName })}
                disabled={controlsDisabled}
                onAction={() => {
                  setAppliedFilterProviders((prev) =>
                    prev.filter((p) => p !== provId),
                  );
                  setDraftFilterProviders((prev) =>
                    prev.filter((p) => p !== provId),
                  );
                  setPage(0);
                }}
              />
            );
          })}
          {appliedStockMaximum !== null && <FilterChips
            label={t("business:filter_chips_stock", { value: `≤ ${formatQuantity(appliedStockMaximum, i18n.language)}` })}
            disabled={controlsDisabled}
            onAction={() => {
              setAppliedStockMaximum(null);
              setDraftFilterStock("");
              setPage(0);
            }}
          />}
          {priceChangeOptions
            .filter(({ value }) => appliedFilterPriceChange.some((variation) => variation === value))
            .map(({ value, label }) => (
              <FilterChips
                key={`price-change-${value}`}
                label={t("business:filter_chips_price_change", { value: label })}
                disabled={controlsDisabled}
                onAction={() => {
                  setAppliedFilterPriceChange((prev) => prev.filter((variation) => variation !== value));
                  setDraftFilterPriceChange((prev) => prev.filter((variation) => variation !== value));
                  setPage(0);
                }}
              />
            ))}
          {appliedFilterActive !== null && (
            <FilterChips
              disabled={controlsDisabled}
              label={t("business:filter_chips_status", {
                value:
                  appliedFilterActive === "active"
                    ? t("business:status_active")
                    : t("business:status_inactive"),
              })}
              onAction={() => {
                setAppliedFilterActive(null);
                setDraftFilterActive(null);
                setPage(0);
              }}
            />
          )}
        </ActiveFilters>
  );

  return (
    <EditorialThemeProvider enabled={editorial}>
    <ProductCatalog ref={catalogueRoot} tabIndex={-1}>
      {editorial && (
        <ProductCatalogHeading ref={catalogueHeading} tabIndex={-1}>{t("business:tab_products")}</ProductCatalogHeading>
      )}
      <QueryErrorAlert isError={isError} isFetching={isFetching} onRetry={refetch} />
      {/* Filter Row */}
      {!editorial && (
        <>
          <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>{filter}</Box>
          {appliedFilters}
        </>
      )}

      {/* Action Toolbar */}
      <Box
        sx={{
          ...(editorial ? {
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr) auto",
              sm: "minmax(130px, 1fr) auto minmax(180px, 1.5fr)",
              md: "minmax(160px, 20rem) auto minmax(0, 1fr)",
            },
            "& > :last-child": { gridColumn: { xs: "1 / -1", sm: "auto" } },
            gap: 1.5,
            mb: 1.5,
          } : {
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
            mb: 3,
          }),
          alignItems: "center",
        }}
      >
        <Box sx={editorial ? { minWidth: 0 } : { width: { xs: "100%", sm: 320 } }}>
          <InputSearch
            value={search}
            onChange={(val: string) => {
              setSearch(val);
              setPage(0);
            }}
            placeholder={t("business:search_products_placeholder")}
            ariaLabel={t("business:search_products_label")}
            autoFocus={!isCreateModalOpenDirectly && !resume}
            fullWidth
            disabled={controlsDisabled}
          />
        </Box>

        {editorial && filter}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            flexWrap: { xs: "nowrap", sm: "wrap" },
            gap: 1.5,
            flexDirection: { xs: "column", sm: "row" },
            width: { xs: "100%", sm: "auto" },
            "& > button": {
              width: { xs: "100%", sm: "auto" },
              minHeight: editorial ? 44 : { xs: 44, sm: "auto" },
            },
          }}
        >
          {editorial && !mobile && (
            <Tooltip title={columnsLabel}>
              <IconButton
                aria-label={columnsLabel}
                aria-expanded={showAdditionalColumns}
                onClick={() => setShowAdditionalColumns(shown => !shown)}
                disabled={controlsDisabled}
                sx={{ minWidth: 44, minHeight: 44 }}
              >
                {showAdditionalColumns ? <RemoveRoundedIcon fontSize="small" /> : <AddRoundedIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          )}
          <Button
            ref={downloadButton}
            variant={editorial ? "text" : "outlined"}
            startIcon={<FileDownloadOutlinedIcon />}
            endIcon={<KeyboardArrowDownIcon />}
            onClick={handleOpenDownloadMenu}
            disabled={isExporting || isLoading || (editorial && (isFetching || unavailable))}
            sx={editorial ? undefined : { borderRadius: 2 }}
            data-testid="download-products-csv-btn"
            aria-haspopup="menu"
            aria-expanded={Boolean(downloadMenuAnchorEl)}
            aria-controls={downloadMenuAnchorEl ? `${menuIds}-download` : undefined}
          >
            {t("business:download_csv")}
          </Button>

          <MenuWithHelp
            id={`${menuIds}-download`}
            anchorEl={downloadMenuAnchorEl}
            open={Boolean(downloadMenuAnchorEl)}
            onClose={handleCloseDownloadMenu}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={editorial ? { paper: { sx: clientEditorialTypography } } : undefined}
          >
            <MenuItemWithHelp
              help={t("business:product_menu_help.download_filtered")}
              onClick={handleDownloadCurrentView}
              data-testid="menu-download-current-view"
            >
              <ListItemIcon>
                <TableChartOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{t("business:download_current_view")}</ListItemText>
            </MenuItemWithHelp>
            <MenuItemWithHelp
              help={t("business:product_menu_help.download_all")}
              onClick={handleDownloadAll}
              data-testid="menu-download-all"
            >
              <ListItemIcon>
                <CloudDownloadOutlinedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText>{t("business:download_all_data")}</ListItemText>
            </MenuItemWithHelp>
          </MenuWithHelp>

          <Button
            ref={manageButton}
            variant="contained"
            endIcon={<KeyboardArrowDownIcon />}
            onClick={handleOpenMenu}
            sx={editorial ? undefined : { borderRadius: 2 }}
            disabled={controlsDisabled}
            data-testid="manage-products-btn"
            aria-haspopup="menu"
            aria-expanded={Boolean(menuAnchorEl)}
            aria-controls={menuAnchorEl ? `${menuIds}-manage` : undefined}
          >
            {t("business:manage_products")}
          </Button>

          <MenuWithHelp
            id={`${menuIds}-manage`}
            anchorEl={menuAnchorEl}
            open={Boolean(menuAnchorEl)}
            onClose={handleCloseMenu}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={editorial ? { paper: { sx: clientEditorialTypography } } : undefined}
          >
            <MenuItemWithHelp
              help={t("business:product_menu_help.add_one")}
              onClick={handleOpenAddSingle}
              data-testid="menu-add-single-product"
            >
              <AddCircleOutlinedIcon sx={{ mr: 1.5, fontSize: 20 }} />
              {t("business:add_single_product")}
            </MenuItemWithHelp>
            <MenuItemWithHelp
              help={t("business:product_menu_help.add_many")}
              onClick={handleOpenBulk}
              data-testid="menu-add-bulk-products"
            >
              <UploadFileIcon sx={{ mr: 1.5, fontSize: 20 }} />
              {t("business:add_bulk_products")}
            </MenuItemWithHelp>
            <MenuItemWithHelp
              help={t("business:product_menu_help.add_from_invoice")}
              onClick={handleOpenInvoice}
              data-testid="menu-add-invoice-products"
            >
              <ReceiptIcon sx={{ mr: 1.5, fontSize: 20 }} />
              {t("business:add_invoice_products")}
            </MenuItemWithHelp>
          </MenuWithHelp>
        </Box>
      </Box>

      {/* Active Filters Chips */}
      {editorial && appliedFilters}
      {/* Products Table */}
      <ProductCatalogResults aria-busy={isFetching}>
        {editorial && isFetching && !isLoading && (
          <LinearProgress sx={{ position: "absolute", inset: "0 0 auto", height: 2 }} />
        )}
        <Skeleton
          loading={isLoading}
          fallback={editorial && mobile ? (
            <Box aria-hidden sx={{ display: "grid", gap: 1.5, py: 1.5 }}>
              {[1, 2, 3].map((row) => <MuiSkeleton key={row} variant="rectangular" height={208} />)}
            </Box>
          ) : (
            <TableSkeleton
              columns={[
                ...(productNavigation ? [{ width: 52, align: "center" as const }] : []),
                { width: 48, align: "center" },
                { align: "center", header: t("business:pos.barcode") },
                { header: t("business:product_invoice_code") },
                { header: t("business:product_name") },
                { header: t("business:product_alias") },
                { align: "center", header: t("business:pos.image_column") },
                { header: t("business:product_provider") },
                { align: "right", header: t("business:product_cost_tax") },
                { align: "right", header: t("business:product_sale_price") },
                { align: "right", header: t("business:product_stock") },
                ...(showAdditionalColumns ? [
                  { align: "center" as const, header: t("business:product_updated_at") },
                  { align: "center" as const, header: t(editorial ? "business:publication.label" : "business:product_status") },
                ] : []),
                { align: "right", header: t("core:actions") },
              ]}
              rows={rowsPerPage > 10 ? 10 : rowsPerPage}
            />
          )}
        >
          {mobile ? (
            <Box sx={{ display: "grid", gap: 2 }}>
              {displayedProducts.length === 0 && !isError ? (
                <Box sx={{ p: 2, textAlign: "center" }}>
                  <Typography sx={{ fontWeight: 600 }}>
                    {t("business:products_empty_title")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t("business:products_empty_desc")}
                  </Typography>
                </Box>
              ) : (
                displayedProducts.map((prod) => (
                  <ProductMobileCard
                    key={prod.id}
                    product={prod}
                    actionsTriggerId={editorial ? productCatalogueFocusId(prod.id, "menu") : undefined}
                    detail={productNavigation && {
                      shortcut: renderProductShortcut(prod),
                      menuLink: productNavigation.link(prod.id, "menu", catalogueState),
                      menuTriggerId: productCatalogueFocusId(prod.id, "menu"),
                      disabled: detailDisabled,
                    }}
                    disabled={controlsDisabled || unavailable}
                    formatDate={formatDateTime}
                    onEdit={handleOpenEdit}
                    onImage={openImage}
                    onHistory={(product) => { rememberProductMenu(product); setHistoryProduct(product); }}
                    onOcrDivision={(product) => { rememberProductMenu(product); setOcrDivisionProduct(product); }}
                    onPriceRule={(product) => { rememberProductMenu(product); setPriceRuleSource(product); }}
                    onToggle={(product) => { rememberProductMenu(product); setConfirmToggleProduct(product); }}
                    expanded={Boolean(expandedRows[prod.id])}
                    onExpand={() => handleToggleExpand(prod.id)}
                    historical={resolveHistoricalLog(
                      prod,
                      (logsByProductId.get(prod.id) || []).concat(
                        (prod.code ? logsByCode.get(prod.code.trim().toLowerCase()) : undefined) || [],
                      ),
                    )}
                  />
                ))
              )}
            </Box>
          ) : (
            <ProductCatalogTableScroll
              tabIndex={editorial ? 0 : undefined}
              role={editorial ? "region" : undefined}
              aria-label={editorial ? t("business:manage_products") : undefined}
            >
              <Table aria-label={editorial ? t("business:tab_products") : undefined}>
                <TableHead>
                  <TableRow>
                    {productNavigation && <TableCell sx={{ width: 52, p: 0.5 }} align="center" aria-label={t("business:product_detail_open")} />}
                    <TableCell sx={{ width: 48, p: 0.5 }} align="center" />
                    <TableCell align="center">{t("business:pos.barcode")}</TableCell>
                    <TableCell>{t("business:product_invoice_code")}</TableCell>
                    <TableCell sx={editorial ? { minWidth: 192 } : undefined}>{t("business:product_name")}</TableCell>
                    <TableCell>{t("business:product_alias")}</TableCell>
                    <TableCell align="center">{t("business:pos.image_column")}</TableCell>
                    <TableCell>{t("business:product_provider")}</TableCell>
                    <TableCell align="right">
                      {t("business:product_cost_tax")}
                    </TableCell>
                    <TableCell align="right">
                      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", justifyContent: "flex-end", gap: .5 }}>
                        {t("business:product_sale_price")}
                        {!editorial && <Tooltip title={columnsLabel}>
                          <Box component="span" sx={{ display: "inline-flex" }}>
                          <IconButton
                            color="inherit"
                            size="small"
                            aria-label={t(showAdditionalColumns ? "product:table_hide_additional_columns" : "product:table_show_additional_columns")}
                            aria-expanded={showAdditionalColumns}
                            disabled={isBusy}
                            onClick={() => setShowAdditionalColumns((shown) => !shown)}
                            sx={{ width: 44, height: 44, flexShrink: 0 }}
                          >
                            {showAdditionalColumns ? <RemoveRoundedIcon fontSize="small" /> : <AddRoundedIcon fontSize="small" />}
                          </IconButton>
                          </Box>
                        </Tooltip>}
                      </Box>
                    </TableCell>
                    <TableCell align="right">
                      {t("business:product_stock")}
                    </TableCell>
                    {showAdditionalColumns && <>
                    <AdditionalColumnHeader align="center">
                      {t("business:product_updated_at")}
                    </AdditionalColumnHeader>
                    <AdditionalColumnHeader align="center">
                      {t(editorial ? "business:publication.label" : "business:product_status")}
                    </AdditionalColumnHeader>
                    </>}
                    <TableCell align="right" data-catalogue-actions={editorial ? "" : undefined}>
                      {t("core:actions")}
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!isLoading && (!editorial || !isError) && displayedProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={(showAdditionalColumns ? 13 : 11) + (productNavigation ? 1 : 0)} align="center" sx={{ py: 6 }}>
                        <Typography
                          variant="subtitle1"
                          sx={{ fontWeight: 600, mb: 0.5 }}
                        >
                          {t("business:products_empty_title")}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {t("business:products_empty_desc")}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    displayedProducts.map((prod) => {
                      const pLogs = (logsByProductId.get(prod.id) || []).concat(
                        (prod.code ? logsByCode.get(prod.code.trim().toLowerCase()) : undefined) || [],
                      );
                      const historicalLog = resolveHistoricalLog(prod, pLogs);
                      const comparable = !historicalLog || priceMeasurementsComparable(prod, historicalLog);
                      const priceDiff = comparable ? calculatePriceDiff(prod.sale_price, historicalLog?.sale_price) : null;
                      const isExpanded = Boolean(expandedRows[prod.id]);
                      const alias = prod.alias?.trim();

                      return (
                        <Fragment key={prod.id}>
                          <TableRow hover sx={prod.sale_price === 0 ? zeroSalePriceSx : undefined}>
                            {productNavigation && <TableCell align="center" sx={{ p: 0.5 }}>{renderProductShortcut(prod)}</TableCell>}
                            <TableCell
                              sx={{ width: 48, p: 0.5 }}
                              align="center"
                            >
                              <Tooltip
                                title={
                                  isExpanded
                                    ? t("business:collapse_historical_tooltip")
                                    : t("business:expand_historical_tooltip")
                                }
                              >
                                <span>
                                  <IconButton
                                    size="small"
                                    onClick={() => handleToggleExpand(prod.id)}
                                    disabled={!historicalLog}
                                    aria-label={
                                      isExpanded
                                        ? t(
                                            "business:collapse_historical_tooltip",
                                          )
                                        : t(
                                            "business:expand_historical_tooltip",
                                          )
                                    }
                                    data-testid={`expand-product-btn-${prod.id}`}
                                    sx={{
                                      transition: "transform 0.2s ease-in-out",
                                      transform: isExpanded
                                        ? "rotate(180deg)"
                                        : "rotate(0deg)",
                                    }}
                                  >
                                    <KeyboardArrowDownIcon fontSize="small" />
                                  </IconButton>
                                </span>
                              </Tooltip>
                            </TableCell>
                            <TableCell align="center"><ProductBarcodeIndicator barcode={prod.barcode} /></TableCell>
                            <TableCell sx={{ fontWeight: 600, maxWidth: 200, overflowWrap: "anywhere" }}>
                              {prod.code ?? "—"}
                            </TableCell>
                            <TableCell sx={{ maxWidth: 280, overflowWrap: "anywhere" }}>
                              <Typography variant="body2" sx={{ fontWeight: editorial ? 600 : undefined }}>{prod.name}</Typography>
                              {editorial && (
                                <Typography variant="caption" color="text.secondary">
                                  {t(prod.is_active ? "business:status_active" : "business:status_inactive")}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell sx={{ maxWidth: 280, overflowWrap: "anywhere" }}>
                              {editorial && alias === prod.name ? "—" : alias || "—"}
                            </TableCell>
                            <TableCell align="center"><ProductImageThumbnail name={prod.name} image={prod.image} disabled={controlsDisabled || unavailable} onOpen={() => openImage(prod)} /></TableCell>
                            <TableCell sx={{ maxWidth: 220, overflowWrap: "anywhere" }}>{prod.provider?.name ?? "-"}</TableCell>
                            <TableCell align="right">
                              {editorial
                                ? formatClp(prod.cost_price_tax, i18n.language)
                                : `$${(prod.cost_price_tax || 0).toLocaleString()}`}
                            </TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>
                              <Box
                                sx={{
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "flex-end",
                                  minWidth: "max-content",
                                }}
                              >
                                <ProductSalePrice measurementUnit={prod.measurement_unit} salePrice={prod.sale_price} offerPrice={prod.offer_price} offerEnabled={prod.is_offer_enabled} />
                                {priceDiff && (
                                  <Tooltip
                                    title={
                                      priceDiff.isIncrease
                                        ? t(
                                            "business:price_increased_tooltip",
                                            { percent: priceDiff.percent },
                                          )
                                        : t(
                                            "business:price_decreased_tooltip",
                                            { percent: priceDiff.percent },
                                          )
                                    }
                                  >
                                    <Box
                                      sx={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 0.25,
                                        color: priceDiff.isIncrease
                                          ? "error.main"
                                          : "success.main",
                                        fontSize: "0.75rem",
                                        fontWeight: 700,
                                      }}
                                      data-testid={`price-diff-${prod.id}`}
                                    >
                                      {priceDiff.isIncrease ? (
                                        <ArrowUpwardIcon
                                          sx={{ fontSize: 13 }}
                                        />
                                      ) : (
                                        <ArrowDownwardIcon
                                          sx={{ fontSize: 13 }}
                                        />
                                      )}
                                      <span>
                                        {priceDiff.isIncrease
                                          ? `+${priceDiff.percent}%`
                                          : `-${priceDiff.percent}%`}
                                      </span>
                                    </Box>
                                  </Tooltip>
                                )}
                              </Box>
                            </TableCell>
                            <TableCell align="right">
                              {editorial && prod.track_stock === false
                                ? t("business:stock_tracking.untracked")
                                : formatStock(prod, i18n.language)}
                            </TableCell>
                            {showAdditionalColumns && <>
                            <TableCell
                              align="center"
                              sx={{
                                color: "text.secondary",
                                fontSize: "0.8125rem",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {formatDateTime(prod.updated_at || prod.created_at)}
                            </TableCell>
                            <TableCell align="center">
                              {editorial ? (
                                typeof prod.is_publish === "boolean"
                                  ? t(prod.is_publish ? "business:publication.published" : "business:publication.unpublished")
                                  : "—"
                              ) : (
                              <Box
                                sx={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 1,
                                  justifyContent: "center",
                                }}
                              >
                                <StatusDot active={prod.is_active} />
                                <Typography
                                  variant="caption"
                                  sx={{ fontWeight: 600 }}
                                >
                                  {prod.is_active
                                    ? t("business:status_active")
                                    : t("business:status_inactive")}
                                </Typography>
                              </Box>
                              )}
                            </TableCell>
                            </>}
                            <TableCell align="right" data-catalogue-actions={editorial ? "" : undefined}>
                              <IconButton
                                id={productNavigation || editorial ? productCatalogueFocusId(prod.id, "menu") : undefined}
                                size="small"
                                onClick={(e) => handleOpenActionMenu(e, prod)}
                                disabled={controlsDisabled || unavailable}
                                data-testid={`product-actions-btn-${prod.id}`}
                                aria-label={editorial ? t("layout:mobile_cards.actions", { name: prod.name }) : t("core:actions")}
                                aria-haspopup="menu"
                                aria-expanded={actionMenuAnchorEl?.id === productCatalogueFocusId(prod.id, "menu")}
                                aria-controls={actionMenuAnchorEl?.id === productCatalogueFocusId(prod.id, "menu") ? `${menuIds}-actions` : undefined}
                                sx={editorial ? { width: 44, height: 44 } : undefined}
                              >
                                <MoreVertIcon fontSize="small" />
                              </IconButton>
                            </TableCell>
                          </TableRow>

                          {/* Historical Comparison Sub-row */}
                          {isExpanded && historicalLog && (
                            <TableRow
                              key={`${prod.id}-historical`}
                              sx={{
                                backgroundColor: (theme) =>
                                  theme.palette.mode === "dark"
                                    ? "rgba(255, 255, 255, 0.03)"
                                    : "rgba(0, 0, 0, 0.02)",
                                "& > td": {
                                  borderBottom: (theme) =>
                                    `1px dashed ${theme.palette.divider}`,
                                  color: "text.secondary",
                                  fontSize: "0.8125rem",
                                  py: 0.75,
                                },
                              }}
                              data-testid={`historical-row-${prod.id}`}
                            >
                              {productNavigation && <TableCell />}
                              <TableCell align="center">
                                <HistoryOutlinedIcon
                                  sx={{ fontSize: 16, color: "text.secondary" }}
                                />
                              </TableCell>
                              <TableCell align="center">
                                {historicalLog.barcode === undefined ? "—" : <ProductBarcodeIndicator barcode={historicalLog.barcode} />}
                              </TableCell>
                              <TableCell
                                sx={{
                                  fontWeight: 600,
                                  color: "text.secondary",
                                }}
                              >
                                <Box
                                  sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1,
                                  }}
                                >
                                  <span>{historicalLog.code ?? "—"}</span>
                                  <Chip
                                    label={t("business:historical_badge")}
                                    size="small"
                                    variant="outlined"
                                    sx={{
                                      fontSize: "0.7rem",
                                      height: 20,
                                      color: "text.secondary",
                                      borderColor: "divider",
                                    }}
                                  />
                                </Box>
                              </TableCell>
                              <TableCell sx={{ color: "text.secondary" }}>
                                <Typography
                                  variant="caption"
                                  sx={{
                                    fontStyle: "italic",
                                    color: "text.secondary",
                                  }}
                                >
                                  {historicalLog.name}
                                </Typography>
                              </TableCell>
                              <TableCell sx={{ overflowWrap: "anywhere" }}>{historicalLog.alias?.trim() || "—"}</TableCell>
                              <TableCell align="center" sx={{ color: "text.secondary" }}>—</TableCell>
                              <TableCell sx={{ color: "text.secondary" }}>
                                -
                              </TableCell>
                              <TableCell
                                align="right"
                                sx={{ color: "text.secondary" }}
                              >
                                $
                                {(
                                  historicalLog.cost_price_tax || 0
                                ).toLocaleString()}
                              </TableCell>
                              <TableCell
                                align="right"
                                sx={{
                                  color: "text.secondary",
                                  fontWeight: 500,
                                }}
                              >
                                <ProductSalePrice measurementUnit={historicalLog.measurement_unit} salePrice={historicalLog.sale_price} />
                              </TableCell>
                              <TableCell align="right" sx={{ color: "text.secondary" }}>
                                {formatStock(historicalLog, i18n.language)}
                              </TableCell>
                              {showAdditionalColumns && <>
                              <TableCell
                                align="center"
                                sx={{
                                  color: "text.secondary",
                                  fontSize: "0.8125rem",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {formatDateTime(
                                  historicalLog.created_at ||
                                    historicalLog.updated_at,
                                )}
                              </TableCell>
                              <TableCell align="center">-</TableCell>
                              </>}
                              <TableCell align="right">
                                <Typography
                                  variant="caption"
                                  color="text.disabled"
                                >
                                  -
                                </Typography>
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </ProductCatalogTableScroll>
          )}
        </Skeleton>
        <BusinessPagination
          component="div"
          count={snapshot?.meta?.total_items ?? displayedProducts.length}
          page={editorial ? Math.min(page, lastPage) : page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[25, 50, 100, 150, 200]}
          disabled={controlsDisabled || unavailable}
          labelRowsPerPage={t("core:pagination.rows_per_page")}
          labelDisplayedRows={({ from, to, count }) =>
            `${from}–${to} ${t("core:pagination.of")} ${
              count !== -1 ? count : `${t("core:pagination.more_than")} ${to}`
            }`
          }
        />
      </ProductCatalogResults>

      {/* 3-Dots Actions Menu */}
      <MenuWithHelp
        id={`${menuIds}-actions`}
        anchorEl={actionMenuAnchorEl}
        open={Boolean(actionMenuAnchorEl)}
        onClose={handleCloseActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: {
            sx: (theme) => ({
              ...(theme.editorial && clientEditorialTypography),
              borderRadius: theme.editorial ? 0 : 2,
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
        {menuDetailLink && (detailDisabled ? (
          <MenuItemWithHelp help={t("business:product_menu_help.open_detail")} disabled>
            <ListItemIcon><ArrowForwardOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("business:product_detail_open")} />
          </MenuItemWithHelp>
        ) : (
          <MenuItemWithHelp
            component={Link}
            {...menuDetailLink}
            help={t("business:product_menu_help.open_detail")}
            sx={editorial ? { minHeight: 44 } : { borderRadius: 1, minHeight: 44 }}
          >
            <ListItemIcon><ArrowForwardOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("business:product_detail_open")} />
          </MenuItemWithHelp>
        ))}
        <MenuItemWithHelp
          help={t("business:product_menu_help.edit")}
          disabled={controlsDisabled || unavailable}
          onClick={() => {
            if (menuProduct) {
              handleOpenEdit(menuProduct);
            }
            handleCloseActionMenu();
          }}
          sx={editorial ? undefined : { borderRadius: 1 }}
          data-testid="menu-item-edit-product"
        >
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary={t("business:action_update")} />
        </MenuItemWithHelp>

        {menuProduct && (
          <MenuItemWithHelp
            help={t("business:product_menu_help.history")}
            disabled={controlsDisabled || unavailable}
            onClick={() => {
              rememberProductMenu(menuProduct);
              setHistoryProduct(menuProduct);
              handleCloseActionMenu();
            }}
            sx={editorial ? undefined : { borderRadius: 1 }}
          >
            <ListItemIcon><HistoryOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("business:product_history.action")} />
          </MenuItemWithHelp>
        )}

        {menuProduct && (
          <MenuItemWithHelp
            help={t("business:product_menu_help.configure_invoice")}
            disabled={controlsDisabled || unavailable || menuProduct.version === undefined}
            onClick={() => {
              rememberProductMenu(menuProduct);
              setOcrDivisionProduct(menuProduct);
              handleCloseActionMenu();
            }}
            sx={editorial ? undefined : { borderRadius: 1 }}
          >
            <ListItemIcon><CalculateOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("business:invoice_price_division.catalog_action")} />
          </MenuItemWithHelp>
        )}

        {menuProduct && (
          <MenuItemWithHelp
            help={t("business:product_menu_help.update_other")}
            disabled={controlsDisabled || unavailable}
            onClick={() => {
              rememberProductMenu(menuProduct);
              setPriceRuleSource(menuProduct);
              handleCloseActionMenu();
            }}
            sx={editorial ? undefined : { borderRadius: 1 }}
          >
            <ListItemIcon><LinkOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("business:price_update.action")} />
          </MenuItemWithHelp>
        )}

        {menuProduct && (
          <MenuItemWithHelp
            help={t(menuProduct.is_active ? "business:product_menu_help.deactivate" : "business:product_menu_help.activate")}
            disabled={controlsDisabled || unavailable}
            onClick={() => {
              rememberProductMenu(menuProduct);
              setConfirmToggleProduct(menuProduct);
              handleCloseActionMenu();
            }}
            sx={editorial ? undefined : { borderRadius: 1 }}
            data-testid="menu-item-toggle-product"
          >
            <ListItemIcon>
              {menuProduct.is_active ? (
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
                menuProduct.is_active
                  ? t("business:action_deactivate")
                  : t("business:action_activate")
              }
            />
          </MenuItemWithHelp>
        )}
      </MenuWithHelp>

      {historyProduct?.business_id === businessId && (
        <ProductHistoryDrawer key={historyProduct.id} product={historyProduct} onClose={() => setHistoryProduct(null)} />
      )}

      {/* Confirm Deactivate / Activate Dialog */}
      <ConfirmDialog
        open={Boolean(confirmToggleProduct)}
        onClose={() => setConfirmToggleProduct(null)}
        onCancel={() => setConfirmToggleProduct(null)}
        onConfirm={handleConfirmToggle}
        title={
          confirmToggleProduct?.is_active
            ? t("business:confirm_deactivate_product_title")
            : t("business:confirm_activate_product_title")
        }
        message={
          confirmToggleProduct?.is_active
            ? t("business:confirm_deactivate_product_message")
            : t("business:confirm_activate_product_message")
        }
        confirmText={
          confirmToggleProduct?.is_active
            ? t("business:action_deactivate")
            : t("business:action_activate")
        }
        isLoading={updateMutation.isPending}
        confirmDisabled={unavailable}
        closeOnEscape={editorial}
        autoFocusCancel={editorial}
      />

      {/* Single Product Modal */}
      {ocrDivisionProduct?.business_id === businessId && (
        <InvoicePriceDivision mode="catalog" product={ocrDivisionProduct} disabled={controlsDisabled || unavailable || ocrDivisionProduct.version === undefined}
          onClose={() => setOcrDivisionProduct(null)} onSave={async preferences => {
            await updateMutation.mutateAsync({ id: ocrDivisionProduct.id, payload: {
              expected_version: ocrDivisionProduct.version, ...preferences,
            } });
          }} />
      )}
      {priceRuleSource?.business_id === businessId && (
        <PriceRuleEditor mode="products" businessId={businessId} source={priceRuleSource}
          disabled={controlsDisabled || unavailable || priceRuleSource.version === undefined} onClose={() => setPriceRuleSource(null)}
          onSave={async (price_update_rule, price_update_divisor) => {
            await updateMutation.mutateAsync({ id: priceRuleSource.id, payload: {
              expected_version: priceRuleSource.version, price_update_rule, price_update_divisor,
            } });
          }}
        />
      )}
      {imageProduct && <ProductImageModal key={`${businessId}:${imageProduct.id}`} open businessId={businessId} product={imageProduct} onClose={() => setImageProduct(null)} />}
      {(isSingleModalOpen || isCreateModalOpenDirectly) && (
        <ProductModal
          businessId={businessId}
          open={isSingleModalOpen || isCreateModalOpenDirectly}
          onClose={() => {
            setIsSingleModalOpen(false);
            setSelectedProduct(null);
            if (onCloseDirectCreateModal) onCloseDirectCreateModal();
          }}
          onSubmit={handleFormSubmit}
          initialData={selectedProduct}
          editActivity={!editorial}
          providers={providers}
          providerSearch={{
            onSearchChange: providerQuery.setSearch,
            onLoadMore: () => {
              void providerQuery.fetchNextPage();
            },
            hasMore: providerQuery.hasNextPage,
            loadingOptions: providerQuery.isFetching,
          }}
          isSubmitting={controlsDisabled || unavailable}
        />
      )}
    </ProductCatalog>
    </EditorialThemeProvider>
  );
};

export default ProductsTab;
