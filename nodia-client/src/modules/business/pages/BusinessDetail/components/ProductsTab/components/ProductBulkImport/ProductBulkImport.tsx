import { PriceDivisionAction } from "../../../../../../../../components/PriceDivisionDialog";
import { roundSalePrice } from "../../../../../../../../utils/salePrice";
import axios from "axios";
import { sileo } from "sileo";
import BusinessWorkflow from "../../../../../../components/BusinessWorkflow";
import type { FC, ChangeEvent, DragEvent } from "react";
import { useState, useMemo, useRef, useEffect, useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Grid,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import BaseModal from "../../../../../../../../components/BaseModal";
import SelectSingleInput from "../../../../../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import {
  FormContainer,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
  ModalActionsContainer,
} from "../ProductModal/styles";
import PriceSuggestion from "../PriceSuggestion";
import { calculateProductPricing, validProductTaxRate, type ProductPricingField } from "../ProductModal/productPricing";
import { MEASUREMENT_UNITS, isMeasurementUnit } from "../../../../../../infrastructure/measurementUnits";
import { formatStock, parseStockQuantity } from "../../../../../../infrastructure/productStock";
import {
  useBulkCreateProducts,
  useBulkUpdateProducts,
} from "../../../../../../infrastructure/useServices";
import type {
  CreateProductPayload,
  BulkUpdateProductItemPayload,
} from "../../../../../../infrastructure/types";
import { DropzoneBox, ValidBadge, ErrorBadge } from "../../../../styles";
import { ProductCatalogHeading, ProductCatalogTableScroll } from "../../catalogStyles";
import { EditorialDropzone, EditorialErrorDot } from "./styles";
import {
  type ProvisionalRow,
  validateRow,
  parseCSV,
  generateTemplateCSV,
  productImportPayload,
  parseNumber,
} from "./helpers";

interface Props {
  businessId: string;
  onCancel: () => void;
  onSuccess: () => void;
}

type ImportRow = ProvisionalRow & { draftId: number };

const ProductBulkImportEditor: FC<Props> = ({
  businessId,
  onCancel,
  onSuccess,
}) => {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const { editorial } = useTheme();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileGeneration = useRef(0);
  const rowSequence = useRef(0);
  const rowEditTrigger = useRef<HTMLButtonElement | null>(null);
  const tableHeading = useId();
  const fileHelp = useId();
  const submitting = useRef(false);
  const unknownCreation = useRef(false);
  const [creationUnknown, setCreationUnknown] = useState(false);

  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<ProvisionalRow>>({});
  const [editStock, setEditStock] = useState("");
  const [editPricingError, setEditPricingError] = useState<ProductPricingField | null>(null);
  const [editErrors, setEditErrors] = useState<string[]>([]);
  const [editTaxRate, setEditTaxRate] = useState<number>(19);

  // Prevent browser default behavior of opening dropped files in tab
  useEffect(() => {
    const reads = fileGeneration;
    const preventBrowserFileDrop = (e: globalThis.DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("dragover", preventBrowserFileDrop);
    window.addEventListener("drop", preventBrowserFileDrop);
    return () => {
      window.removeEventListener("dragover", preventBrowserFileDrop);
      window.removeEventListener("drop", preventBrowserFileDrop);
      reads.current++;
    };
  }, []);

  const bulkCreateMutation = useBulkCreateProducts();
  const bulkUpdateMutation = useBulkUpdateProducts();
  const isBusy = bulkCreateMutation.isPending || bulkUpdateMutation.isPending;

  const hasErrors = useMemo(() => rows.some((r) => !r.isValid), [rows]);

  const handleDownloadTemplate = () => {
    const csvContent = generateTemplateCSV(i18n.language);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const filename = i18n.language?.startsWith("en")
      ? "product_template_nodia.csv"
      : "plantilla_productos_nodia.csv";
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const processFile = (file: File) => {
    if (isBusy || submitting.current || unknownCreation.current) return;
    const generation = ++fileGeneration.current;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (generation !== fileGeneration.current) return;
      try {
        const parsedRows = parseCSV(String(event.target?.result ?? "")).map(row => ({ ...row, draftId: ++rowSequence.current }));
        setRows(parsedRows); setFileName(file.name);
      } catch {
        sileo.error({ title: t("business:pos.invalid_field") });
      }
    };
    reader.onerror = () => { if (generation === fileGeneration.current) sileo.error({ title: t("business:pos.invalid_field") }); };
    reader.readAsText(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isBusy) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      processFile(dropped);
    }
  };

  const handleRemoveRow = (index: number) => {
    if (isBusy || submitting.current || unknownCreation.current) return;
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOpenEdit = (index: number, trigger: HTMLButtonElement) => {
    if (isBusy || submitting.current || unknownCreation.current) return;
    const row = rows[index];
    if (editorial) rowEditTrigger.current = trigger;
    setEditingIndex(index);
    setEditPricingError(null);
    setEditErrors([]);
    setEditFormData({ ...row, track_stock: row.track_stock ?? (row.id ? undefined : true) });
    setEditStock(row.stock === undefined ? (!row.id && row.track_stock !== false ? "0" : "") : String(row.stock));
    if (row.cost_price > 0 && row.cost_price_tax > row.cost_price) {
      const derivedTax = Math.round(
        ((row.cost_price_tax - row.cost_price) / row.cost_price) * 100
      );
      setEditTaxRate(derivedTax > 0 ? derivedTax : 19);
    } else {
      setEditTaxRate(19);
    }
  };

  const updateCost = (source: ProductPricingField, value: number) => {
    const rate = source === "tax_rate" ? value : editTaxRate;
    if (source === "tax_rate") setEditTaxRate(value);
    const current = { cost_price: editFormData.cost_price ?? Number.NaN, cost_price_tax: editFormData.cost_price_tax ?? Number.NaN, sale_price: editFormData.sale_price ?? Number.NaN };
    const failedCost = editPricingError === "cost_price" || editPricingError === "cost_price_tax" ? editPricingError : null;
    const calculationSource = source === "tax_rate" && failedCost ? failedCost : source;
    const calculationValue = source === "tax_rate" && failedCost ? current[failedCost] : value;
    const result = calculateProductPricing(calculationSource, calculationValue, current, rate);
    setEditPricingError(result.valid ? null : calculationSource);
    setEditFormData(previous => ({ ...previous, ...(source === "tax_rate" ? {} : { [source]: value }), ...(result.valid ? result.values : {}) }));
  };
  const handleCostPriceChange = (cost: number) => updateCost("cost_price", cost);
  const handleTaxRateChange = (rate: number) => updateCost("tax_rate", rate);
  const handleCostPriceTaxChange = (cost: number) => updateCost("cost_price_tax", cost);
  const handleSalePriceChange = (sale: number) => setEditFormData(previous => ({ ...previous, sale_price: sale }));

  const handleSaveEdit = () => {
    if (editingIndex === null || isBusy || Boolean(editPricingError) || !validProductTaxRate(editTaxRate)) return;

    const roundedSale = roundSalePrice(editFormData.sale_price ?? Number.NaN);
    const stock = editFormData.track_stock === true && editStock.trim()
      ? parseStockQuantity(editStock) ?? Number.NaN
      : undefined;
    const { errors, isValid } = validateRow({ ...editFormData, stock, sale_price: roundedSale ?? Number.NaN });
    if (!isValid) {
      if (editorial) setEditErrors(errors);
      sileo.error({ title: t("business:pos.invalid_field"), description: errors.join("; ") });
      return;
    }
    const updatedRow: ImportRow = {
      ...rows[editingIndex],
      ...editFormData,
      code: editFormData.code === undefined ? undefined : editFormData.code?.trim() || null,
      name: (editFormData.name ?? "").trim(),
      cost_price: Number(editFormData.cost_price ?? Number.NaN),
      cost_price_tax: Number(editFormData.cost_price_tax ?? Number.NaN),
      sale_price: roundedSale!,
      stock,
      is_active: editFormData.is_active ?? true,
      errors,
      isValid,
    };

    setRows((prev) => {
      const copy = [...prev];
      copy[editingIndex] = updatedRow;
      // Re-sort: Invalid (red) rows always first!
      return copy.sort((a, b) => (a.isValid === b.isValid ? 0 : a.isValid ? 1 : -1));
    });

    setEditingIndex(null);
  };

  const handleSubmitAll = async () => {
    if (rows.length === 0 || hasErrors || isBusy || submitting.current || unknownCreation.current) return;

    const newItems: CreateProductPayload[] = [];
    const updateItems: BulkUpdateProductItemPayload[] = [];

    fileGeneration.current++; // Discard a previously selected file that finishes reading after submission starts.
    const submittedRows = rows;
    submittedRows.forEach(row => {
      const payload = productImportPayload(row, businessId);
      if ("id" in payload) updateItems.push(payload);
      else newItems.push(payload);
    });

    submitting.current = true;
    let creating = false;
    let invalidCreationReceipt = false;
    try {
      if (newItems.length > 0) {
        creating = true;
        const created = await bulkCreateMutation.mutateAsync(newItems);
        const completeReceipt = Array.isArray(created)
          && created.length === newItems.length
          && created.every(product => product && typeof product.id === "string" && product.id && Number.isSafeInteger(product.version) && (product.version ?? 0) > 0)
          && new Set(created.map(product => product.id)).size === newItems.length;
        if (!completeReceipt) {
          invalidCreationReceipt = true;
          throw new Error("Invalid bulk creation receipt");
        }
        const createdByRow = new Map(submittedRows.filter(row => !row.id).map((row, index) => [row, created[index]]));
        setRows(previous => previous.map(row => {
          const product = createdByRow.get(row);
          return product ? { ...row, id: product.id, version: product.version } : row;
        }));
        creating = false;
      }
      if (updateItems.length > 0) await bulkUpdateMutation.mutateAsync(updateItems);
      onSuccess();
    } catch (error) {
      // A complete creation response is the only safe source of newly assigned IDs.
      // Code-less products cannot be rediscovered by an empty code or guessed name.
      if (creating && !(axios.isAxiosError(error) && error.response && error.response.status >= 400 && error.response.status < 500 && error.response.status !== 408)) {
        unknownCreation.current = true;
        setCreationUnknown(true);
      }
      if (invalidCreationReceipt) sileo.error({ title: t("core:server_error_toast") });
      // Mutation hooks own HTTP feedback. Keep rows and successful record identities for correction.
    } finally { submitting.current = false; }
  };

  const dropzoneText = fileName ? t("business:dropzone_selected", { filename: fileName }) : t("business:dropzone_prompt");
  const Dropzone = editorial ? EditorialDropzone : DropzoneBox;
  const TableScroll = editorial ? ProductCatalogTableScroll : TableContainer;
  const controlSx = editorial ? undefined : { borderRadius: 2 };

  return (
    <BusinessWorkflow>
      {/* Header with back button & Download template */}
      <Box data-business-toolbar sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={onCancel} disabled={editorial && isBusy} sx={controlSx}>
          {t("business:back_to_catalog")}
        </Button>
        {editorial && <ProductCatalogHeading>{t("business:add_bulk_products")}</ProductCatalogHeading>}
        <Button
          variant="outlined"
          startIcon={<FileDownloadOutlinedIcon />}
          onClick={handleDownloadTemplate}
          sx={controlSx}
        >
          {t("business:download_template_btn")}
        </Button>
      </Box>

      {/* Instructions Alert Box */}
      <Alert severity="info" sx={controlSx}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
          {t("business:bulk_instructions_title")}
        </Typography>
        <Typography variant="body2" component="div">
          1. {t("business:bulk_instruction_1")}
          <br />
          2. {t("business:bulk_instruction_2")}
          <br />
          3. <strong>{t("business:bulk_instruction_3")}</strong>
        </Typography>
      </Alert>

      {creationUnknown && <Alert severity="warning">{t("product:bulk_create_unknown")}</Alert>}

      {/* Dropzone */}
      <input
        type="file"
        disabled={isBusy || creationUnknown}
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".csv,text/csv"
        style={{ display: "none" }}
      />
      <Dropzone
        {...(editorial ? {
          type: "button" as const, disabled: isBusy || creationUnknown,
          "data-dragging": isDragging, "aria-describedby": fileHelp,
        } : {})}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        sx={!editorial && isDragging ? {
            borderColor: "primary.main",
            borderStyle: "solid",
            backgroundColor: (theme) =>
              theme.palette.mode === "dark" ? "rgba(33, 150, 243, 0.08)" : "rgba(25, 118, 210, 0.06)",
        } : undefined}
        data-testid="csv-dropzone"
      >
        <CloudUploadOutlinedIcon sx={{ fontSize: 44, color: "primary.main", mb: 1 }} />
        <Typography variant="subtitle1" component={editorial ? "span" : "div"} sx={{ display: "block", fontWeight: 600 }}>
          {dropzoneText}
        </Typography>
        <Typography id={editorial ? fileHelp : undefined} variant="caption" color="text.secondary" aria-hidden={editorial || undefined}>
          {t("business:bulk_csv_format_hint")}
        </Typography>
      </Dropzone>

      {/* Provisional Table */}
      {rows.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box data-business-toolbar sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
            <Typography variant="h6" id={editorial ? tableHeading : undefined} component={editorial ? "h3" : "div"} sx={{ fontWeight: 600 }}>
              {t("business:provisional_table_title", { count: rows.length })}
            </Typography>

            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              {hasErrors && (
                <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                  {t("business:must_fix_errors_warning")}
                </Typography>
              )}
              <Button
                variant="contained"
                disabled={hasErrors || rows.length === 0 || isBusy || creationUnknown}
                onClick={handleSubmitAll}
                sx={controlSx}
                data-testid="submit-bulk-products"
              >
                {t("business:save_bulk_btn")}
              </Button>
            </Box>
          </Box>

          <TableScroll {...(editorial ? {
            tabIndex: 0, role: "region", "aria-labelledby": tableHeading,
          } : {
            component: Paper, sx: { borderRadius: 2, border: 1, borderColor: "divider" },
          })}>
            <Table size="small" aria-labelledby={editorial ? tableHeading : undefined}>
              <TableHead>
                <TableRow>
                  <TableCell width={50} align="center">{t("business:product_status")}</TableCell>
                  <TableCell>{t("business:product_code")}</TableCell>
                  <TableCell>{t("business:product_name")}</TableCell>
                  <TableCell>{t("business:product_alias")}</TableCell>
                  <TableCell>{t("product:measurement_unit")}</TableCell>
                  <TableCell align="right">{t("business:product_cost_price")}</TableCell>
                  <TableCell align="right">{t("business:product_sale_price")}</TableCell>
                  <TableCell align="right">{t("business:product_stock")}</TableCell>
                  <TableCell align="center">{t("business:provisional_table_type")}</TableCell>
                  <TableCell align="right">{t("core:actions")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow
                    key={row.draftId}
                    sx={{
                      backgroundColor: !row.isValid
                        ? (theme) => (theme.palette.mode === "dark" ? "rgba(244, 67, 54, 0.08)" : "rgba(244, 67, 54, 0.04)")
                        : undefined,
                    }}
                  >
                    <TableCell align="center">
                      {editorial ? (
                        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
                          {!row.isValid && <EditorialErrorDot aria-hidden="true" />}
                          <Typography component="span" variant="caption" color={row.isValid ? "text.secondary" : "error.main"}
                            data-testid={row.isValid ? "row-status-valid" : "row-status-error"}>
                            {row.isValid ? t("business:row_valid_tooltip") : t("business:row_error_tooltip", { errors: row.errors.join(", ") })}
                          </Typography>
                        </Box>
                      ) : row.isValid ? (
                        <Tooltip title={t("business:row_valid_tooltip")}>
                          <ValidBadge data-testid="row-status-valid" />
                        </Tooltip>
                      ) : (
                        <Tooltip title={t("business:row_error_tooltip", { errors: row.errors.join(", ") })}>
                          <ErrorBadge data-testid="row-status-error" />
                        </Tooltip>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{row.code || "-"}</TableCell>
                    <TableCell>{row.name || "-"}</TableCell>
                    <TableCell>{row.alias?.trim() || t(row.id && row.alias === undefined ? "business:pos.preserve_existing" : "business:no_info")}</TableCell>
                    <TableCell>{row.measurement_unit ? (isMeasurementUnit(row.measurement_unit) ? t(`product:units.${row.measurement_unit}`) : row.measurement_unit) : t(row.id ? "business:pos.preserve_existing" : "product:units.unit")}</TableCell>
                    <TableCell align="right">${row.cost_price.toLocaleString()}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>${row.sale_price.toLocaleString()}</TableCell>
                    <TableCell align="right">{row.id && (row.track_stock === undefined || (row.track_stock && row.stock === undefined))
                      ? t("business:pos.preserve_existing")
                      : formatStock({ track_stock: row.track_stock ?? true, stock: row.stock ?? 0 }, i18n.language)}</TableCell>
                    <TableCell align="center">
                      <Typography variant="caption" sx={{ fontWeight: 600, color: row.id ? "info.main" : "success.main" }}>
                        {row.id ? t("business:provisional_table_type_update") : t("business:provisional_table_type_new")}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title={t("business:edit_row_tooltip")}>
                        <IconButton size="small" disabled={isBusy || creationUnknown}
                          aria-label={editorial ? t("business:edit_row_tooltip") + " · " + row.name : undefined}
                          sx={editorial ? { width: 44, height: 44 } : undefined}
                          onClick={event => handleOpenEdit(idx, event.currentTarget)} data-testid={`edit-row-${idx}`}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t("business:remove_row_tooltip")}>
                        <IconButton size="small" color="error" disabled={isBusy || creationUnknown}
                          aria-label={editorial ? t("business:remove_row_tooltip") + " · " + row.name : undefined}
                          sx={editorial ? { width: 44, height: 44 } : undefined}
                          onClick={() => handleRemoveRow(idx)} data-testid={`delete-row-${idx}`}>
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        </Box>
      )}

      {/* Edit Provisional Row Dialog */}
      <BaseModal
        open={editingIndex !== null}
        onClose={() => setEditingIndex(null)}
        onExited={editorial ? () => {
          const target = rowEditTrigger.current;
          rowEditTrigger.current = null;
          if (target?.isConnected && !target.disabled && target.ownerDocument.activeElement === target.ownerDocument.body) {
            target.focus({ preventScroll: true });
          }
        } : undefined}
        title={t("business:edit_provisional_product")}
        size="md"
        actions={
          <ModalActionsContainer>
            <Button
              variant={editorial ? "outlined" : "contained"}
              color={editorial ? "inherit" : "error"}
              onClick={() => setEditingIndex(null)}
              sx={editorial ? undefined : { borderRadius: 2, px: 2.5 }}
            >
              {t("core:cancel")}
            </Button>
            <Button
              variant="contained"
              color="primary"
              disabled={isBusy || Boolean(editPricingError) || !validProductTaxRate(editTaxRate)}
              onClick={handleSaveEdit}
              sx={editorial ? undefined : { borderRadius: 2, px: 2.5 }}
            >
              {t("business:save_changes")}
            </Button>
          </ModalActionsContainer>
        }
      >
        <FormContainer
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveEdit();
          }}
        >
          {Boolean(editPricingError) && <Alert severity="error">{t("business:product_price_calculation_invalid")}</Alert>}
          {editorial && editErrors.length > 0 && <Alert severity="error">
            {t("business:row_error_tooltip", { errors: editErrors.join(", ") })}
          </Alert>}
          {/* is_active Switch at top, matching Core pattern */}
          <SwitchWrapper>
            <StyledFormControlLabel
              control={
                <StyledSwitch
                  checked={editFormData.is_active ?? true}
                  onChange={(e) =>
                    setEditFormData((prev) => ({ ...prev, is_active: e.target.checked }))
                  }
                  name="is_active"
                />
              }
              label={t("business:active_label")}
              labelPlacement="start"
            />
          </SwitchWrapper>

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <SelectSingleInput label={t("product:measurement_unit")} value={editFormData.measurement_unit ?? (editFormData.id ? null : "unit")}
                options={MEASUREMENT_UNITS.map(unit => ({ value: unit, label: t(`product:units.${unit}`) }))}
                onChange={value => setEditFormData(previous => ({ ...previous, measurement_unit: value ?? undefined }))} disabled={isBusy}
                helperText={editFormData.id && editFormData.measurement_unit === undefined ? t("business:pos.preserve_existing") : undefined} />
              <TextInput
                id="bulk-edit-code"
                name="code"
                label={t("business:product_code")}
                value={editFormData.code ?? ""}
                onChange={(e) =>
                  setEditFormData((prev) => ({ ...prev, code: e.target.value }))
                }
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextInput
                id="bulk-edit-name"
                name="name"
                label={t("business:product_name")}
                value={editFormData.name ?? ""}
                onChange={(e) =>
                  setEditFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                required
              />
            </Grid>

            <Grid size={12}><TextInput id="bulk-edit-alias" name="alias" label={t("business:product_alias")} disabled={isBusy}
              value={editFormData.alias ?? ""} helperText={t("business:product_alias_csv_help")}
              onChange={event => setEditFormData(previous => ({ ...previous, alias: event.target.value }))} /></Grid>

            {/* Row 2: Costo Base sin Impuesto, Impuesto % auxiliar, Costo Base con Impuestos */}
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextInput
                disabled={isBusy}
                id="bulk-edit-cost"
                name="cost_price"
                type="number"
                label={t("business:product_cost_price")}
                labelAdornment={<PriceDivisionAction mode="net" value={editFormData.cost_price ?? null} label={t("business:product_cost_price")} contextKey={`${businessId}:${editingIndex}`} disabled={isBusy} onApply={handleCostPriceChange} />}
                value={Number.isFinite(editFormData.cost_price) ? String(editFormData.cost_price) : ""}
                onChange={(e) => handleCostPriceChange(parseNumber(e.target.value))}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextInput
                disabled={isBusy}
                id="bulk-edit-tax-rate"
                name="tax_rate"
                type="number"
                label={t("business:product_tax_rate")}
                labelAdornment={<Box component="span" aria-hidden="true" sx={{ height: 44, width: 0 }} />}
                value={Number.isFinite(editTaxRate) ? String(editTaxRate) : ""}
                onChange={(e) => handleTaxRateChange(parseNumber(e.target.value))}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextInput
                disabled={isBusy}
                id="bulk-edit-cost-tax"
                name="cost_price_tax"
                type="number"
                label={t("business:product_cost_tax")}
                labelAdornment={<Box component="span" aria-hidden="true" sx={{ height: 44, width: 0 }} />}
                value={Number.isFinite(editFormData.cost_price_tax) ? String(editFormData.cost_price_tax) : ""}
                onChange={(e) => handleCostPriceTaxChange(parseNumber(e.target.value))}
              />
            </Grid>

            <Grid size={12}><PriceSuggestion key={editingIndex} costPriceTax={editFormData.cost_price_tax ?? null} disabled={isBusy || Boolean(editPricingError) || !validProductTaxRate(editTaxRate)} onApply={handleSalePriceChange} /></Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextInput
                disabled={isBusy}
                id="bulk-edit-sale"
                name="sale_price"
                type="number"
                label={t("business:product_sale_price")}
                labelAdornment={<PriceDivisionAction mode="sale" value={editFormData.sale_price ?? null} label={t("business:product_sale_price")} contextKey={`${businessId}:${editingIndex}`} disabled={isBusy} onApply={handleSalePriceChange} />}
                onBlur={() => { const rounded = roundSalePrice(editFormData.sale_price ?? Number.NaN); if (rounded !== null) handleSalePriceChange(rounded); }}
                value={Number.isFinite(editFormData.sale_price) ? String(editFormData.sale_price) : ""}
                onChange={(e) => handleSalePriceChange(parseNumber(e.target.value))}
                required
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <SelectSingleInput label={t("business:stock_tracking.track")}
                value={editFormData.track_stock === undefined ? (editFormData.id ? null : "true") : String(editFormData.track_stock)}
                options={[{ value: "true", label: t("business:pos.yes") }, { value: "false", label: t("business:pos.no") }]}
                onChange={value => {
                  if (value !== "true") setEditStock("");
                  setEditFormData(previous => ({ ...previous, track_stock: value === null ? undefined : value === "true" }));
                }}
                placeholder={editFormData.id ? t("business:pos.preserve_existing") : undefined}
                disabled={isBusy} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextInput name="stock" label={t("business:product_stock")} value={editStock} inputMode="decimal"
                onChange={event => setEditStock(event.target.value)} disabled={isBusy || editFormData.track_stock !== true}
                error={editFormData.track_stock === true && editStock.trim() !== "" && parseStockQuantity(editStock) === null}
                helperText={editFormData.track_stock === true && editStock.trim() !== "" && parseStockQuantity(editStock) === null
                  ? t("business:stock_tracking.invalid") : undefined} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextInput name="barcode" label={t("business:pos.barcode")} value={editFormData.barcode ?? ""}
                onChange={event => setEditFormData(previous => ({ ...previous, barcode: event.target.value || null }))} disabled={isBusy} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextInput name="offer_price" type="number" label={t("business:pos.alternate_price")} value={editFormData.offer_price == null ? "" : String(editFormData.offer_price)}
                onChange={event => setEditFormData(previous => ({ ...previous, offer_price: event.target.value === "" ? null : Number(event.target.value) }))} disabled={isBusy} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SwitchWrapper><StyledFormControlLabel labelPlacement="start" label={t("business:pos.use_alternate")}
                control={<StyledSwitch checked={editFormData.is_offer_enabled ?? false} disabled={isBusy}
                  onChange={event => setEditFormData(previous => ({ ...previous, is_offer_enabled: event.target.checked }))} />} /></SwitchWrapper>
            </Grid>
          </Grid>
        </FormContainer>
      </BaseModal>
    </BusinessWorkflow>
  );
};


export const ProductBulkImport: FC<Props> = (props) => <ProductBulkImportEditor key={props.businessId} {...props} />;

export default ProductBulkImport;
