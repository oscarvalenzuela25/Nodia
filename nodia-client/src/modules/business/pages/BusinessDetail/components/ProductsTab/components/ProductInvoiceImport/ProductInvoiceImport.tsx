import { PriceDivisionAction } from "../../../../../../../../components/PriceDivisionDialog";
import { roundSalePrice } from "../../../../../../../../utils/salePrice";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";
import InvoiceAliasReview from "./InvoiceAliasReview";
import InvoicePriceReview from "./InvoicePriceReview";
import InvoicePriceDivision, { InvoicePriceDivisionBadge, type InvoiceAdjustments } from "./InvoicePriceDivision";
import InvoiceStockCell, { InvoiceStockField, type InvoiceStockEdit } from "./InvoiceStockCell";
import InvoiceBarcodeConflictsAlert from "./InvoiceBarcodeConflictsAlert";
import { findInvoiceBarcodeConflicts } from "./invoiceBarcodeConflicts";
import {
  canLoadInvoiceOcrDraft, discardInvoiceOcrDraft, loadInvoiceOcrDraft, readInvoiceOcrDraft, rememberInvoiceOcrDraft,
  saveInvoiceOcrReview, settleInvoiceOcrDraft,
  type InvoiceDraftProvider, type InvoiceDraftReview,
} from "./invoiceOcrDraft";
import EditOutlined from "@mui/icons-material/EditOutlined";
import InvoiceProductMatch from "./InvoiceProductMatch";
import PriceRuleEditor from "../PriceRuleEditor";
import { invoicePriceUpdateNeedsReview, invoicePriceUpdatesOverlap, invoicePriceValues, prepareInvoicePriceUpdate, rememberInvoicePriceUpdate } from "./invoicePriceUpdate";
import PriceUpdatePreview from "../../../../../../components/PriceUpdatePreview";
import PriceSuggestion from "../PriceSuggestion";
import InvoiceRowActions from "./InvoiceRowActions";
import BusinessWorkflow from "../../../../../../components/BusinessWorkflow";
import { getHttpErrorMessage, notifyHttpError } from "../../../../../../../../config/httpFeedback";
import { invoiceAiAnalysisMessageKey, invoiceAiRuntimeMessageKey } from "../../../../../../infrastructure/invoiceAiFailure";
import AnalysisConsole, { useAnalysisObservation } from "../../../../../../components/AnalysisConsole";
import { Workspace, WorkspaceGrid } from "../../../../../../components/AnalysisConsole/styles";
import { getInvoiceAiModes, isInvoiceAiMode, isProviderVisibleInInvoiceImport, resolveInvoiceAiProvider, type InvoiceAiMode } from "./aiSelection";
import { useInvoiceAiSelection } from "./hooks/useInvoiceAiSelection";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { InvoiceDraftList, InvoiceDraftNameDialog, InvoiceDraftRouteGuard } from "./InvoiceDraftDialogs";
import {
  createInvoiceDraft, invoiceDraftFingerprint, invoiceDraftKeys, loadInvoiceDraft, removeInvoiceDraft,
  toInvoiceDraftSnapshot, updateInvoiceDraft, useInvoiceDrafts, type InvoiceDraftMeta,
} from "./invoiceDrafts";
import type { FC, ChangeEvent, DragEvent } from "react";
import { useState, useMemo, useRef, useEffect, useLayoutEffect, useId, Fragment } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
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
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { sileo } from "sileo";
import useAuth from "../../../../../../../../hooks/useAuth";
import { browserSessionIdentity } from "../../../../../../../../store/authStore";

import BaseModal from "../../../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../../../components/ConfirmDialog";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import SelectSingleInput from "../../../../../../../../components/inputs/SelectSingleInput";
import QueryErrorAlert from "../../../../../../../../components/QueryErrorAlert";
import { CashExpenseCategoryPicker, QuickCashCategoryForm, type CashCategoryOption } from "../../../../../../components/CashExpenseCategoryPicker";
import { usePagedProviderOptions } from "../../../../../../infrastructure/usePagedOptions";
import { getInvoiceDraftProvider, getProductLogs } from "../../../../../../infrastructure/services";
import { providerKeys } from "../../../../../../infrastructure/queryKeys";
import type { CashMutationOutcome, CashScope } from "../../../../../../infrastructure/cashTypes";
import { useCashCategory, useCashMutation } from "../../../../../../infrastructure/useCashServices";
import { formatCashAmount, isCashCivilDate } from "../../../../../../infrastructure/cashValues";
import { MEASUREMENT_UNITS, isMeasurementUnit } from "../../../../../../infrastructure/measurementUnits";
import { CashMutationFeedback } from "../../../CashTab/CashEditors/CashMutationFeedback";
import {
  useProducts,
  useAnalyzeInvoice,
  useVerifyIaProviders,
} from "../../../../../../infrastructure/useServices";
import type {
  ProductLogEntity,
  ProductEntity,
  VerifyIaProviderItem,
} from "../../../../../../infrastructure/types";
import { DropzoneBox, ValidBadge, ErrorBadge } from "../../../../styles";
import {
  InvoiceSectionPaper,
  InvoiceSummaryGrid,
  InvoiceDropzoneContainer,
  FormContainer,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
  ModalActionsContainer,
} from "./styles";
import {
  type InvoiceProvisionalRow,
  type InvoiceUpdateField,
  stageInvoicePriceDivision,
  retainInvoicePriceDivision,
  invoiceRowEditPrice,
  firstInvoiceRowIssue,
  parseInvoiceMoneyInput,
  invoiceOptionError,
  invoicePublicationNeedsReview,
  invoiceStockUnitChanged,
  bindInvoiceRow,
  invoiceAliasNeedsReview,
  reviewInvoiceAlias,
  reviewInvoiceSalePrice,
  canBindInvoiceProduct,
  observeInvoicePublication,
  updateInvoiceProductRevision,
  validateInvoiceRow,
  validateInvoiceRows,
  mapExtractedItemsToRows,
  calculatePriceDiff,
  normalizeVerifyProviders,
} from "./helpers";
import {
  canConfirmInvoiceFile,
  InvoiceConfirmationError,
  isInvoiceFolio,
  isInvoiceTotal,
  MAX_OCR_CONFIRMATION_ROWS,
  prepareInvoiceConfirmation,
} from "./invoiceOcrConfirmation";
import { evaluateInvoiceStock, invoiceStockMultiplierUpdate, invoiceStockTrackingChange, invoiceZeroSalesChange, observeInvoiceStock, setInvoiceStockTracking } from "./invoiceStock";

const parseNumericInput = (value: string): number => value.trim() ? Number(value) : Number.NaN;
const numericInputValue = (value: number | undefined): string => typeof value === "number" && Number.isFinite(value) ? String(value) : "";

const editFieldIds = {
  name: "edit-field-name",
  code: "edit-field-code",
  alias: "edit-field-alias",
  barcode: "edit-field-barcode",
  quantity: "edit-field-invoice-quantity",
  measurement_unit: "edit-field-unit",
  provider_id: "edit-field-provider",
  cost_price: "edit-field-cost",
  cost_price_tax: "edit-field-cost-tax",
  sale_price: "edit-field-sale",
  offer_price: "edit-field-offer-price",
} as const;
type EditField = keyof typeof editFieldIds;
type EditMoney = "cost_price" | "cost_price_tax" | "sale_price" | "offer_price";
type RemoteCheckpoint = {
  draft: Pick<InvoiceDraftMeta, "id" | "name" | "version"> & Partial<Pick<InvoiceDraftMeta, "updated_at">>;
  baseline?: string;
};
const unavailableReference = (error: unknown) => isAxiosError(error) &&
  (error.response?.status === 404 || error.response?.status === 403);

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function InvoiceProviderLoading({ loading }: { loading: boolean }) {
  const { t } = useTranslation("business");
  return <Typography component="span" role="status" variant="caption" color="text.secondary"
    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
    {loading && <><CircularProgress size={12} aria-hidden="true" sx={{ flexShrink: 0 }} />{t("ocr_provider_loading")}</>}
  </Typography>;
}

interface Props {
  businessId: string;
  onCancel: () => void;
  onSuccess: () => void;
}

function initialDraftOffer(scope: CashScope) {
  const draft = readInvoiceOcrDraft(scope);
  return { businessId: scope.businessId, draft, loading: !draft && canLoadInvoiceOcrDraft(scope), error: false };
}

export const ProductInvoiceImport: FC<Props> = (props) => {
  const auth = useAuth();
  const { businessId } = props;
  const actorId = auth.user?.id ?? "";
  const { sessionVersion } = auth;
  const sessionId = browserSessionIdentity(auth)?.sessionId;
  const scope = useMemo(() => ({ businessId, actorId, sessionVersion }), [businessId, actorId, sessionVersion]);
  return <ScopedProductInvoiceImport key={JSON.stringify([businessId, actorId, sessionVersion, sessionId])} {...props} cashScope={scope} active={auth.isSessionActive} />;
};

function ScopedProductInvoiceImport({
  businessId,
  onCancel,
  onSuccess,
  cashScope,
  active,
}: Props & { cashScope: CashScope; active: boolean }) {
  const { t, i18n } = useTranslation(["business", "core", "ai_providers", "product"]);
  const cashMutation = useCashMutation(cashScope);
  const queryClient = useQueryClient();
  const [remoteCheckpoint, setRemoteCheckpoint] = useState<RemoteCheckpoint | null>(null);
  const [localReviewBaseline, setLocalReviewBaseline] = useState<string>();
  const [dismissedCheckpoint, setDismissedCheckpoint] = useState<string>();
  const [draftListOpen, setDraftListOpen] = useState(false);
  const [draftSearch, setDraftSearch] = useState("");
  const [draftPage, setDraftPage] = useState(0);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftToDelete, setDraftToDelete] = useState<InvoiceDraftMeta | null>(null);
  const [pendingReviewChange, setPendingReviewChange] = useState<(() => void) | null>(null);
  const [draftAction, setDraftAction] = useState<"save" | "load" | "delete" | null>(null);
  const activeDraftAction = useRef(false);
  const requestKeys = useRef(new Map<string, { intent: string; key: string; file?: File }>());
  const draftList = useInvoiceDrafts(cashScope, active && draftListOpen, draftSearch, draftPage);
  const [offeredDraft, setOfferedDraft] = useState(() => initialDraftOffer(cashScope));
  const [discardPendingDraftOpen, setDiscardPendingDraftOpen] = useState(false);
  const [isDiscardingDraft, setIsDiscardingDraft] = useState(false);
  const [isSavingAttempt, setIsSavingAttempt] = useState(false);
  const [draftCheckpoint, setDraftCheckpoint] = useState<{
    scope: CashScope; review: InvoiceDraftReview; rejection: string | null; saved: boolean;
  }>();
  const [confirmationRejection, setConfirmationRejection] = useState<string | null>(null);
  if (offeredDraft.businessId !== businessId) {
    setOfferedDraft(initialDraftOffer(cashScope));
    setDiscardPendingDraftOpen(false);
    setIsDiscardingDraft(false);
    setIsSavingAttempt(false);
    setConfirmationRejection(null);
  }
  const draftOffer = offeredDraft.businessId === businessId ? offeredDraft.draft : undefined;
  const draftLoading = offeredDraft.businessId !== businessId || offeredDraft.loading;
  const mountedScope = useRef<CashScope | null>(null);
  useLayoutEffect(() => {
    mountedScope.current = cashScope;
    return () => { mountedScope.current = null; };
  }, [cashScope]);
  useEffect(() => {
    if (!active || !draftLoading) return;
    let current = true;
    void loadInvoiceOcrDraft(cashScope).then(
      draft => { if (current) setOfferedDraft({ businessId, draft, loading: false, error: false }); },
      () => { if (current) setOfferedDraft({ businessId, draft: undefined, loading: false, error: true }); },
    );
    return () => { current = false; };
  }, [active, businessId, cashScope, draftLoading]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropzoneRef = useRef<HTMLDivElement | null>(null);
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);
  const categoryPickerId = "ocr-cash-category";
  const shouldScrollToResults = useRef<boolean>(false);
  const analysisIntent = useRef<symbol | null>(null);
  const availabilityCheckPending = useRef(false);
  const [isCheckingAiAvailability, setIsCheckingAiAvailability] = useState(false);

  const [selectedProvider, setSelectedProvider] = useState<InvoiceDraftProvider>();
  const selectedProviderId = selectedProvider?.businessId === businessId ? selectedProvider.id : "";
  const selectedProviderTax = selectedProvider?.businessId === businessId ? selectedProvider.tax : null;
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<InvoiceProvisionalRow[]>([]);
  const [invoiceCode, setInvoiceCode] = useState<string>("");
  const [invoiceTotalAmount, setInvoiceTotalAmount] = useState<number>(0);
  const [invoiceIssueDate, setInvoiceIssueDate] = useState("");
  const [reviewSource, setReviewSource] = useState<{ file: File; providerId: string; businessId: string }>();
  const [selectedCategory, setSelectedCategory] = useState<{ businessId: string; value: CashCategoryOption | null }>();
  const cashCategory = selectedCategory?.businessId === businessId ? selectedCategory.value : null;
  const setCashCategory = (value: CashCategoryOption | null) => setSelectedCategory({ businessId, value });
  const verifyDraftReferences = active && remoteCheckpoint !== null;
  const draftProvider = useQuery({
    queryKey: [...providerKeys.lists(), "draft-ref", cashScope.actorId, cashScope.sessionVersion, businessId, selectedProviderId],
    enabled: verifyDraftReferences && !!selectedProviderId,
    queryFn: ({ signal }) => getInvoiceDraftProvider(selectedProviderId, signal),
  });
  const draftCategory = useCashCategory(cashScope, cashCategory?.id, verifyDraftReferences);
  const draftProviderUnavailable = unavailableReference(draftProvider.error) || (draftProvider.isSuccess &&
    (draftProvider.data.id !== selectedProviderId || draftProvider.data.business_id !== businessId ||
      !draftProvider.data.is_active || !draftProvider.data.use_ocr));
  const draftCategoryUnavailable = unavailableReference(draftCategory.error) || (draftCategory.isSuccess &&
    (draftCategory.data.id !== cashCategory?.id || draftCategory.data.business_id !== businessId || !draftCategory.data.is_active));
  const draftReferencesReady = !verifyDraftReferences || (
    draftProvider.isSuccess && !draftProvider.isFetching && !draftProviderUnavailable &&
    (!cashCategory || (draftCategory.isSuccess && !draftCategory.isFetching && !draftCategoryUnavailable))
  );
  const [quickCategoryBusiness, setQuickCategoryBusiness] = useState<string>();
  const quickCategory = quickCategoryBusiness === businessId;
  const [matchingRow, setMatchingRow] = useState<{ businessId: string; row: InvoiceProvisionalRow } | null>(null);
  const [aliasReview, setAliasReview] = useState<{ businessId: string; row: InvoiceProvisionalRow } | null>(null);
  const [priceReview, setPriceReview] = useState<{ businessId: string; row: InvoiceProvisionalRow } | null>(null);
  const [rowAdjustment, setRowAdjustment] = useState<{ row: InvoiceProvisionalRow; trigger: HTMLElement | null } | null>(null);
  const [priceRuleRow, setPriceRuleRow] = useState<InvoiceProvisionalRow | null>(null);
  const [reviewedPriceRules, setReviewedPriceRules] = useState<string | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<{
    businessId: string;
    row: InvoiceProvisionalRow;
    trigger: HTMLElement | null;
  } | null>(null);
  const removal = pendingRemoval?.businessId === businessId && rows.includes(pendingRemoval.row) ? pendingRemoval : null;
  const removalProductName = removal?.row.name.trim() || removal?.row.code.trim();
  const [editingTarget, setEditingTarget] = useState<{
    businessId: string; index: number; row: InvoiceProvisionalRow; field?: EditField; message?: string;
  } | null>(null);
  const editingIndex = editingTarget?.businessId === businessId && rows[editingTarget.index] === editingTarget.row
    ? editingTarget.index : null;
  const [editFormData, setEditFormData] = useState<Partial<InvoiceProvisionalRow>>({});
  const [rawEditPrices, setRawEditPrices] = useState<Partial<Record<EditMoney, string>>>({});
  const [editTaxRate, setEditTaxRate] = useState<number>(19);
  const [editValidationShown, setEditValidationShown] = useState(false);
  const publicationHintId = useId();
  const editIssueId = useId();
  const editPublication = editFormData.publication;
  const publicationHint = !editFormData.id ? "business:publication.create_hint"
    : editPublication ? "business:publication.invoice_hint" : "business:publication.review_hint";

  const [modeSelection, setModeSelection] = useState<{ providerId: string; mode: InvoiceAiMode } | null>(null);
  const { data: iaProvidersData, isLoading: isVerifyingProviders, isFetching: isFetchingAiProviders, isError: aiProvidersError, refetch: refetchAiProviders } = useVerifyIaProviders({ mode: modeSelection?.mode });
  const providersList = useMemo(() => {
    return normalizeVerifyProviders(iaProvidersData);
  }, [iaProvidersData]);

  const [selectedAiProviderId, setSelectedAiProviderId] = useState<string | null>(null);
  const usableProviders = useMemo(() => {
    return providersList.filter(isProviderVisibleInInvoiceImport);
  }, [providersList]);

  const currentAiProvider = resolveInvoiceAiProvider(usableProviders, selectedAiProviderId);
  const enabledModes = getInvoiceAiModes(currentAiProvider);
  const requestedMode = modeSelection?.providerId === currentAiProvider?.id ? modeSelection?.mode : null;
  const defaultMode = isInvoiceAiMode(currentAiProvider?.default_mode) ? currentAiProvider.default_mode : null;
  const selectedAiMode = requestedMode
    ? (enabledModes.includes(requestedMode) ? requestedMode : null)
    : (defaultMode && enabledModes.includes(defaultMode) ? defaultMode : enabledModes[0] ?? null);
  const aiConfiguration = useInvoiceAiSelection(currentAiProvider, selectedAiMode, businessId);
  const availabilityMessage = selectedAiMode === "agentic"
    ? invoiceAiRuntimeMessageKey(currentAiProvider?.availability_reason) : null;
  const unavailableMessage = !currentAiProvider
    ? t("business:no_ai_providers_available")
    : availabilityMessage ? t(availabilityMessage)
    : !aiConfiguration.model ? t("business:ai_model_unassigned")
    : aiConfiguration.modelUnavailable ? t("business:ai_model_unavailable")
    : aiConfiguration.effortUnavailable ? t("ai_providers:codex.effort_unavailable", { effort: aiConfiguration.thinkingLevel })
    : currentAiProvider.error || t("business:provider_unavailable");

  const activeModes = enabledModes.map((value) => ({
    value,
    label: `${t(`business:mode_${value}`)}${currentAiProvider?.default_mode === value ? ` (${t("business:default_badge")})` : ""}`,
  }));
  const aiProviderOptions = usableProviders.map((p) => ({
    value: p.id,
    label: `${p.name}${p.is_default ? ` (${t("business:default_badge")})` : ""}`,
  }));

  const previewUrl = useMemo(() => {
    if (!file) return null;
    const isImg =
      file.type.startsWith("image/") || /\.(png|jpg|jpeg|webp)$/i.test(file.name);
    if (isImg) {
      return URL.createObjectURL(file);
    }
    return null;
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Smoothly scroll down and focus the table section when invoice analysis succeeds
  useEffect(() => {
    if (shouldScrollToResults.current && resultsSectionRef.current) {
      shouldScrollToResults.current = false;
      requestAnimationFrame(() => {
        if (typeof resultsSectionRef.current?.scrollIntoView === "function") {
          resultsSectionRef.current.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
        if (typeof resultsSectionRef.current?.focus === "function") {
          resultsSectionRef.current.focus({ preventScroll: true });
        }
      });
    }
  }, [rows]);
  useEffect(() => {
    if (!editingTarget?.message) return;
    const frame = requestAnimationFrame(() => {
      const input = editingTarget.field && document.getElementById(editFieldIds[editingTarget.field]);
      const issue = document.getElementById(editIssueId);
      if (input) input.focus();
      if (!input || input.ownerDocument.activeElement !== input) issue?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [editingTarget, editIssueId]);

  const isImage = Boolean(
    file &&
      (file.type.startsWith("image/") || /\.(png|jpg|jpeg|webp)$/i.test(file.name))
  );
  const isPdf = Boolean(
    file && (file.type === "application/pdf" || /\.pdf$/i.test(file.name))
  );

  // Queries
  const providerQuery = usePagedProviderOptions(businessId, true, { useOcrOnly: true });
  const productProviderQuery = usePagedProviderOptions(businessId, editingIndex !== null, { actorScope: [cashScope.actorId, cashScope.sessionVersion] });
  const invoiceProvider = selectedProvider?.businessId === businessId ? selectedProvider : undefined;
  const providerOptions = invoiceProvider?.id && !providerQuery.options.some(option => option.value === invoiceProvider.id)
    ? [{ value: invoiceProvider.id, label: invoiceProvider.name ?? invoiceProvider.id }, ...providerQuery.options]
    : providerQuery.options;
  const inheritedProviderId = editFormData.id ? editFormData.catalogOptions?.provider_id : invoiceProvider?.id;
  const inheritedProviderName = editFormData.id ? editFormData.catalogOptions?.providerName : invoiceProvider?.name;
  const editProviderId = editFormData.provider_id === undefined ? inheritedProviderId ?? null : editFormData.provider_id;
  const editProviderName = editFormData.provider_id === undefined ? inheritedProviderName : editFormData.providerName;
  const editProviderOptions = editProviderId && editProviderName && !productProviderQuery.options.some(option => option.value === editProviderId)
    ? [{ value: editProviderId, label: editProviderName }, ...productProviderQuery.options] : productProviderQuery.options;
  const editBarcode = editFormData.barcode === undefined ? editFormData.catalogOptions?.barcode : editFormData.barcode;
  const editUnit = editFormData.measurement_unit ?? editFormData.catalogOptions?.measurement_unit ?? "unit";
  const editOfferPrice = editFormData.offer_price === undefined ? editFormData.catalogOptions?.offer_price : editFormData.offer_price;
  const editOfferEnabled = editFormData.is_offer_enabled ?? editFormData.catalogOptions?.is_offer_enabled ?? false;
  const editOptionFeedback = (field: "barcode" | "provider_id" | "offer_price") => {
    const key = editValidationShown ? invoiceOptionError(editFormData, field) : undefined;
    return { error: Boolean(key), helperText: key ? t(key) : undefined };
  };
  const editStockReview = editFormData.stockReview;
  const editStockResult = evaluateInvoiceStock(editStockReview, editFormData.quantity ?? Number.NaN, invoiceStockUnitChanged(editFormData));

  const { data: productsData, isFetching: isFetchingProducts, isError: productsError, isPlaceholderData, refetch: refetchProducts } = useProducts({
    q: { business_id_eq: businessId },
    all: true,
  });
  const existingProducts = useMemo(() => isPlaceholderData ? [] :
    (productsData?.data ?? []).filter((product) => product.business_id === businessId),
  [businessId, isPlaceholderData, productsData]);
  const barcodeConflicts = useMemo(() => findInvoiceBarcodeConflicts(rows, existingProducts, businessId, selectedProviderId),
    [rows, existingProducts, businessId, selectedProviderId]);
  const catalog = useMemo(() => new Map(existingProducts.map((product) => [product.id, product])), [existingProducts]);
  const ruleSourceProduct = priceRuleRow?.id ? catalog.get(priceRuleRow.id) : undefined;
  const revisionsToReview = rows.flatMap<{ row: InvoiceProvisionalRow; index: number; latest?: ProductEntity; publicationStale?: boolean }>((row, index) => {
    if (!row.id) return [];
    const latest = catalog.get(row.id);
    if (latest && canBindInvoiceProduct(latest, businessId)) {
      const observedPublication = observeInvoicePublication(latest);
      const publicationStale = row.is_publish !== undefined &&
        (!observedPublication || observedPublication.version >= (row.publication?.version ?? 0)) &&
        invoicePublicationNeedsReview(row, latest);
      return row.version === latest.version && !publicationStale ? [] : [{ row, index, latest, publicationStale }];
    }
    return [{ row, index }];
  });

  // Mutations
  const analyzeMutation = useAnalyzeInvoice();
  const analysisRuntimeMessage = invoiceAiAnalysisMessageKey(analyzeMutation.error);
  const observation = useAnalysisObservation(businessId);

  const isAnalyzing = observation.isBusy;
  const isWorking =
    isAnalyzing || isCheckingAiAvailability || isFetchingAiProviders || aiConfiguration.isFetching || isFetchingProducts || providerQuery.isFetching ||
    cashMutation.busy || quickCategory || isDiscardingDraft || draftAction !== null;
  const isBusy = isWorking || cashMutation.pending || draftLoading || Boolean(draftOffer);

  const uploadBlockReason = !selectedProviderId
    ? "business:select_provider_first_to_upload"
    : selectedProviderTax === null
      ? "business:invoice_upload_tax_unavailable"
      : productsError
        ? "business:invoice_upload_catalog_unavailable"
        : !productsData || isPlaceholderData || isFetchingProducts
          ? "business:pos.catalog_loading"
          : isBusy ? "business:invoice_upload_busy" : null;
  const isUploadDisabled = uploadBlockReason !== null;
  const uploadInstruction = uploadBlockReason ? t(uploadBlockReason) : t("business:invoice_file_prompt");
  const [isDragging, setIsDragging] = useState(false);

  // Prevent browser default behavior of opening dropped files in tab
  useEffect(() => {
    const preventBrowserFileDrop = (e: globalThis.DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("dragover", preventBrowserFileDrop);
    window.addEventListener("drop", preventBrowserFileDrop);
    return () => {
      window.removeEventListener("dragover", preventBrowserFileDrop);
      window.removeEventListener("drop", preventBrowserFileDrop);
    };
  }, []);

  const stockResults = useMemo(() => rows.map((row) =>
    evaluateInvoiceStock(row.stockReview, row.quantity, invoiceStockUnitChanged(row))), [rows]);
  const barcodeConflictRows = new Set(barcodeConflicts.map(({ rowIndex }) => rowIndex));
  const rowErrors = rows.map((row, index) => {
    if (barcodeConflictRows.has(index)) return "product:barcode_conflict";
    if (row.priceDivisionNeedsReview) return "business:invoice_price_division.review_required";
    const result = stockResults[index];
    return result.error ?? (row.manual_match?.fields.length === 0 && !result.action && !row.priceUpdate &&
      row.ocrPriceDivisionUpdate === undefined && invoiceStockMultiplierUpdate(row.stockReview) === undefined &&
      invoiceStockTrackingChange(row.stockReview) === undefined && invoiceZeroSalesChange(row.stockReview) === undefined ? "business:ocr_stock_manual_change_required" : undefined);
  });
  const priceRuleReview = rows.map(row => {
    const rule = row.priceUpdate?.rule;
    const target = rule ? catalog.get(rule.target_product_id) : undefined;
    const missing = row.priceUpdate === undefined && row.id && catalog.get(row.id)?.price_update_rule;
    return !!missing || invoicePriceUpdateNeedsReview(row) ||
      !!(rule && target && (target.is_active === false || (target.version && target.version > rule.target_expected_version)));
  });
  const priceRuleOverlap = invoicePriceUpdatesOverlap(rows);
  const preparedPriceRules = rows.flatMap(row => row.priceUpdate ? [[row.priceUpdate.rule, row.priceUpdate.reviewedSource]] : []);
  const priceReviewKey = preparedPriceRules.length ? JSON.stringify(preparedPriceRules) : null;
  const allPricesReviewed = !priceReviewKey || priceReviewKey === reviewedPriceRules;
  const hasErrors = priceRuleOverlap || rows.some((row, index) => !row.isValid || rowErrors[index] || priceRuleReview[index]);
  const sourceChanged = !reviewSource || reviewSource.file !== file || reviewSource.providerId !== selectedProviderId ||
    reviewSource.businessId !== businessId;
  const draftReview = useMemo<InvoiceDraftReview | undefined>(() => {
    if (sourceChanged || !file || !invoiceProvider) return;
    return {
      file, provider: invoiceProvider, rows, code: invoiceCode, total: invoiceTotalAmount, issueDate: invoiceIssueDate,
      category: cashCategory, reviewedPriceRules,
    };
  }, [sourceChanged, file, invoiceProvider, rows, invoiceCode, invoiceTotalAmount, invoiceIssueDate, cashCategory, reviewedPriceRules]);
  const manualSnapshot = useMemo(() => draftReview ? toInvoiceDraftSnapshot(draftReview) : undefined, [draftReview]);
  const manualFingerprint = useMemo(() => manualSnapshot ? invoiceDraftFingerprint(manualSnapshot) : undefined, [manualSnapshot]);
  const manualDirty = !!draftReview && manualFingerprint !== remoteCheckpoint?.baseline;
  const reviewDirty = !!draftReview && (remoteCheckpoint ? manualDirty : manualFingerprint !== localReviewBaseline);
  const checkpointMessage = remoteCheckpoint
    ? `${remoteCheckpoint.draft.id}:${remoteCheckpoint.draft.version}:${manualDirty}` : undefined;
  const canAutosave = active && !remoteCheckpoint && !draftLoading && !draftOffer && !cashMutation.pending && cashMutation.outcome?.status !== "committed";
  const checkpointMatches = draftCheckpoint?.scope === cashScope && draftCheckpoint.review === draftReview
    && draftCheckpoint.rejection === confirmationRejection;
  const savingReview = canAutosave && !!draftReview && !checkpointMatches;
  const unjournaledLinkedConfirmation = Boolean(remoteCheckpoint && cashMutation.pending &&
    (isSavingAttempt || !draftCheckpoint?.saved));
  useEffect(() => {
    if (!savingReview || !draftReview) return;
    let current = true;
    void saveInvoiceOcrReview(cashScope, draftReview, confirmationRejection).then(saved => {
      if (current) setDraftCheckpoint({ scope: cashScope, review: draftReview, rejection: confirmationRejection, saved });
    });
    return () => { current = false; };
  }, [cashScope, draftReview, confirmationRejection, savingReview]);
  useEffect(() => {
    if (!savingReview && !isSavingAttempt && !isDiscardingDraft && !draftAction &&
      !(remoteCheckpoint && manualDirty) && !unjournaledLinkedConfirmation) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [savingReview, isSavingAttempt, isDiscardingDraft, draftAction, remoteCheckpoint, manualDirty, unjournaledLinkedConfirmation]);
  const invalidFile = !file || !canConfirmInvoiceFile(file);
  const invalidAmount = !isInvoiceTotal(invoiceTotalAmount)
    ? "business:cash.ocr_total_range"
    : cashCategory && invoiceTotalAmount === 0 ? "business:cash_invoice_invalid_amount" : undefined;
  const date = invoiceIssueDate.trim();
  const invalidDate = (cashCategory || date) && !isCashCivilDate(date)
    ? cashCategory ? "business:cash_invoice_invalid_date" : "business:cash.ocr_invalid_date"
    : undefined;
  const invalidRowCount = rows.length > MAX_OCR_CONFIRMATION_ROWS;
  const canSave = active && !isBusy && !isPlaceholderData && !productsError && rows.length > 0 &&
    !sourceChanged && !invalidFile && !invalidAmount && !invalidDate && !invalidRowCount &&
    isInvoiceFolio(invoiceCode) && !hasErrors && allPricesReviewed && revisionsToReview.length === 0 && draftReferencesReady;

  const withReviewChange = (action: () => void) => {
    if (reviewDirty) setPendingReviewChange(() => action);
    else action();
  };

  const clearReview = () => {
    setRemoteCheckpoint(null);
    setLocalReviewBaseline(undefined);
    setReviewSource(undefined);
    setRows([]);
    setInvoiceCode("");
    setInvoiceTotalAmount(0);
    setInvoiceIssueDate("");
    setCashCategory(null);
    setReviewedPriceRules(null);
    setConfirmationRejection(null);
  };

  const selectSourceFile = (next: File) => {
    withReviewChange(() => {
      clearReview();
      setFile(next);
    });
  };

  const draftRequestKey = (action: string, intent: string, original?: File) => {
    const previous = requestKeys.current.get(action);
    if (previous?.intent === intent && previous.file === original) return previous.key;
    const key = crypto.randomUUID();
    requestKeys.current.set(action, { intent, key, file: original });
    return key;
  };

  const runDraftAction = async (action: NonNullable<typeof draftAction>, operation: () => Promise<void>) => {
    if (!active || activeDraftAction.current || analysisIntent.current || cashMutation.pending) return;
    activeDraftAction.current = true;
    setDraftAction(action);
    try {
      await operation();
    } catch (error) {
      if (mountedScope.current === cashScope) notifyHttpError(error);
    } finally {
      activeDraftAction.current = false;
      if (mountedScope.current === cashScope) setDraftAction(null);
    }
  };

  const clearLocalReview = async () => {
    const local = readInvoiceOcrDraft(cashScope);
    if (!local || local.pending) return;
    try {
      // Serialize removal with the technical autosave already in progress.
      await saveInvoiceOcrReview(cashScope, local.review, local.rejection ?? null);
      await discardInvoiceOcrDraft(cashScope, local.id);
    } catch {
      if (mountedScope.current === cashScope) {
        sileo.error({ title: t("business:invoice_ocr_draft.discard_failed") });
      }
    }
  };

  const saveManualDraft = () => {
    if (!draftReview || !manualSnapshot || !manualFingerprint || isBusy || !manualDirty) return;
    const current = remoteCheckpoint?.draft;
    const name = draftName?.trim() ?? current?.name;
    if (!name || [...name].length > 100) return;
    const original = draftReview.file;
    void runDraftAction("save", async () => {
      const saved = current
        ? await updateInvoiceDraft(cashScope, {
          id: current.id, version: current.version, snapshot: manualSnapshot,
          requestKey: draftRequestKey("save", JSON.stringify([current.id, current.version, manualFingerprint])),
        })
        : await createInvoiceDraft(cashScope, {
          file: original, name, snapshot: manualSnapshot,
          requestKey: draftRequestKey("save", JSON.stringify([name, manualFingerprint]), original),
        });
      if (mountedScope.current !== cashScope) return;
      requestKeys.current.delete("save");
      setRemoteCheckpoint({ draft: saved, baseline: manualFingerprint });
      setDismissedCheckpoint(undefined);
      setDraftName(null);
      void queryClient.invalidateQueries({ queryKey: invoiceDraftKeys.lists(cashScope) });
      sileo.success({ title: t(current ? "business:invoice_manual_draft.updated" : "business:invoice_manual_draft.saved") });
      await clearLocalReview();
    });
  };

  const applyDraftReview = (review: InvoiceDraftReview) => {
    setSelectedProvider(review.provider);
    setFile(review.file);
    setReviewSource({ file: review.file, providerId: review.provider.id, businessId });
    setRows(validateInvoiceRows(review.rows));
    setInvoiceCode(review.code);
    setInvoiceTotalAmount(review.total);
    setInvoiceIssueDate(review.issueDate);
    setCashCategory(review.category);
    setReviewedPriceRules(review.reviewedPriceRules);
    setLocalReviewBaseline(invoiceDraftFingerprint(toInvoiceDraftSnapshot(review)));
    setOfferedDraft({ businessId, draft: undefined, loading: false, error: false });
    shouldScrollToResults.current = true;
  };

  const requestLoadManualDraft = (entry: InvoiceDraftMeta) => {
    const load = () => void runDraftAction("load", async () => {
      const { draft, review } = await loadInvoiceDraft(cashScope, entry.id);
      if (mountedScope.current !== cashScope) return;
      await clearLocalReview();
      if (mountedScope.current !== cashScope) return;
      applyDraftReview(review);
      setRemoteCheckpoint({ draft, baseline: invoiceDraftFingerprint(toInvoiceDraftSnapshot(review)) });
      setDismissedCheckpoint(undefined);
      setConfirmationRejection(null);
      setDraftListOpen(false);
      sileo.success({ title: t("business:invoice_manual_draft.loaded") });
    });
    withReviewChange(load);
  };

  const deleteManualDraft = () => {
    if (!draftToDelete) return;
    const { id, version } = draftToDelete;
    void runDraftAction("delete", async () => {
      await removeInvoiceDraft(cashScope, { id, version, requestKey: draftRequestKey("delete", JSON.stringify([id, version])) });
      if (mountedScope.current !== cashScope) return;
      requestKeys.current.delete("delete");
      if (remoteCheckpoint?.draft.id === id) {
        setRemoteCheckpoint(null);
        setLocalReviewBaseline(undefined);
      }
      setDraftToDelete(null);
      if (draftPage > 0 && draftList.data?.items.length === 1) setDraftPage(draftPage - 1);
      void queryClient.invalidateQueries({ queryKey: invoiceDraftKeys.lists(cashScope) });
      sileo.success({ title: t("business:invoice_manual_draft.deleted") });
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (isUploadDisabled || analysisIntent.current) return;
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    e.target.value = "";
    selectSourceFile(selectedFile);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUploadDisabled) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUploadDisabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isUploadDisabled || analysisIntent.current) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) selectSourceFile(dropped);
  };

  const handleAnalyze = async (
    provider: VerifyIaProviderItem,
    modeToUse?: InvoiceAiMode | null,
    acceptedReviewChange = false,
  ) => {
    const effectiveMode = modeToUse ?? selectedAiMode;
    const configuration = aiConfiguration;
    if (provider.id !== currentAiProvider?.id || effectiveMode !== selectedAiMode || analysisIntent.current || availabilityCheckPending.current || !file || isUploadDisabled || selectedProviderTax === null || aiProvidersError || !configuration.canAnalyze || !effectiveMode) return;
    if (!acceptedReviewChange && reviewDirty) {
      withReviewChange(() => void handleAnalyze(provider, modeToUse, true));
      return;
    }
    const intent = Symbol("invoice-analysis");
    analysisIntent.current = intent;
    const targetModel = configuration.model;
    const modelType = "default" as const;
    const effectiveThinkingLevel = configuration.thinkingLevel;

    let transport: Awaited<ReturnType<typeof observation.start>> | undefined;
    try {
      const params = {
        business_id: businessId,
        provider_id: selectedProviderId || undefined,
        ai_provider: provider.key,
        ai_provider_id: provider.id,
        model: targetModel,
        model_type: modelType,
        mode: effectiveMode,
        extended_thinking: undefined,
        thinking_level: effectiveThinkingLevel,
      };
      transport = await observation.start(params);
      if (analysisIntent.current !== intent || !transport.isCurrent()) return;
      const response = await analyzeMutation.mutateAsync({ file, ...params, ...transport });
      if (analysisIntent.current !== intent || !transport.isCurrent()) return;
      transport.preparing();

      const items = response.data?.items || [];
      const extractedCodes = new Set(items.map((item) => item.code?.trim().toLowerCase()).filter(Boolean));
      const matchedProductIds = existingProducts.filter((product) =>
        product.code && extractedCodes.has(product.code.trim().toLowerCase())).map((product) => product.id);

      let historicalLogs: ProductLogEntity[] = [];
      if (matchedProductIds.length > 0) {
        transport.emit('history_loading');
        try {
          const logsResponse = await getProductLogs({
            all: true,
            q: {
              product_id_in: matchedProductIds,
              s: "created_at desc",
            },
          }, transport.signal);
          if (analysisIntent.current !== intent || !transport.isCurrent()) return;
          historicalLogs = logsResponse.data || [];
        } catch (error) {
          if (analysisIntent.current !== intent || !transport.isCurrent()) return;
          notifyHttpError(error);
          transport.emit('history_unavailable');
          // Graceful fallback: existingProducts already provides catalog snapshot
        }
      }

      if (analysisIntent.current !== intent || !transport.isCurrent()) return;
      transport.emit('rows_preparing');
      const mappedRows = mapExtractedItemsToRows(
        items,
        existingProducts,
        historicalLogs,
        selectedProviderTax
      );
      if (analysisIntent.current !== intent || !transport.isCurrent()) return;
      const reviewRows = mappedRows.map(row => rememberInvoicePriceUpdate(row, catalog));
      const code = response.code || "";
      const total = response.total_amount ?? Number.NaN;
      const issueDate = response.data?.issue_date ?? "";
      setInvoiceCode(code);
      setInvoiceTotalAmount(total);
      setInvoiceIssueDate(issueDate);
      setRemoteCheckpoint(null);
      setLocalReviewBaseline(invoiceProvider ? invoiceDraftFingerprint(toInvoiceDraftSnapshot({
        provider: invoiceProvider, rows: reviewRows, code, total, issueDate, category: cashCategory, reviewedPriceRules: null,
      })) : undefined);
      setReviewSource({ file, providerId: selectedProviderId, businessId });
      shouldScrollToResults.current = true;
      setReviewedPriceRules(null);
      setRows(reviewRows);
      transport.emit('draft_ready');
      transport.finish();
    } catch (error) {
      if (analysisIntent.current === intent && transport?.isCurrent()) transport.finish(error);
      // Error handled by mutation onError
    } finally {
      if (analysisIntent.current === intent) analysisIntent.current = null;
    }
  };

  const handleCheckAiAvailability = async () => {
    if (availabilityCheckPending.current) return;
    availabilityCheckPending.current = true;
    setIsCheckingAiAvailability(true);
    try { await Promise.all([refetchAiProviders(), ...(currentAiProvider && selectedAiMode ? [aiConfiguration.refetch()] : [])]); }
    catch (error) { notifyHttpError(error); }
    finally { availabilityCheckPending.current = false; setIsCheckingAiAvailability(false); }
  };

  const handleCancelAnalysis = () => {
    if (!observation.cancel()) return;
    analysisIntent.current = null;
    analyzeMutation.reset();
    void handleCheckAiAvailability();
    sileo.success({ title: t("business:invoice_analysis_cancelled_title"), description: t("business:invoice_analysis_cancelled_description") });
  };

  const requestRemoveRow = (row: InvoiceProvisionalRow, trigger: HTMLElement | null) => {
    if (isBusy || analysisIntent.current) return;
    setPendingRemoval({ businessId, row, trigger });
  };

  const cancelRemoveRow = () => {
    setPendingRemoval(null);
    requestAnimationFrame(() => removal?.trigger?.focus({ preventScroll: true }));
  };

  const confirmRemoveRow = () => {
    if (!removal || isBusy || analysisIntent.current) return;
    setRows((previous) => validateInvoiceRows(previous.filter((row) => row !== removal.row)));
    setPendingRemoval(null);
    sileo.success({ title: t("business:invoice_remove_row_success") });
    requestAnimationFrame(() => (resultsSectionRef.current ?? dropzoneRef.current)?.focus());
  };

  const handleStockReviewChange = (index: number, change: InvoiceStockEdit) => {
    if (isBusy || analysisIntent.current || sourceChanged) return;
    setRows((previous) => previous.map((row, currentIndex) =>
      currentIndex === index && row.stockReview?.tracking
        ? { ...row, stockReview: { ...row.stockReview, ...change } }
        : row,
    ));
  };

  const handleOpenEdit = (index: number, issue?: { field?: EditField; message: string }) => {
    if (isBusy || analysisIntent.current) return;
    const row = rows[index];
    if (!row) return;
    setEditingTarget({ businessId, index, row, ...issue });
    const latest = row.id ? catalog.get(row.id) : undefined;
    const observedPublication = latest?.business_id === businessId ? observeInvoicePublication(latest) : undefined;
    const publication = row.is_publish === undefined && observedPublication &&
      (!row.publication || observedPublication.version > row.publication.version) ? observedPublication : row.publication;
    setEditFormData({ ...row, publication });
    setRawEditPrices({});
    setEditValidationShown(false);
    productProviderQuery.setSearch("");
    if (row.cost_price > 0 && row.cost_price_tax >= row.cost_price) {
      const derivedTax = Math.round(
        ((row.cost_price_tax - row.cost_price) / row.cost_price) * 100
      );
      setEditTaxRate(derivedTax);
    } else {
      setEditTaxRate(selectedProviderTax ?? 19);
    }
  };

  const handleCostPriceChange = (cost: number) => {
    if (isBusy || analysisIntent.current) return;
    setEditFormData(prev => ({ ...prev, cost_price: cost, cost_price_tax: Math.round(cost * (1 + editTaxRate / 100)) }));
  };
  const handleTaxRateChange = (rate: number) => {
    if (isBusy || analysisIntent.current) return;
    setEditTaxRate(rate);
    setEditFormData(prev => ({ ...prev, cost_price_tax: Math.round((prev.cost_price ?? Number.NaN) * (1 + rate / 100)) }));
  };
  const handleCostPriceTaxChange = (taxCost: number) => {
    if (isBusy || analysisIntent.current) return;
    setEditFormData(prev => ({ ...prev, cost_price_tax: taxCost, cost_price: Math.round(taxCost / (1 + editTaxRate / 100)) }));
  };
  const handleSalePriceChange = (sale: number) => {
    if (isBusy || analysisIntent.current) return;
    setEditFormData(prev => ({ ...prev, sale_price: sale }));
  };

  const updateDraftField = <Field extends keyof InvoiceProvisionalRow>(field: Field, value: InvoiceProvisionalRow[Field]) => {
    if (!isBusy && !analysisIntent.current) setEditFormData(previous => ({ ...previous, [field]: value }));
  };

  const editOffer = (offer_price: number | null, is_offer_enabled: boolean) => {
    if (!isBusy && !analysisIntent.current) setEditFormData(previous => ({ ...previous, offer_price, is_offer_enabled }));
  };

  const parsedPrice = (field: EditMoney) => {
    const raw = rawEditPrices[field];
    const stored = field === "offer_price" ? editOfferPrice : editFormData[field];
    return raw ?? numericInputValue(stored ?? undefined);
  };

  const changeEditPrice = (field: EditMoney, value: string) => {
    if (isBusy || analysisIntent.current) return;
    setRawEditPrices(previous => ({
      ...previous, [field]: value,
      ...(field === "cost_price" ? { cost_price_tax: undefined } : field === "cost_price_tax" ? { cost_price: undefined } : undefined),
    }));
    const parsed = parseInvoiceMoneyInput(value, i18n.resolvedLanguage);
    if (field === "cost_price") handleCostPriceChange(parsed);
    else if (field === "cost_price_tax") handleCostPriceTaxChange(parsed);
    else if (field === "sale_price") handleSalePriceChange(parsed);
    else editOffer(value.trim() ? parsed : null, editOfferEnabled);
  };

  const blurEditPrice = (field: EditMoney) => {
    const raw = rawEditPrices[field];
    if (raw === undefined) return;
    if (!raw.trim() || Number.isFinite(parseInvoiceMoneyInput(raw, i18n.resolvedLanguage))) {
      setRawEditPrices(previous => ({ ...previous, [field]: undefined }));
    }
    if (field === "sale_price") {
      const rounded = roundSalePrice(editFormData.sale_price ?? Number.NaN);
      if (rounded !== null) handleSalePriceChange(rounded);
    }
  };

  const applyNetPrice = (value: number) => {
    setRawEditPrices(previous => ({ ...previous, cost_price: undefined, cost_price_tax: undefined }));
    handleCostPriceChange(value);
  };
  const applySalePrice = (value: number) => {
    setRawEditPrices(previous => ({ ...previous, sale_price: undefined }));
    handleSalePriceChange(value);
  };

  const priceActions = (mode: "net" | "sale") => {
    const field = mode === "net" ? "cost_price" : "sale_price";
    const label = t(mode === "net" ? "business:invoice_edit_net_cost" : "business:product_sale_price");
    const help = t(mode === "net" ? "business:pos.field_help.cost_price" : "business:product_field_help_sale_price");
    return <InputAdornment position="end" sx={{ gap: 0, mr: -1 }}>
      <Tooltip title={help}>
        <span><IconButton type="button" disabled={isBusy} aria-label={t("business:pos.field_help_label", { field: label })}
          sx={{ width: 44, height: 44 }}><HelpOutlineOutlinedIcon fontSize="small" /></IconButton></span>
      </Tooltip>
      <PriceDivisionAction value={editFormData[field] ?? null} mode={mode} label={label} disabled={isBusy}
      contextKey={`${businessId}:${editingIndex}`} onApply={mode === "net" ? applyNetPrice : applySalePrice} />
    </InputAdornment>;
  };

  const handleBindProduct = (product: ProductEntity, fields: InvoiceUpdateField[]) => {
    if (isBusy || analysisIntent.current || !matchingRow || matchingRow.businessId !== businessId || !rows.includes(matchingRow.row)) return false;
    try {
      if (rows.some(row => row !== matchingRow.row && row.id === product.id)) throw new Error(t("business:invoice_match_duplicate_target"));
      const bound = bindInvoiceRow(matchingRow.row, product, fields, businessId);
      if (matchingRow.row.id !== bound.id) bound.priceUpdate = undefined;
      const catalogWithSource = new Map(catalog).set(product.id, product);
      const prepared = rememberInvoicePriceUpdate(bound, catalogWithSource);
      setRows(previous => validateInvoiceRows(previous.map(row => row === matchingRow.row ? prepared : row)));
      sileo.success({ title: t("business:invoice_match_prepared") });
      return true;
    } catch (error) {
      sileo.error({ title: t("business:invoice_match_failed"), description: error instanceof Error ? error.message : t("core:server_error_toast") });
      return false;
    }
  };

  const handleApplyAlias = (alias: string) => {
    if (isBusy || analysisIntent.current || !aliasReview || aliasReview.businessId !== businessId || !rows.includes(aliasReview.row)) return false;
    const reviewed = reviewInvoiceAlias(aliasReview.row, alias);
    setRows(previous => validateInvoiceRows(previous.map(row => row === aliasReview.row ? reviewed : row)));
    sileo.success({ title: t("business:invoice_alias_draft_saved") });
    return true;
  };

  const handleApplyPrice = (price: number) => {
    if (isBusy || analysisIntent.current || !priceReview || priceReview.businessId !== businessId || !rows.includes(priceReview.row)) return false;
    const reviewed = reviewInvoiceSalePrice(priceReview.row, price);
    setRows(previous => validateInvoiceRows(previous.map(row => row === priceReview.row ? reviewed : row)));
    sileo.success({ title: t("business:invoice_sale_price_draft_saved") });
    return true;
  };

  const closeRowAdjustment = () => {
    const trigger = rowAdjustment?.trigger;
    setRowAdjustment(null);
    if (trigger) requestAnimationFrame(() => { if (trigger.isConnected) trigger.focus({ preventScroll: true }); });
  };

  const handleApplyRowAdjustment = ({ price, stock }: InvoiceAdjustments) => {
    if (isBusy || sourceChanged || analysisIntent.current || !rowAdjustment || !rows.includes(rowAdjustment.row)) return false;
    const original = rowAdjustment.row;
    const reviewed = price ? stageInvoicePriceDivision(original, price.divisor, price.fields, price.remember) : original;
    if (!reviewed) return false;
    const adjusted = stock ? { ...reviewed, stockReview: stock } : reviewed;
    setRows(previous => validateInvoiceRows(previous.map(row => row === original ? adjusted : row)));
    sileo.success({ title: t(stock ? "business:ocr_stock_adjustment_saved"
      : price?.divisor === 1 ? "business:invoice_price_division.restored" : "business:invoice_price_division.saved") });
    return true;
  };

  const handleSaveEdit = () => {
    if (editingIndex === null || isBusy || analysisIntent.current) return;

    const currentRow = rows[editingIndex];
    if (!currentRow) return;
    const reviewedPrice = invoiceRowEditPrice(currentRow, editFormData);
    let edited = { ...currentRow, ...editFormData, ...reviewedPrice };
    if (currentRow.alias !== edited.alias || editingTarget?.field === "alias") {
      try {
        edited = { ...edited, ...reviewInvoiceAlias(edited, edited.alias ?? "") };
      } catch (error) {
        setEditValidationShown(true);
        sileo.error({ title: t("business:invoice_validation_item"), description: error instanceof Error ? error.message : t("business:product_alias_invalid") });
        document.getElementById(editFieldIds.alias)?.focus();
        return;
      }
    }
    const { errors, isValid } = validateInvoiceRow(edited);
    const stockError = edited.stockReview !== currentRow.stockReview ? evaluateInvoiceStock(
      edited.stockReview, edited.quantity ?? Number.NaN, invoiceStockUnitChanged(edited),
    ).error : undefined;
    if (!isValid || stockError) {
      setEditValidationShown(true);
      sileo.error({ title: t("business:invoice_validation_item"),
        description: (stockError ? [...errors, t(stockError)] : errors).join("; ") });
      return;
    }

    const newCode = (editFormData.code ?? "").trim();
    const newSalePrice = reviewedPrice.sale_price;
    const priceDiff = calculatePriceDiff(
      newSalePrice,
      currentRow.historicalProduct?.sale_price
    );

    const updatedRow: InvoiceProvisionalRow = {
      ...currentRow,
      ...edited,
      id: currentRow.id,
      code: newCode,
      name: (editFormData.name ?? "").trim(),
      cost_price: Number(editFormData.cost_price ?? 0),
      cost_price_tax: Number(editFormData.cost_price_tax ?? 0),
      sale_price: newSalePrice,
      quantity: editFormData.quantity ?? Number.NaN,
      version: currentRow.version,
      manual_match: edited.manual_match,
      priceDivision: retainInvoicePriceDivision(currentRow, field => currentRow[field] === edited[field]),
      is_active: editFormData.is_active ?? true,
      isUpdate: Boolean(currentRow.id),
      isLocked: currentRow.isLocked ?? false,
      historicalProduct: currentRow.historicalProduct,
      priceDiff,
      errors,
      isValid,
    };

    const revalidated = validateInvoiceRows(rows.map((row, index) => index === editingIndex ? updatedRow : row));
    const editedRow = revalidated[editingIndex];
    // Strict sorting: Red/invalid rows ALWAYS at the top!
    const sorted = revalidated.sort((a, b) => (a.isValid === b.isValid ? 0 : a.isValid ? 1 : -1));
    const nextIndex = sorted.indexOf(editedRow);
    setRows(sorted);
    if (currentRow.barcode !== updatedRow.barcode && confirmationRejection === "product:barcode_conflict") {
      setConfirmationRejection(null);
    }

    setEditingTarget(null);
    if (editingTarget?.message) requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(
        `[data-testid="fix-row-${nextIndex}"], [data-testid="invoice-row-actions-${nextIndex}"]`,
      );
      (target ?? resultsSectionRef.current)?.focus({ preventScroll: true });
    });
    sileo.success({ title: t("business:invoice_item_draft_saved") });
  };

  const applyConfirmation = async (outcome: CashMutationOutcome | undefined) => {
    if (!outcome) return;
    const settled = settleInvoiceOcrDraft(cashScope, outcome);
    if (outcome.status === "committed" && outcome.operation === "invoice_ocr_confirm") {
      await settled;
      void queryClient.invalidateQueries({ queryKey: invoiceDraftKeys.lists(cashScope) });
      if (mountedScope.current === cashScope) onSuccess();
    }
    if (outcome.status === "rejected" && outcome.operation === "invoice_ocr_confirm") {
      setConfirmationRejection(outcome.error.message);
      if (["product:barcode_conflict", "product:version_conflict", "business:cash_version_conflict",
        "business:resource_not_found", "product:price_update_target_conflict"].includes(outcome.error.message)) {
        void refetchProducts();
      }
      if (outcome.error.message === "business:invoice_manual_draft.provider_unavailable") {
        void draftProvider.refetch();
      }
    }
    await settled;
  };

  const handleSubmitAll = async () => {
    if (!canSave || analysisIntent.current || !draftReview) return;
    let fields;
    try {
      fields = prepareInvoiceConfirmation(rows, businessId, {
        providerId: selectedProviderId,
        code: invoiceCode,
        total: invoiceTotalAmount,
        issueDate: invoiceIssueDate,
        categoryId: cashCategory?.id,
      });
    } catch (error) {
      sileo.error({
        title: t("core:server_error_toast"),
        description: error instanceof InvoiceConfirmationError ? t(error.messageKey) : undefined,
      });
      return;
    }
    const linkedDraft = remoteCheckpoint?.draft;
    const recoveryReview = linkedDraft
      ? { ...draftReview, remoteDraft: { id: linkedDraft.id, version: linkedDraft.version, name: linkedDraft.name } }
      : draftReview;
    await applyConfirmation(await cashMutation.submit({
      operation: "invoice_ocr_confirm", fields, file: draftReview.file,
      draft: linkedDraft ? { id: linkedDraft.id, version: linkedDraft.version } : undefined,
    }, async (attempt) => {
      setIsSavingAttempt(true);
      setConfirmationRejection(null);
      const saved = await rememberInvoiceOcrDraft(attempt, recoveryReview);
      if (mountedScope.current === cashScope) {
        setIsSavingAttempt(false);
        setDraftCheckpoint({ scope: cashScope, review: draftReview, rejection: null, saved });
      }
    }));
  };

  const resumeDraft = () => {
    const stored = readInvoiceOcrDraft(cashScope);
    if (!active || !stored || stored.id !== draftOffer?.id) return;
    if (stored.pending && !cashMutation.restorePending(stored.pending)) return;
    const { review } = stored;
    applyDraftReview(review);
    setRemoteCheckpoint(review.remoteDraft ? { draft: review.remoteDraft } : null);
    setConfirmationRejection(stored.rejection ?? null);
    if (stored.pending) void cashMutation.recover().then(applyConfirmation);
  };

  const discardDraft = async () => {
    if (!active || !draftOffer || isDiscardingDraft) return;
    setIsDiscardingDraft(true);
    try {
      const removed = await discardInvoiceOcrDraft(cashScope, draftOffer.id);
      if (mountedScope.current !== cashScope || !removed) return;
      setOfferedDraft({ businessId, draft: undefined, loading: false, error: false });
      setDiscardPendingDraftOpen(false);
      sileo.success({ title: t("business:invoice_ocr_draft.discarded") });
      requestAnimationFrame(() => dropzoneRef.current?.focus());
    } catch {
      if (mountedScope.current === cashScope) sileo.error({ title: t("business:invoice_ocr_draft.discard_failed") });
    } finally {
      if (mountedScope.current === cashScope) setIsDiscardingDraft(false);
    }
  };

  const backToCatalog = async () => {
    if (isWorking || analysisIntent.current) return;
    if (cashMutation.pending && !unjournaledLinkedConfirmation) {
      onCancel();
      return;
    }
    const leave = () => { void (async () => {
      if (savingReview && draftReview) await saveInvoiceOcrReview(cashScope, draftReview, confirmationRejection);
      if (mountedScope.current === cashScope) onCancel();
    })(); };
    if (unjournaledLinkedConfirmation) setPendingReviewChange(() => leave);
    else withReviewChange(leave);
  };

  const closeQuickCategory = () => {
    setQuickCategoryBusiness(undefined);
    requestAnimationFrame(() => document.getElementById(categoryPickerId)?.focus());
  };

  const focusBarcodeConflict = (rowIndex: number, noticeHeight: number) => {
    const row = resultsSectionRef.current?.querySelector<HTMLTableRowElement>(`[data-invoice-row-index="${rowIndex}"]`);
    if (!row) return;
    row.style.scrollMarginBlockStart = `${noticeHeight + 8}px`;
    row.scrollIntoView({ block: "start", inline: "start" });
    row.focus({ preventScroll: true });
  };

  return (
    <BusinessWorkflow>
      <InvoiceBarcodeConflictsAlert conflicts={sourceChanged ? [] : barcodeConflicts}
        unresolved={!sourceChanged && !isFetchingProducts && confirmationRejection === "product:barcode_conflict"}
        onJumpToRow={focusBarcodeConflict} />
      <InvoiceDraftRouteGuard enabled={!!remoteCheckpoint && (manualDirty || unjournaledLinkedConfirmation)}
        pending={unjournaledLinkedConfirmation} />
      {/* Header with back button */}
      <Box data-business-toolbar sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => void backToCatalog()} sx={{ borderRadius: 2 }} disabled={isWorking}>
          {t("business:back_to_catalog")}
        </Button>
        <Button variant="outlined" startIcon={<FolderOpenOutlinedIcon />} disabled={!active || isWorking || cashMutation.pending || draftLoading || !!draftOffer?.pending}
          onClick={() => { setDraftSearch(""); setDraftPage(0); setDraftListOpen(true); }}
          sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}>
          {t("business:invoice_manual_draft.load")}
        </Button>
      </Box>

      {draftListOpen && <InvoiceDraftList items={draftList.data?.items ?? []} total={draftList.data?.total ?? 0}
        page={draftPage} search={draftSearch} loading={draftList.isLoading} fetching={draftList.isFetching}
        error={draftList.isError} busy={draftAction !== null} onPage={setDraftPage}
        onSearch={value => { setDraftSearch(value); setDraftPage(0); }}
        onClose={() => { if (!activeDraftAction.current) setDraftListOpen(false); }}
        onRetry={() => { void draftList.refetch(); }} onLoad={requestLoadManualDraft} onDelete={setDraftToDelete} />}
      {draftName !== null && <InvoiceDraftNameDialog name={draftName} busy={draftAction === "save"} onChange={setDraftName}
        onClose={() => { if (!activeDraftAction.current) setDraftName(null); }} onSave={saveManualDraft} />}
      {draftToDelete && <ConfirmDialog open autoFocusCancel closeOnEscape isLoading={draftAction === "delete"}
        cancelDisabled={draftAction === "delete"} disableEscapeKeyDown={draftAction === "delete"}
        title={t("business:invoice_manual_draft.delete_title")}
        message={t("business:invoice_manual_draft.delete_description", { name: draftToDelete.name })}
        confirmText={t("business:invoice_manual_draft.delete")}
        onClose={() => { if (!activeDraftAction.current) setDraftToDelete(null); }}
        onConfirm={deleteManualDraft}>
        {remoteCheckpoint?.draft.id === draftToDelete.id && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t("business:invoice_manual_draft.delete_open")}
        </Typography>}
      </ConfirmDialog>}
      {pendingReviewChange && <ConfirmDialog open autoFocusCancel closeOnEscape
        title={t(unjournaledLinkedConfirmation ? "business:invoice_manual_draft.pending_confirmation" : "business:invoice_manual_draft.unsaved")}
        message={t(unjournaledLinkedConfirmation ? "business:invoice_manual_draft.pending_leave" : "business:invoice_manual_draft.replace_description")}
        confirmText={t("business:invoice_manual_draft.replace_confirm")}
        cancelText={t("business:invoice_manual_draft.keep_editing")}
        onClose={() => setPendingReviewChange(null)}
        onConfirm={() => { setPendingReviewChange(null); pendingReviewChange(); }} />}

      {active && offeredDraft.error && !draftReview && <Alert severity="warning" sx={{ "& .MuiAlert-message": { minWidth: 0 } }}>
        {t("business:invoice_ocr_draft.read_failed")}
        <Button variant="outlined" color="inherit" sx={{ display: "block", mt: 1, minHeight: 44, width: { xs: "100%", sm: "auto" } }}
          onClick={() => setOfferedDraft({ businessId, draft: undefined, loading: true, error: false })}>
          {t("core:retry")}
        </Button>
      </Alert>}
      {active && draftOffer && <Alert severity="info" role="status" sx={{ "& .MuiAlert-message": { width: "100%", minWidth: 0 } }}>
        <Typography variant="subtitle2">{t("business:invoice_ocr_draft.available")}</Typography>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          {t("business:invoice_ocr_draft.available_file", { file: draftOffer.review.file.name })}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, mt: 1, flexDirection: { xs: "column", sm: "row" } }}>
          <Button variant="contained" onClick={resumeDraft} disabled={cashMutation.busy || isDiscardingDraft} sx={{ minHeight: 44 }}>
            {t("business:invoice_ocr_draft.resume")}
          </Button>
          <Button variant="outlined" onClick={() => { if (draftOffer.pending) setDiscardPendingDraftOpen(true); else void discardDraft(); }}
            disabled={cashMutation.busy} loading={isDiscardingDraft && !discardPendingDraftOpen} sx={{ minHeight: 44 }}>
            {t("business:invoice_ocr_draft.discard")}
          </Button>
        </Box>
      </Alert>}
      {active && draftOffer?.pending && <ConfirmDialog
        open={discardPendingDraftOpen}
        onClose={() => setDiscardPendingDraftOpen(false)}
        onConfirm={() => void discardDraft()}
        title={t("business:invoice_ocr_draft.discard")}
        message={t("business:invoice_ocr_draft.discard_pending")}
        confirmText={t("business:invoice_ocr_draft.discard")}
        isLoading={isDiscardingDraft}
        autoFocusCancel
        closeOnEscape
      />}

      {/* Instructions & Upload Area */}
      <QueryErrorAlert isError={aiProvidersError || aiConfiguration.isError || productsError || providerQuery.isError} isFetching={isBusy} onRetry={() => { if (!isBusy && !analysisIntent.current) return Promise.all([handleCheckAiAvailability(), refetchProducts(), providerQuery.refetch()]); }} />
      <InvoiceSectionPaper>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 1, display: "flex", alignItems: "center", gap: 1 }}>
          <ReceiptLongOutlinedIcon color="primary" />
          {t("business:invoice_import_title")}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {t("business:invoice_import_subtitle")}
        </Typography>

        <InvoiceDropzoneContainer>
          {/* Linked Provider Selector & Thinking Mode Toggle */}
          <Box data-business-toolbar
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 2,
            }}
          >
            <Box sx={{ flex: 1, minWidth: { xs: 0, sm: 280 }, width: { xs: '100%', sm: 'auto' }, maxWidth: 400 }}>
              <SelectSingleInput
                id="invoice-provider-select"
                label={t("business:select_provider_required")}
                labelAdornment={<InvoiceProviderLoading loading={providerQuery.isFetching} />}
                required
                options={providerOptions}
                onSearchChange={value => { if (!isBusy && !analysisIntent.current) providerQuery.setSearch(value); }} hasMore={providerQuery.hasNextPage}
                onLoadMore={() => { if (!isBusy && !analysisIntent.current) void providerQuery.fetchNextPage(); }} loadingOptions={providerQuery.isFetching}
                value={selectedProviderId || null}
                onChange={(val) => {
                  if (isBusy || analysisIntent.current || (val ?? "") === selectedProviderId) return;
                  const selected = providerQuery.providers.find(provider => provider.id === val);
                  withReviewChange(() => {
                    clearReview();
                    setSelectedProvider({ businessId, id: val ?? "", name: selected?.name, tax: selected?.tax ?? null });
                  });
                }}
                placeholder={t("business:select_provider_placeholder", "Seleccionar proveedor...")}
                searchPlaceholder={t("business:search_provider_placeholder", "Buscar proveedor...")}
                disabled={isBusy}
                dataTestId="invoice-provider-select"
                helperText={selectedProviderId ? undefined : t("business:select_provider_helper")}
                clearable
              />
            </Box>


          </Box>

          {/* Hidden File Input */}
          {/* Analyze Controls */}
          {file && (
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 2,
                mt: 2,
                p: 2.5,
                borderRadius: 2,
                border: (theme) => `1px solid ${theme.palette.divider}`,
                backgroundColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? "rgba(255, 255, 255, 0.02)"
                    : "rgba(0, 0, 0, 0.01)",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 2,
                }}
              >
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2, flex: 1, minWidth: 0 }}>
                  {/* AI Provider Selector */}
                  <Box sx={{ minWidth: 0 }}>
                    <SelectSingleInput
                      id="ai-provider-select"
                      label={t("business:select_ai_provider_label", "Proveedor de IA")}
                      labelAdornment={<InvoiceProviderLoading loading={isFetchingAiProviders} />}
                      options={aiProviderOptions}
                      value={currentAiProvider?.id || null}
                      onChange={(val) => {
                        if (isBusy || analysisIntent.current) return;
                        if (val) {
                          setSelectedAiProviderId(val);
                          setModeSelection(null);
                        }
                      }}
                      placeholder={t(
                        "business:select_ai_provider_placeholder",
                        "Seleccionar proveedor de IA..."
                      )}
                      disabled={isBusy}
                      dataTestId="ai-provider-select"
                      clearable={false}
                    />
                  </Box>

                  {/* Mode Selector (shown whenever selected provider has active modes) */}
                  {activeModes.length > 0 && (
                    <Tooltip title={t("business:select_ai_mode_label")} placement="top" describeChild
                      slotProps={{ tooltip: { "aria-hidden": true } }}>
                      <Box sx={{
                        minInlineSize: 0,
                        '& label[for="ai-mode-select"]': {
                          minInlineSize: 0,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        },
                      }}>
                        <SelectSingleInput
                          id="ai-mode-select"
                          label={t("business:select_ai_mode_label")}
                          options={activeModes}
                          value={selectedAiMode}
                          onChange={(val) => {
                            if (isBusy || analysisIntent.current) return;
                            if (currentAiProvider && isInvoiceAiMode(val)) {
                              setSelectedAiProviderId(currentAiProvider.id);
                              setModeSelection({ providerId: currentAiProvider.id, mode: val });
                            }
                          }}
                          placeholder={t(
                            "business:select_ai_mode_placeholder",
                            "Seleccionar modo..."
                          )}
                          disabled={isBusy}
                          dataTestId="ai-mode-select"
                          clearable={false}
                        />
                      </Box>
                    </Tooltip>
                  )}
                  <SelectSingleInput
                    id="ai-model-select" dataTestId="ai-model-select" label={t("business:select_ai_model_label")}
                    options={aiConfiguration.modelOptions.map(option => ({ ...option, label: `${option.label}${option.value === aiConfiguration.defaultModel ? ` (${t("business:default_badge")})` : ""}` }))} value={aiConfiguration.model || null}
                    onChange={value => { if (!isBusy && !analysisIntent.current) aiConfiguration.selectModel(value); }}
                    placeholder={t("business:ai_model_unassigned")} disabled={isBusy} clearable={false}
                  />
                  <SelectSingleInput
                    id="ai-intensity-select" dataTestId="ai-intensity-select" label={t("business:select_ai_intensity_label")}
                    options={aiConfiguration.thinkingOptions.map(option => {
                      const effort = currentAiProvider?.key === "gemini" && selectedAiMode === "agentic" && option.value === "xhigh"
                        ? "extra" : option.value;
                      const key = `ai_providers:detail.level_${effort}`;
                      return { ...option, label: i18n.exists(key) ? t(key) : option.label };
                    })} value={aiConfiguration.thinkingLevel ?? null}
                    onChange={value => { if (!isBusy && !analysisIntent.current) aiConfiguration.selectThinkingLevel(value); }}
                    placeholder={t("business:ai_intensity_unassigned")} disabled={isBusy || aiConfiguration.thinkingOptions.length === 0} clearable={false}
                  />
                </Box>

                {/* Analyze Action Button */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: { xs: "stretch", sm: "center" },
                    flexDirection: { xs: "column", sm: "row" },
                    alignSelf: "flex-end",
                    gap: 1,
                    width: { xs: '100%', sm: 'auto' },
                  }}
                >
                  <Tooltip
                    title={
                      !aiConfiguration.canAnalyze ? unavailableMessage : ""
                    }
                    arrow
                    placement="top"
                  >
                    <Box component="span" sx={{ width: { xs: '100%', sm: 'auto' }, maxWidth: '100%' }}>
                      <Button
                        variant="contained"
                        color={currentAiProvider?.key === "mistral" ? "secondary" : "primary"}
                        startIcon={
                          isAnalyzing ? (
                            <CircularProgress size={18} color="inherit" />
                          ) : (
                            <AutoAwesomeOutlinedIcon />
                          )
                        }
                        disabled={
                          isUploadDisabled ||
                          !file ||
                          !aiConfiguration.canAnalyze ||
                          aiProvidersError ||
                          isVerifyingProviders
                        }
                        onClick={() =>
                          currentAiProvider && handleAnalyze(currentAiProvider, selectedAiMode)
                        }
                        data-testid="analyze-invoice-btn"
                        sx={{
                          width: { xs: '100%', sm: 'auto' },
                          borderRadius: 2,
                          px: 3,
                          py: 1,
                          minHeight: "44px",
                          fontWeight: 600,
                          textTransform: "none",
                        }}
                      >
                        {isAnalyzing
                          ? t("business:analyzing_with_provider", {
                              provider: currentAiProvider?.name || "IA",
                              defaultValue: `Analizando con ${currentAiProvider?.name || "IA"}...`,
                            })
                          : t("business:analyze_with_provider", {
                              provider: currentAiProvider?.name || "IA",
                              defaultValue: `Analizar con ${currentAiProvider?.name || "IA"}`,
                            })}
                      </Button>
                    </Box>
                  </Tooltip>

                  {observation.isBusy && <Button variant="outlined" color="error" startIcon={<StopCircleOutlinedIcon />} onClick={handleCancelAnalysis}
                    data-testid="cancel-invoice-analysis-btn" sx={{ width: { xs: "100%", sm: "auto" }, minHeight: 44 }}>{t("business:invoice_analysis_cancel")}</Button>}

                  {currentAiProvider && !aiConfiguration.canAnalyze && !analyzeMutation.isError && (
                    <Button variant="outlined" onClick={() => { void handleCheckAiAvailability(); }} disabled={isBusy || isVerifyingProviders}
                      data-testid="check-invoice-ai-availability-btn" sx={{ width: { xs: "100%", sm: "auto" }, minHeight: 44 }}>
                      {t("business:invoice_ai_check_availability")}
                    </Button>
                  )}

                  {!aiConfiguration.canAnalyze && !isVerifyingProviders && (
                    <Tooltip
                      title={
                        unavailableMessage
                      }
                      arrow
                      placement="top"
                    >
                      <Box
                        component="span"
                        data-testid={`${currentAiProvider?.key || "ai"}-disabled-info-icon`}
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          cursor: "help",
                          color: "text.secondary",
                          "&:hover": { color: "warning.main" },
                          transition: "color 0.15s ease",
                        }}
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 20 }} />
                      </Box>
                    </Tooltip>
                  )}
                </Box>
              </Box>
            </Box>
          )}

          {analyzeMutation.isError && (
            <Alert
              severity="warning"
              sx={{ mt: 2, borderRadius: 2, flexWrap: "wrap",
                "& .MuiAlert-message": { minWidth: 0, flex: "1 1 160px" },
                "& .MuiAlert-action": { width: { xs: "100%", sm: "auto" }, ml: { xs: 0, sm: 2 }, mr: { xs: 0, sm: -1 }, pl: { xs: 0, sm: 2 }, pt: { xs: 1, sm: 0.5 } } }}
              action={
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  onClick={() => {
                    if (analysisRuntimeMessage) { void handleCheckAiAvailability(); return; }
                    if (currentAiProvider) handleAnalyze(currentAiProvider, selectedAiMode);
                  }}
                  disabled={analysisRuntimeMessage ? isBusy : isUploadDisabled || !file || !aiConfiguration.canAnalyze || aiProvidersError || isVerifyingProviders}
                  data-testid="retry-analyze-btn"
                  sx={{ fontWeight: 600, minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                >
                  {t(analysisRuntimeMessage ? "business:invoice_ai_check_availability" : "business:retry_analysis_btn")}
                </Button>
              }
            >
              {analysisRuntimeMessage ? t(analysisRuntimeMessage) : getHttpErrorMessage(analyzeMutation.error)}
            </Alert>
          )}
          <Workspace>
            <WorkspaceGrid>
              <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            disabled={isUploadDisabled}
            accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
            style={{ display: "none" }}
            data-testid="invoice-file-input"
          />

          {/* Dropzone Box */}
          <DropzoneBox
            ref={dropzoneRef}
            onClick={() => !isUploadDisabled && !analysisIntent.current && fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            data-testid="invoice-dropzone"
            role="button"
            tabIndex={isUploadDisabled ? -1 : 0}
            aria-label={uploadInstruction}
            onKeyDown={(event) => { if (!isUploadDisabled && !analysisIntent.current && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); fileInputRef.current?.click(); } }}
            aria-disabled={isUploadDisabled}
            sx={{
              flex: 1,
              minHeight: 320,
              ...(isUploadDisabled && {
                cursor: "not-allowed",
                opacity: 0.6,
                backgroundColor: (theme) =>
                  theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.01)" : "#f5f5f5",
                "&:hover": {
                  borderColor: "divider",
                  backgroundColor: (theme) =>
                    theme.palette.mode === "dark" ? "rgba(255, 255, 255, 0.01)" : "#f5f5f5",
                },
              }),
              ...(isDragging && !isUploadDisabled && {
                borderColor: "primary.main",
                borderStyle: "solid",
                backgroundColor: (theme) =>
                  theme.palette.mode === "dark" ? "rgba(33, 150, 243, 0.08)" : "rgba(25, 118, 210, 0.06)",
              }),
            }}
          >
            {file ? (
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 1.5,
                  width: "100%",
                }}
              >
                {isImage && previewUrl ? (
                  <Box
                    component="img"
                    src={previewUrl}
                    alt={file.name}
                    sx={{
                      maxHeight: 180,
                      maxWidth: "100%",
                      objectFit: "contain",
                      borderRadius: 2,
                      border: (theme) => `1px solid ${theme.palette.divider}`,
                      boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
                    }}
                  />
                ) : isPdf ? (
                  <PictureAsPdfOutlinedIcon
                    sx={{
                      fontSize: 56,
                      color: "error.main",
                      mb: 0.5,
                    }}
                  />
                ) : (
                  <ReceiptLongOutlinedIcon
                    sx={{
                      fontSize: 56,
                      color: "primary.main",
                      mb: 0.5,
                    }}
                  />
                )}

                <Box sx={{ textAlign: "center" }}>
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 600,
                      color: isUploadDisabled ? "text.disabled" : "text.primary",
                    }}
                  >
                    {t("business:invoice_file_selected", { filename: file.name })}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatFileSize(file.size)} • {isUploadDisabled ? uploadInstruction : t("business:dropzone_replace_hint")}
                  </Typography>
                </Box>
              </Box>
            ) : (
              <>
                <CloudUploadOutlinedIcon
                  sx={{
                    fontSize: 44,
                    color: isUploadDisabled ? "text.disabled" : "primary.main",
                    mb: 1,
                  }}
                />
                <Typography
                  variant="subtitle1"
                  sx={{
                    fontWeight: 600,
                    color: isUploadDisabled ? "text.disabled" : "text.primary",
                  }}
                >
                  {uploadInstruction}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  PDF, PNG, JPG, JPEG, WEBP
                </Typography>
              </>
            )}
          </DropzoneBox>
              </Box>
              <AnalysisConsole key={observation.view.startedAt ?? 'idle'} view={observation.view} />
            </WorkspaceGrid>
          </Workspace>

        </InvoiceDropzoneContainer>
      </InvoiceSectionPaper>

      {/* Invoice Summary & Provisional Table */}
      {(rows.length > 0 || draftReview) && (
        <InvoiceSectionPaper
          ref={resultsSectionRef}
          tabIndex={-1}
          data-testid="invoice-results-section"
          sx={{ scrollMarginTop: "90px", outline: "none" }}
        >
          <Box data-business-toolbar sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {t("business:invoice_summary_title")}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, width: { xs: "100%", sm: "auto" } }}>
              <Chip label={t("business:invoice_items_count", { count: rows.length })} color="primary" variant="outlined" size="small" />
              {draftReview && active && <Button variant="outlined" startIcon={<SaveOutlinedIcon />} loading={draftAction === "save"}
                disabled={isBusy || (remoteCheckpoint !== null && !manualDirty)}
                onClick={() => {
                  if (remoteCheckpoint) saveManualDraft();
                  else setDraftName([...([invoiceCode.trim(), invoiceProvider?.name].filter(Boolean).join(" · ") ||
                    t("business:invoice_manual_draft.default_name"))].slice(0, 100).join(""));
                }} sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}>
                {t(remoteCheckpoint ? "business:invoice_manual_draft.update" : "business:invoice_manual_draft.save")}
              </Button>}
            </Box>
          </Box>

          {remoteCheckpoint && checkpointMessage !== dismissedCheckpoint && <Alert severity={manualDirty ? "warning" : "success"}
            role="status" closeText={t("core:close")} onClose={() => {
              setDismissedCheckpoint(checkpointMessage);
              resultsSectionRef.current?.focus({ preventScroll: true });
            }} sx={{ overflowWrap: "anywhere", "& .MuiAlert-message": { minWidth: 0 } }}>
            <Typography variant="subtitle2">{remoteCheckpoint.draft.name}</Typography>
            {remoteCheckpoint.draft.updated_at && <Typography variant="body2">
              {t("business:invoice_manual_draft.updated_at", {
                date: new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "short", timeStyle: "short" })
                  .format(new Date(remoteCheckpoint.draft.updated_at)),
              })}
            </Typography>}
            <Typography variant="body2">{t(manualDirty ? "business:invoice_manual_draft.unsaved" : "business:invoice_manual_draft.saved")}</Typography>
          </Alert>}

          <InvoiceSummaryGrid>
            <TextInput
              id="invoice-code-field"
              name="invoice_code"
              label={t("business:invoice_number_label")}
              value={invoiceCode}
              onChange={(e) => { if (!isBusy && !analysisIntent.current) setInvoiceCode(e.target.value); }}
              error={!isInvoiceFolio(invoiceCode)}
              helperText={t(!isInvoiceFolio(invoiceCode) ? "business:invoice_code_invalid" : "business:invoice_code_optional_helper")}
              disabled={isBusy}
              data-testid="invoice-code-field"
            />
            <TextInput
              id="invoice-total-field"
              name="invoice_total"
              label={t("business:invoice_total_label")}
              value={numericInputValue(invoiceTotalAmount)}
              onChange={(e) => { if (!isBusy && !analysisIntent.current) setInvoiceTotalAmount(parseNumericInput(e.target.value)); }}
              type="number"
              disabled={isBusy}
              error={Boolean(invalidAmount)}
              helperText={invalidAmount ? t(invalidAmount) : undefined}
              data-testid="invoice-total-field"
            />
            <TextInput
              id="invoice-date-field"
              name="invoice_date"
              label={t("business:invoice_date_label")}
              value={invoiceIssueDate}
              onChange={(e) => { if (!isBusy && !analysisIntent.current) setInvoiceIssueDate(e.target.value); }}
              error={Boolean(invalidDate)}
              helperText={invalidDate ? t(invalidDate) : undefined}
              disabled={isBusy}
              data-testid="invoice-date-field"
            />
            {file && (
              <TextInput
                id="invoice-file-field"
                name="invoice_file"
                label={t("business:invoice_file_label")}
                value={file.name}
                onChange={() => {}}
                disabled
              />
            )}
            <CashExpenseCategoryPicker
              id={categoryPickerId}
              scope={cashScope}
              selected={cashCategory}
              onChange={setCashCategory}
              error={verifyDraftReferences && draftCategoryUnavailable}
              onQuickCreate={() => {
                if (!isBusy && !analysisIntent.current) setQuickCategoryBusiness(businessId);
              }}
              disabled={isBusy}
            />
          </InvoiceSummaryGrid>

          {cashCategory && !invalidAmount && !invalidDate && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {t("business:cash.ocr_expense_preview", {
                amount: formatCashAmount(String(invoiceTotalAmount), i18n.language),
                date,
                category: cashCategory.name,
              })}
            </Typography>
          )}

          <Alert severity="info" sx={{ mt: 3, mb: 3, borderRadius: 2 }}>
            <Typography variant="body2">
              {t("business:invoice_sync_explainer")}
            </Typography>
          </Alert>

          <Box sx={{ display: "grid", gap: 1, mb: 2 }}>
            {verifyDraftReferences && draftProviderUnavailable &&
              <Alert severity="warning">{t("business:invoice_manual_draft.provider_unavailable")}</Alert>}
            {verifyDraftReferences && draftCategoryUnavailable &&
              <Alert severity="warning">{t("business:invoice_manual_draft.category_unavailable")}</Alert>}
            {verifyDraftReferences && (draftProvider.isFetching || (!!cashCategory && draftCategory.isFetching)) &&
              <Typography role="status" color="text.secondary" variant="body2">{t("business:invoice_manual_draft.checking_references")}</Typography>}
            {verifyDraftReferences && <QueryErrorAlert
              isError={(draftProvider.isError && !draftProviderUnavailable) ||
                (!!cashCategory && draftCategory.isError && !draftCategoryUnavailable)}
              isFetching={draftProvider.isFetching || (!!cashCategory && draftCategory.isFetching)}
              onRetry={() => Promise.all([draftProvider.refetch(), ...(cashCategory ? [draftCategory.refetch()] : [])])} />}
            {sourceChanged && <Alert severity="warning">{t("business:cash.ocr_source_changed")}</Alert>}
            {priceRuleOverlap && <Alert severity="error">{t("product:price_update_overlap")}</Alert>}
            {invalidFile && <Alert severity="error">{t("business:cash.ocr_invalid_file")}</Alert>}
            {invalidRowCount && <Alert severity="error">{t("business:cash.ocr_max_items")}</Alert>}
            <CashMutationFeedback
              outcome={cashMutation.outcome}
              busy={cashMutation.busy || !active}
              onRecover={() => { void cashMutation.recover().then(applyConfirmation); }}
              onRetry={() => { void cashMutation.retry().then(applyConfirmation); }}
            />
            {confirmationRejection && <Alert severity="warning">{t("business:invoice_ocr_draft.saved_after_rejection")}</Alert>}
            {draftReview && cashMutation.outcome?.status !== "committed" && (savingReview || isSavingAttempt || checkpointMatches) && (
              <Typography role="status" variant="body2" color={checkpointMatches && !draftCheckpoint.saved ? "warning.main" : "text.secondary"}>
                {savingReview || isSavingAttempt
                  ? t("business:invoice_ocr_draft.saving")
                  : checkpointMatches && t(draftCheckpoint.saved
                    ? "business:invoice_ocr_draft.saved"
                    : "business:invoice_ocr_draft.storage_unavailable")}
              </Typography>
            )}
            {!productsError && !isPlaceholderData && revisionsToReview.length > 0 && (
              <Alert severity="warning" sx={{ "& .MuiAlert-message": { minWidth: 0, width: "100%" } }}>
                <Typography variant="body2">{t("business:cash.ocr_review_changed_products")}</Typography>
                <Box component="ul" sx={{ display: "grid", gap: 1, mb: 0, pl: 2 }}>
                  {revisionsToReview.map(({ row, index, latest, publicationStale }) => {
                    const applyRevision = () => {
                      if (!latest || isBusy || analysisIntent.current) return;
                      try {
                        const revised = updateInvoiceProductRevision(row, latest, businessId);
                        setRows((previous) => validateInvoiceRows(previous.map((item) => item === row ? revised : item)));
                      } catch (error) {
                        sileo.error({
                          title: t("business:invoice_match_invalid_product"),
                          description: error instanceof Error ? error.message : undefined,
                        });
                      }
                    };
                    return (
                      <li key={index}>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                          {row.name} · {latest
                            ? [latest.name, latest.code, formatCashAmount(String(Number(latest.sale_price)), i18n.language)].filter(Boolean).join(" · ")
                            : t("business:cash.ocr_product_no_longer_available")}
                        </Typography>
                        {latest && (row.stockReview?.tracking || latest.track_stock) && (
                          <Typography variant="body2">
                            {latest.track_stock
                              ? t("business:ocr_stock_current", { balance: typeof latest.stock === "number" && Number.isFinite(latest.stock)
                                ? latest.stock.toLocaleString(i18n.language, { maximumFractionDigits: 3 }) : "—" })
                              : t("business:ocr_stock_tracking_off")}
                          </Typography>
                        )}
                        {publicationStale && (
                          <Typography variant="body2">{t("business:publication.invoice_conflict")}</Typography>
                        )}
                        {latest && (
                          <Button size="small" color="inherit" disabled={isBusy} onClick={applyRevision} sx={{ minHeight: 44 }}>
                            {t(publicationStale ? "business:publication.invoice_review_product" : "business:cash.ocr_use_reviewed_product")}
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </Box>
              </Alert>
            )}
          </Box>

          {/* Table Header / Save Action */}
          {priceReviewKey && <FormControlLabel
            label={t("business:price_update.review_invoice", { count: preparedPriceRules.length })}
            control={<Checkbox checked={allPricesReviewed} disabled={isBusy || sourceChanged || priceRuleOverlap || priceRuleReview.some(Boolean)}
              onChange={(_, checked) => setReviewedPriceRules(checked ? priceReviewKey : null)} />}
          />}
          <Box data-business-toolbar sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2, mb: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {t("business:provisional_table_title", { count: rows.length })}
            </Typography>

            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", width: { xs: "100%", sm: "auto" } }}>
              {hasErrors && (
                <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                  {t("business:must_fix_errors_warning")}
                </Typography>
              )}
              <Button
                variant="contained"
                color="success"
                disabled={!canSave}
                onClick={handleSubmitAll}
                startIcon={cashMutation.busy ? <CircularProgress size={18} color="inherit" /> : <ReceiptLongOutlinedIcon />}
                sx={{ borderRadius: 2, minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                data-testid="submit-invoice-products"
              >
                {t("business:save_invoice_and_products_btn")}
              </Button>
            </Box>
          </Box>

          {/* Table */}
          <TableContainer
            component={Paper}
            role="region"
            aria-label={t("business:provisional_table_title", { count: rows.length })}
            tabIndex={0}
            sx={{
              borderRadius: 2,
              border: (theme) => `1px solid ${theme.palette.divider}`,
              boxShadow: "none",
            }}
          >
            <Table size="small" sx={{ minWidth: 1120 }}>
              <TableHead>
                <TableRow>
                  <TableCell width={56} align="center">{t("business:invoice_ocr_row_number")}</TableCell>
                  <TableCell width={96}>{t("business:product_status")}</TableCell>
                  <TableCell sx={{ minWidth: 112 }}>{t("business:product_code")}</TableCell>
                  <TableCell>{t("business:product_name")}</TableCell>
                  <TableCell>{t("business:product_alias")}</TableCell>
                  <TableCell align="left" sx={{ whiteSpace: "nowrap" }}>{t("business:product_stock")}</TableCell>
                  <TableCell align="right" sx={{ minWidth: 90, px: 1 }}>{t("business:product_cost_price")}</TableCell>
                  <TableCell align="right" sx={{ minWidth: 90, px: 1 }}>{t("business:product_cost_tax")}</TableCell>
                  <TableCell align="right" sx={{ minWidth: 156 }}>{t("business:invoice_sale_price_default")}</TableCell>
                  <TableCell align="right" width={80} sx={{ px: 1, whiteSpace: "nowrap" }}>{t("core:actions")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && <TableRow><TableCell colSpan={10}>
                  <Typography color="text.secondary" role="status" sx={{ p: 1 }}>{t("business:invoice_manual_draft.empty_rows")}</Typography>
                </TableCell></TableRow>}
                {rows.map((row, idx) => {
                  const isProblem = !row.isValid || Boolean(rowErrors[idx]) || priceRuleReview[idx];
                  const rowIssue = !row.isValid ? firstInvoiceRowIssue(row) : undefined;
                  const cause = rowErrors[idx] ?? rowIssue?.messageKey ?? (priceRuleReview[idx] ? "business:invoice_manual_draft.review_price_rule" : undefined);
                  const openIssue = () => handleOpenEdit(idx, {
                    field: rowErrors[idx] === "product:barcode_conflict" ? "barcode" :
                      rowErrors[idx] ? undefined : firstInvoiceRowIssue(row, rows)?.field,
                    message: reason,
                  });
                  const reason = cause ? t(cause) : row.errors[0] ?? t("business:invoice_validation_item");
                  return (
                  <Fragment key={`${row.code}-${idx}`}>
                    <TableRow
                      sx={{
                        backgroundColor: isProblem
                          ? "rgba(211, 47, 47, 0.05)"
                          : "inherit",
                        transition: "background-color 0.2s ease",
                        "&:focus": { outline: "2px solid", outlineColor: "error.main", outlineOffset: -2 },
                      }}
                      data-testid={`invoice-row-${idx}`}
                      data-invoice-row-index={idx}
                      tabIndex={-1}
                    >
                      {/* Status Dot */}
                      <TableCell align="center">
                        {isProblem ? <Tooltip title={reason}>
                          <span>
                            <IconButton disabled={isBusy} data-testid={`fix-row-${idx}`}
                              aria-label={t("business:invoice_manual_draft.fix_row", { row: idx + 1, problem: reason })}
                              onClick={openIssue}
                              sx={{ minWidth: 44, minHeight: 44, px: 0.5, gap: 0.5, fontSize: 14, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                              <ErrorBadge data-testid={`error-dot-${idx}`} aria-hidden="true" />{idx + 1}
                            </IconButton>
                          </span>
                        </Tooltip> : <Tooltip title={t("business:row_valid_tooltip")}>
                          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontVariantNumeric: "tabular-nums" }}>
                            <ValidBadge data-testid={`valid-dot-${idx}`} />{idx + 1}
                          </Box>
                        </Tooltip>}
                      </TableCell>

                      {/* Action Type (Nuevo / Actualizar) */}
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexWrap: "wrap" }}>
                          <Chip
                            label={
                              row.isUpdate
                                ? t("business:action_type_update")
                                : t("business:action_type_new")
                            }
                            color={row.isUpdate ? "info" : "primary"}
                            size="small"
                            variant={row.isUpdate ? "filled" : "outlined"}
                          />
                        </Box>
                      </TableCell>

                      <TableCell sx={{ fontWeight: 600, maxWidth: 240, overflowWrap: "anywhere" }}>{row.code || "-"}</TableCell>
                      <TableCell sx={{ minWidth: 144, maxWidth: 280, overflowWrap: "anywhere" }}>
                        {row.name}
                        {isProblem && <Typography component="span" variant="caption" color="error.main" sx={{ display: "block" }}>{reason}</Typography>}
                      </TableCell>
                      <TableCell sx={{ minWidth: 152, maxWidth: 280, overflowWrap: "anywhere" }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, p: 0.5, borderRadius: 1,
                          border: "1px solid", borderColor: invoiceAliasNeedsReview(row) ? "warning.main" : "transparent",
                          bgcolor: invoiceAliasNeedsReview(row) ? "action.hover" : "transparent" }}>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2">{row.alias?.trim() || t("business:invoice_alias_pending")}</Typography>
                          </Box>
                          <Tooltip title={t("business:invoice_alias_edit", { name: row.name })}><span><IconButton
                            aria-label={t("business:invoice_alias_edit", { name: row.name })} data-testid={`review-invoice-alias-${idx}`} disabled={isBusy}
                            onClick={() => { if (!isBusy && !analysisIntent.current) setAliasReview({ businessId, row }); }}
                            sx={{ width: 44, height: 44, color: invoiceAliasNeedsReview(row) ? "warning.main" : "primary.main" }}>
                            <EditOutlined fontSize="small" />
                          </IconButton></span></Tooltip>
                        </Box>
                      </TableCell>
                      <InvoiceStockCell
                        name={row.name}
                        invoicedQuantity={row.quantity}
                        review={row.stockReview}
                        result={stockResults[idx]}
                        disabled={isBusy || sourceChanged}
                        onChange={(update) => handleStockReviewChange(idx, update)}
                      />
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {Number.isFinite(row.cost_price) ? `$${row.cost_price.toLocaleString()}` : "-"}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {Number.isFinite(row.cost_price_tax) ? `$${row.cost_price_tax.toLocaleString()}` : "-"}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 1 }}>
                        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                          <span>{Number.isFinite(row.sale_price) ? `$${row.sale_price.toLocaleString()}` : "-"}</span>
                          {row.priceDiff && (
                            <Tooltip
                              title={
                                row.priceDiff.isIncrease
                                  ? t("business:price_increased_tooltip", { percent: row.priceDiff.percent })
                                  : t("business:price_decreased_tooltip", { percent: row.priceDiff.percent })
                              }
                            >
                              <Box
                                sx={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 0.25,
                                  color: row.priceDiff.isIncrease ? "error.main" : "success.main",
                                  fontSize: "0.75rem",
                                  fontWeight: 700,
                                }}
                                data-testid={`price-diff-${idx}`}
                              >
                                {row.priceDiff.isIncrease ? (
                                  <ArrowUpwardIcon sx={{ fontSize: 13 }} />
                                ) : (
                                  <ArrowDownwardIcon sx={{ fontSize: 13 }} />
                                )}
                                <span>
                                  {row.priceDiff.isIncrease
                                    ? `+${row.priceDiff.percent}%`
                                    : `-${row.priceDiff.percent}%`}
                                </span>
                              </Box>
                            </Tooltip>
                          )}
                        </Box>
                          <Tooltip title={t("business:invoice_sale_price_edit", { name: row.name })}><span><IconButton
                            aria-label={t("business:invoice_sale_price_edit", { name: row.name })} data-testid={`review-invoice-price-${idx}`} disabled={isBusy}
                            onClick={() => { if (!isBusy && !analysisIntent.current) setPriceReview({ businessId, row }); }}
                            sx={{ width: 44, height: 44, color: "primary.main" }}>
                            <EditOutlined fontSize="small" />
                          </IconButton></span></Tooltip>
                        </Box>
                      </TableCell>

                      <TableCell align="right">
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                          {row.priceDivision && <InvoicePriceDivisionBadge divisor={row.priceDivision.divisor} />}
                          <InvoiceRowActions index={idx} disabled={isBusy}
                            onMatch={() => { if (!isBusy && !analysisIntent.current) setMatchingRow({ businessId, row }); }}
                            onPriceRule={!sourceChanged ? () => {
                              if (!isBusy && !analysisIntent.current) setPriceRuleRow(row);
                            } : undefined}
                            onDividePrices={!sourceChanged ? trigger => {
                              if (!isBusy && !analysisIntent.current) setRowAdjustment({ row, trigger });
                            } : undefined}
                            onEdit={() => handleOpenEdit(idx)} onRemove={(trigger) => requestRemoveRow(row, trigger)} />
                        </Box>
                        {row.priceDivisionNeedsReview && <Typography variant="caption" sx={{ display: "block" }} color="error.main">
                          {t("business:invoice_price_division.review_required")}
                        </Typography>}
                        {priceRuleReview[idx] && <Typography variant="caption" sx={{ display: "block" }} color="error.main">
                          {t("business:price_update.review_again")}
                        </Typography>}
                        {row.priceUpdate && !priceRuleReview[idx] && <Box sx={{ minWidth: 200, maxWidth: 300, mt: 1, textAlign: "left" }}>
                          <PriceUpdatePreview source={invoicePriceValues(row)} target={row.priceUpdate.target}
                            divisor={row.priceUpdate.rule.divisor} fields={row.priceUpdate.rule.fields} showTarget />
                        </Box>}
                      </TableCell>
                    </TableRow>

                    {/* Extra row for historical comparison */}
                    {row.historicalProduct && (
                      <TableRow
                        key={`${row.code}-${idx}-historical`}
                        sx={{
                          backgroundColor: (theme) =>
                            theme.palette.mode === "dark"
                              ? "rgba(255, 255, 255, 0.03)"
                              : "rgba(0, 0, 0, 0.02)",
                          "& > td": {
                            borderBottom: (theme) => `1px dashed ${theme.palette.divider}`,
                            color: "text.secondary",
                            fontSize: "0.8125rem",
                            py: 0.75,
                          },
                        }}
                        data-testid={`historical-row-${idx}`}
                      >
                        <TableCell align="center">
                          <HistoryOutlinedIcon sx={{ fontSize: 16, color: "text.secondary" }} />
                        </TableCell>
                        <TableCell>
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
                        </TableCell>
                        <TableCell sx={{ color: "text.secondary", maxWidth: 240, overflowWrap: "anywhere" }}>{row.historicalProduct.code}</TableCell>
                        <TableCell sx={{ color: "text.secondary" }}>
                          <Typography variant="caption" sx={{ fontStyle: "italic", color: "text.secondary" }}>
                            {row.historicalProduct.name}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ overflowWrap: "anywhere" }}>{row.historicalProduct.alias ?? "—"}</TableCell>
                        <TableCell align="left">{typeof row.historicalProduct.controlledStock === "number" && Number.isFinite(row.historicalProduct.controlledStock)
                          ? row.historicalProduct.controlledStock.toLocaleString(i18n.language, { maximumFractionDigits: 3 }) : "—"}</TableCell>
                        <TableCell align="right" sx={{ color: "text.secondary" }}>
                          ${row.historicalProduct.cost_price.toLocaleString()}
                        </TableCell>
                        <TableCell align="right" sx={{ color: "text.secondary" }}>
                          ${row.historicalProduct.cost_price_tax.toLocaleString()}
                        </TableCell>
                        <TableCell align="right" sx={{ color: "text.secondary", fontWeight: 500 }}>
                          ${row.historicalProduct.sale_price.toLocaleString()}
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="caption" color="text.disabled">-</Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </InvoiceSectionPaper>
      )}

      {matchingRow && <InvoiceProductMatch key={rows.indexOf(matchingRow.row)} businessId={businessId} row={matchingRow.row} disabled={isBusy || matchingRow.businessId !== businessId} onClose={() => setMatchingRow(null)} onApply={handleBindProduct} />}

      {!sourceChanged && priceRuleRow && rows.includes(priceRuleRow) && (
        <PriceRuleEditor mode="ocr" businessId={businessId} disabled={isBusy}
          source={{
            ...invoicePriceValues(priceRuleRow),
            id: priceRuleRow.id,
            name: priceRuleRow.name,
            barcode: priceRuleRow.barcode !== undefined &&
              (!priceRuleRow.manual_match || priceRuleRow.manual_match.fields.includes("barcode"))
              ? priceRuleRow.barcode : ruleSourceProduct?.barcode,
            code: priceRuleRow.invoice_code ?? priceRuleRow.code,
            price_update_rule: ruleSourceProduct?.price_update_rule,
            price_update_divisor: ruleSourceProduct?.price_update_divisor,
          }}
          prepared={priceRuleRow.priceUpdate?.rule}
          onPrepare={(rule, target) => {
            if (isBusy || sourceChanged || analysisIntent.current || !rows.includes(priceRuleRow)) return false;
            if (rule && (!target || !target.is_active || target.business_id !== businessId || target.id !== rule.target_product_id ||
              target.version !== rule.target_expected_version || target.id === priceRuleRow.id)) return false;
            setRows(previous => previous.map(row => row === priceRuleRow ? {
              ...row,
              priceUpdate: rule && target ? prepareInvoicePriceUpdate(row, rule, target) : null,
            } : row));
            sileo.success({ title: t(rule ? "business:price_update.prepared" : "business:price_update.removed") });
            return true;
          }}
          onClose={() => setPriceRuleRow(null)}
        />
      )}

      {aliasReview && aliasReview.businessId === businessId && rows.includes(aliasReview.row) && <InvoiceAliasReview key={`${businessId}:${rows.indexOf(aliasReview.row)}`} name={aliasReview.row.name} alias={aliasReview.row.alias}
        disabled={isBusy}
        onApply={handleApplyAlias} onClose={() => setAliasReview(null)} />}

      {priceReview && priceReview.businessId === businessId && rows.includes(priceReview.row) && <InvoicePriceReview key={`${businessId}:${rows.indexOf(priceReview.row)}`}
        price={priceReview.row.sale_price} disabled={isBusy}
        onApply={handleApplyPrice} onClose={() => setPriceReview(null)} />}

      {!sourceChanged && rowAdjustment && rows.includes(rowAdjustment.row) && <InvoicePriceDivision row={rowAdjustment.row}
        disabled={isBusy} onApply={handleApplyRowAdjustment} onClose={closeRowAdjustment} />}

      {removal && <ConfirmDialog
        open
        autoFocusCancel
        confirmDisabled={isBusy}
        title={t("business:invoice_remove_row_title")}
        message={removalProductName
          ? t("business:invoice_remove_row_named", { name: removalProductName })
          : t("business:invoice_remove_row_unnamed")}
        confirmText={t("business:invoice_remove_row_confirm")}
        onClose={cancelRemoveRow}
        onConfirm={confirmRemoveRow}
      />}

      {quickCategory && (
        <QuickCashCategoryForm
          scope={cashScope}
          onCreated={(category) => { setCashCategory(category); closeQuickCategory(); }}
          onCancel={closeQuickCategory}
        >
          {({ content, actions, locked, onClose }) => (
            <BaseModal open onClose={onClose} title={t("business:cash.category_add")} size="sm"
              showCloseButton={!locked} disableEscapeKeyDown={locked}
              actions={<ModalActionsContainer>{actions}</ModalActionsContainer>}>
              {content}
            </BaseModal>
          )}
        </QuickCashCategoryForm>
      )}

      {/* Row Edit Modal */}
      <BaseModal
        open={editingIndex !== null}
        onClose={() => { if (!isBusy && !analysisIntent.current) setEditingTarget(null); }}
        title={t("business:edit_invoice_item_title")}
        size="lg"
        actions={
          <ModalActionsContainer>
            <Button
              variant="outlined"
              disabled={isBusy} onClick={() => { if (!isBusy && !analysisIntent.current) setEditingTarget(null); }}
              data-testid="cancel-row-edit"
              sx={{ borderRadius: 2, px: 2.5 }}
            >
              {t("core:cancel")}
            </Button>
            <Button
              variant="contained"
              color="primary"
              disabled={isBusy}
              onClick={handleSaveEdit}
              data-testid="save-row-edit"
              sx={{ borderRadius: 2, px: 2.5 }}
            >
              {t("core:save")}
            </Button>
          </ModalActionsContainer>
        }
      >
        <FormContainer onSubmit={(event) => { event.preventDefault(); handleSaveEdit(); }}>
          {editingTarget?.message && <Alert severity="warning" id={editIssueId} tabIndex={-1}>
            {editingTarget.message}
            {!editingTarget.field && <Typography variant="body2">{t("business:invoice_manual_draft.review_row_action")}</Typography>}
          </Alert>}
          <Box component="section" aria-labelledby="invoice-edit-product">
            <Typography id="invoice-edit-product" component="h3" variant="subtitle2" sx={{ mb: 1.5 }}>
              {t("business:invoice_edit_product")}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={12}>
                <TextInput id="edit-field-name" name="name" label={t("business:product_name")} disabled={isBusy}
                  value={editFormData.name ?? ""} onChange={event => updateDraftField("name", event.target.value)}
                  aria-describedby={editingTarget?.field === "name" ? editIssueId : undefined}
                  required data-testid="edit-field-name" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput id="edit-field-code" name="code" label={t("business:product_code")} disabled={isBusy}
                  value={editFormData.code ?? ""} onChange={event => updateDraftField("code", event.target.value)}
                  aria-describedby={editingTarget?.field === "code" ? editIssueId : undefined}
                  required={!editFormData.id} data-testid="edit-field-code" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput id="edit-field-barcode" name="barcode" label={t("business:pos.barcode")} disabled={isBusy}
                  value={editBarcode ?? ""} onChange={event => updateDraftField("barcode", event.target.value || null)}
                  onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}
                  aria-describedby={editingTarget?.field === "barcode" ? editIssueId : undefined}
                  {...editOptionFeedback("barcode")} data-testid="edit-field-barcode" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput id="edit-field-alias" name="alias" label={t("business:product_alias")} disabled={isBusy}
                  value={editFormData.alias ?? ""} onChange={event => updateDraftField("alias", event.target.value)}
                  aria-describedby={editingTarget?.field === "alias" ? editIssueId : undefined}
                  required data-testid="edit-field-alias" />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextInput id="edit-field-invoice-quantity" name="quantity" label={t("business:pos.invoice_quantity")} disabled={isBusy}
                  type="number" value={numericInputValue(editFormData.quantity)}
                  onChange={event => updateDraftField("quantity", parseNumericInput(event.target.value))}
                  aria-describedby={editingTarget?.field === "quantity" ? editIssueId : undefined}
                  required data-testid="edit-field-invoice-quantity" />
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <SelectSingleInput id="edit-field-unit" label={t("product:measurement_unit")} value={editUnit}
                  options={MEASUREMENT_UNITS.map(value => ({ value, label: t(`product:units.${value}`) }))}
                  clearable={false} searchable={false} disabled={isBusy} onChange={value => {
                    if (isMeasurementUnit(value)) updateDraftField("measurement_unit", value);
                  }} data-testid="edit-field-unit" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <SelectSingleInput id="edit-field-provider" label={t("business:product_provider")} value={editProviderId}
                  labelAdornment={<InvoiceProviderLoading loading={productProviderQuery.isFetching} />}
                  placeholder={t("business:invoice_match_no_value")} options={editProviderOptions}
                  disabled={isBusy || productProviderQuery.isError} loadingOptions={productProviderQuery.isFetching}
                  onSearchChange={productProviderQuery.setSearch} hasMore={productProviderQuery.hasNextPage}
                  onLoadMore={() => { if (!isBusy && !productProviderQuery.isFetching) void productProviderQuery.fetchNextPage(); }}
                  onChange={id => {
                    if (isBusy || analysisIntent.current) return;
                    const name = editProviderOptions.find(option => option.value === id)?.label;
                    setEditFormData(previous => ({ ...previous, provider_id: id, providerName: name }));
                  }} {...editOptionFeedback("provider_id")} data-testid="edit-field-provider" />
              </Grid>
            </Grid>
            <QueryErrorAlert isError={productProviderQuery.isError} isFetching={productProviderQuery.isFetching}
              onRetry={() => { if (!isBusy && !productProviderQuery.isFetching) void productProviderQuery.refetch(); }} />
          </Box>

          <Box component="section" aria-labelledby="invoice-edit-prices">
            <Typography id="invoice-edit-prices" component="h3" variant="subtitle2" sx={{ mb: 1.5 }}>
              {t("business:invoice_edit_pricing")}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              {t("business:invoice_manual_draft.money_hint")}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextInput id="edit-field-cost" name="cost_price" label={t("business:invoice_edit_net_cost")} disabled={isBusy}
                  type="text" inputMode="decimal" value={parsedPrice("cost_price")}
                  endAdornment={priceActions("net")}
                  onChange={event => changeEditPrice("cost_price", event.target.value)}
                  onBlur={() => blurEditPrice("cost_price")}
                  aria-describedby={editingTarget?.field === "cost_price" ? editIssueId : undefined}
                  required data-testid="edit-field-cost" />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextInput id="edit-field-tax-rate" name="tax_rate" label={t("business:product_tax_rate")} disabled={isBusy}
                  type="number" value={numericInputValue(editTaxRate)}
                  onChange={event => handleTaxRateChange(parseNumericInput(event.target.value))}
                  data-testid="edit-field-tax-rate" />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextInput id="edit-field-cost-tax" name="cost_price_tax" label={t("business:invoice_edit_gross_cost")} disabled={isBusy}
                  type="text" inputMode="decimal" value={parsedPrice("cost_price_tax")}
                  onChange={event => changeEditPrice("cost_price_tax", event.target.value)}
                  onBlur={() => blurEditPrice("cost_price_tax")}
                  aria-describedby={editingTarget?.field === "cost_price_tax" ? editIssueId : undefined}
                  data-testid="edit-field-cost-tax" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput id="edit-field-sale" name="sale_price" label={t("business:product_sale_price")} disabled={isBusy}
                  type="text" inputMode="decimal" value={parsedPrice("sale_price")}
                  endAdornment={priceActions("sale")}
                  onBlur={() => blurEditPrice("sale_price")}
                  onChange={event => changeEditPrice("sale_price", event.target.value)}
                  aria-describedby={editingTarget?.field === "sale_price" ? editIssueId : undefined}
                  required data-testid="edit-field-sale" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <PriceSuggestion key={editingIndex} costPriceTax={editFormData.cost_price_tax ?? null} disabled={isBusy} onApply={applySalePrice} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput id="edit-field-offer-price" name="offer_price" label={t("business:pos.alternate_price")}
                  type="text" inputMode="decimal" value={parsedPrice("offer_price")} disabled={isBusy}
                  onChange={event => changeEditPrice("offer_price", event.target.value)}
                  onBlur={() => blurEditPrice("offer_price")}
                  aria-describedby={editingTarget?.field === "offer_price" ? editIssueId : undefined}
                  required={editOfferEnabled} {...editOptionFeedback("offer_price")} data-testid="edit-field-offer-price" />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }} sx={{ alignSelf: "end" }}>
                <SwitchWrapper sx={{ minHeight: 44, py: 0, boxSizing: "border-box" }}>
                  <StyledFormControlLabel labelPlacement="start" label={t("business:pos.use_alternate")}
                    control={<StyledSwitch name="is_offer_enabled" checked={editOfferEnabled}
                      onChange={(_, enabled) => editOffer(editOfferPrice ?? null, enabled)} disabled={isBusy}
                      data-testid="edit-field-offer-enabled" />} />
                </SwitchWrapper>
              </Grid>
            </Grid>
          </Box>

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <SwitchWrapper>
                <StyledFormControlLabel labelPlacement="start" label={t("business:stock_tracking.track")}
                  control={<StyledSwitch name="track_stock" checked={editFormData.stockReview?.tracking ?? false}
                    disabled={isBusy || sourceChanged} onChange={(_, tracking) => {
                      if (!sourceChanged) updateDraftField("stockReview", setInvoiceStockTracking(editFormData.stockReview ?? observeInvoiceStock(), tracking));
                    }} />} />
              </SwitchWrapper>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <SwitchWrapper>
                <StyledFormControlLabel labelPlacement="start" label={t("business:stock_tracking.allow_zero_sales")}
                  control={<StyledSwitch name="allow_zero_stock_sales" checked={editFormData.stockReview?.allowZeroSales === true}
                    disabled={isBusy || sourceChanged || !editFormData.stockReview?.tracking}
                    onChange={(_, allowZeroSales) => {
                      if (!sourceChanged) updateDraftField("stockReview", { ...(editFormData.stockReview ?? observeInvoiceStock()), allowZeroSales });
                    }}
                    slotProps={{ input: { role: "switch" } }} />} />
              </SwitchWrapper>
            </Grid>
            {editStockReview?.tracking && <Grid size={12}>
              <InvoiceStockField name={editFormData.name ?? ""} review={editStockReview}
                invoicedQuantity={editFormData.quantity ?? Number.NaN} result={editStockResult}
                disabled={isBusy || sourceChanged} onChange={change => {
                  if (!sourceChanged) updateDraftField("stockReview", { ...editStockReview, ...change });
                }} />
            </Grid>}
            <Grid size={{ xs: 12, sm: 6 }}>
              <SwitchWrapper>
                <StyledFormControlLabel labelPlacement="start" label={t("business:active_label")}
                  control={<StyledSwitch name="is_active" checked={editFormData.is_active ?? true} disabled={isBusy}
                    onChange={(_, active) => updateDraftField("is_active", active)} data-testid="edit-field-active-switch" />} />
              </SwitchWrapper>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <SwitchWrapper sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <StyledFormControlLabel labelPlacement="start" label={t("business:publication.published")} sx={{ flex: 1, minWidth: 0 }}
                  control={<StyledSwitch name="is_publish" checked={editFormData.is_publish ?? editPublication?.value ?? false}
                    disabled={isBusy || sourceChanged || !editPublication}
                    onChange={(_, checked) => {
                      if (editPublication && !sourceChanged) updateDraftField("is_publish", checked === editPublication.value ? undefined : checked);
                    }}
                    slotProps={{ input: { role: "switch", "aria-describedby": publicationHintId } }} />} />
                <Tooltip title={t("business:pos.field_help.is_publish")}>
                  <IconButton type="button" aria-label={t("business:pos.field_help_label", { field: t("business:publication.label") })}
                    sx={{ width: 44, height: 44 }}><InfoOutlinedIcon fontSize="small" /></IconButton>
                </Tooltip>
              </SwitchWrapper>
              <Typography id={publicationHintId} component="p" variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                {t(publicationHint)}
              </Typography>
            </Grid>
          </Grid>
        </FormContainer>
      </BaseModal>
    </BusinessWorkflow>
  );
}

export default ProductInvoiceImport;
