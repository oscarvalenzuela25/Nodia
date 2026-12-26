import { sileo } from 'sileo';
import type { FC, ChangeEvent, DragEvent } from "react";
import { useState, useMemo, useRef, useEffect, useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Chip,
  Checkbox,
  FormControlLabel,
  Grid,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import BaseModal from "../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import {
  FormContainer,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
  ModalActionsContainer,
  ProviderEditorHeading,
  ProviderEditorSection,
} from "../ProviderModal/styles";
import {
  useImportProviders,
} from "../../../../../../infrastructure/useServices";
import { ImportHeading, ImportWorkflow, ProviderFilePicker, ProviderImportScroll } from "./styles";
import {
  type ProvisionalProviderRow,
  validateRow,
  parseCSV,
  generateTemplateCSV,
  buildImportPayload,
  downloadCSVFile,
} from "./helpers";

interface Props {
  businessId: string;
  onCancel: () => void;
  onSuccess: () => void;
}

type DraftRow = ProvisionalProviderRow & { draftId: number };

export const ProviderBulkImport: FC<Props> = ({
  businessId,
  onCancel,
  onSuccess,
}) => {
  const { t, i18n } = useTranslation(["business", "core"]);
  const reviewId = useId();
  const fileHelpId = useId();
  const editFormId = useId();
  const instructionId = useId();
  const importTitle = useRef<HTMLHeadingElement>(null);
  const reviewTitle = useRef<HTMLHeadingElement>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileButton = useRef<HTMLButtonElement>(null);
  const restorePickerFocus = useRef(false);
  const editTrigger = useRef<HTMLButtonElement | null>(null);
  const editButtons = useRef(new Map<number, HTMLButtonElement>());

  const [rows, setRows] = useState<DraftRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<ProvisionalProviderRow>>({});

  const [fileError, setFileError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const readGeneration = useRef(0);
  const rowSequence = useRef(0);
  useEffect(() => () => { readGeneration.current++; }, []);
  useEffect(() => { importTitle.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const picker = fileButton.current;
    if (isReading || !restorePickerFocus.current || !picker) return;
    restorePickerFocus.current = false;
    const { activeElement, body } = picker.ownerDocument;
    if (activeElement === body || activeElement === picker) {
      (fileError ? picker : reviewTitle.current)?.focus();
    }
  }, [fileError, isReading]);

  // Prevent browser default behavior of opening dropped files in tab
  useEffect(() => {
    const preventBrowserFileDrop = (e: globalThis.DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", preventBrowserFileDrop);
    window.addEventListener("drop", preventBrowserFileDrop);
    return () => {
      window.removeEventListener("dragover", preventBrowserFileDrop);
      window.removeEventListener("drop", preventBrowserFileDrop);
    };
  }, []);

  const importMutation = useImportProviders();
  const isBusy = importMutation.isPending || isReading;

  const hasErrors = useMemo(() => Boolean(fileError) || rows.some((r) => !r.isValid), [rows, fileError]);

  const handleDownloadTemplate = () => {
    const csvContent = generateTemplateCSV(i18n.language);
    const filename = i18n.language?.startsWith("en")
      ? "provider_template_nodia.csv"
      : "plantilla_proveedores_nodia.csv";
    downloadCSVFile(csvContent, filename);
    sileo.success({ title: t('business:download_success_title') });
  };

  const processFile = (file: File) => {
    if (importMutation.isPending) return;
    const generation = ++readGeneration.current;
    setFileError(null);
    if (file.size > 2 * 1024 * 1024) {
      setFileError('business:provider_csv_size_error');
      sileo.error({ title: t('business:provider_csv_size_error') });
      return;
    }
    setFileName(file.name);
    setIsReading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      if (generation !== readGeneration.current) return;
      try {
        const parsedRows = parseCSV(String(event.target?.result ?? ''));
        if (!parsedRows.length) throw new Error('business:provider_csv_empty_error');
        setRows(parsedRows.map(row => ({ ...row, draftId: ++rowSequence.current })));
      } catch (error) {
        const key = error instanceof Error && error.message.startsWith('business:') ? error.message : 'business:provider_csv_format_error';
        setRows([]); setFileError(key); sileo.error({ title: t(key) });
      } finally { setIsReading(false); }
    };
    reader.onerror = () => {
      if (generation !== readGeneration.current) return;
      setIsReading(false); setFileError('business:provider_csv_format_error');
      sileo.error({ title: t('business:provider_csv_format_error') });
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    processFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) {
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isBusy) {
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
    if (isBusy) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      restorePickerFocus.current = false;
      processFile(dropped);
    }
  };

  const handleRemoveRow = (index: number) => {
    const neighbor = rows[index + 1] ?? rows[index - 1];
    const destination = neighbor && editButtons.current.get(neighbor.draftId);
    (destination || fileButton.current)?.focus();
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleOpenEdit = (index: number, trigger: HTMLButtonElement) => {
    const row = rows[index];
    editTrigger.current = trigger;
    setEditingIndex(index);
    setEditFormData({
      ...row,
      code: { ...row.code },
      cost_price: { ...row.cost_price },
      cost_price_tax: { ...row.cost_price_tax },
      packages: { ...row.packages },
      units_per_package: { ...row.units_per_package },
    });
  };

  const handleSaveEdit = () => {
    if (editingIndex === null) return;

    const { errors, isValid } = validateRow(editFormData);
    const updatedRow: DraftRow = {
      ...rows[editingIndex],
      ...editFormData,
      name: (editFormData.name ?? "").trim(),
      tax: Number(editFormData.tax ?? 19),
      is_active: editFormData.is_active ?? true,
      code: editFormData.code ?? { value: "", instructions: "" },
      cost_price: editFormData.cost_price ?? { value: "", instructions: "" },
      cost_price_tax: editFormData.cost_price_tax ?? { value: "", instructions: "" },
      packages: editFormData.packages ?? { value: "", instructions: "" },
      units_per_package: editFormData.units_per_package ?? { value: "", instructions: "" },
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
    if (rows.length === 0 || hasErrors || isBusy) return;

    try {
      await importMutation.mutateAsync(buildImportPayload(rows, businessId));
      onSuccess();
    } catch { /* Keep the draft; the mutation hook owns HTTP feedback. */ }
  };

  return (
    <ImportWorkflow>
      <Box component="header">
        <Button startIcon={<ArrowBackIcon />} onClick={onCancel} disabled={isBusy}>
          {t("business:back_to_providers")}
        </Button>
        <ImportHeading variant="h2" ref={importTitle} tabIndex={-1} sx={{ my: 1 }}>
          {t("business:provider_bulk_import_title")}
        </ImportHeading>
        <Typography variant="body2" color="text.secondary">
          {t("business:provider_bulk_import_subtitle")}
        </Typography>
      </Box>

      <Box sx={{ display: "grid", gap: 1 }}>
        <Box
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            disabled={isBusy}
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv,text/csv"
            hidden
          />
          <ProviderFilePicker
            type="button"
            variant="outlined"
            fullWidth
            ref={fileButton}
            disabled={isBusy}
            aria-label={t("business:dropzone_prompt")}
            aria-describedby={fileHelpId}
            onClick={event => {
              restorePickerFocus.current = event.currentTarget === event.currentTarget.ownerDocument.activeElement;
              fileInputRef.current?.click();
            }}
            sx={{ bgcolor: isDragging ? "action.hover" : undefined }}
          >
            <CloudUploadOutlinedIcon fontSize="small" />
            <Box component="span">
              {fileName ? t("business:dropzone_selected", { filename: fileName }) : t("business:dropzone_prompt")}
            </Box>
          </ProviderFilePicker>
        </Box>
        <Typography id={fileHelpId} variant="body2" color="text.secondary">
          {t("business:bulk_csv_format_hint")}
        </Typography>
        {fileError && <Alert severity="error">{t(fileError)}</Alert>}
      </Box>

      <ProviderEditorSection aria-labelledby={instructionId}>
        <Box data-business-toolbar sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
          <ProviderEditorHeading id={instructionId} variant="h3">
            {t("business:bulk_instructions_title")}
          </ProviderEditorHeading>
          <Button
            variant="outlined"
            startIcon={<FileDownloadOutlinedIcon />}
            onClick={handleDownloadTemplate}
            disabled={isBusy}
          >
            {t("business:download_template_btn")}
          </Button>
        </Box>
        <Box component="ol" sx={{ m: 0, pl: 3, typography: "body2", "& li + li": { mt: 0.5 } }}>
          <li>{t("business:provider_bulk_instruction_1")}</li>
          <li>{t("business:provider_bulk_instruction_2")}</li>
          <li>{t("business:provider_bulk_instruction_3")}</li>
        </Box>
        <Box component="details" sx={{ typography: "body2", "& summary": { cursor: "pointer", fontWeight: 600, paddingBlock: 1.5 } }}>
          <summary>{t("business:provider_csv_contacts_label")}</summary>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {t("business:provider_csv_contacts_help")}
          </Typography>
        </Box>
      </ProviderEditorSection>

      {/* Provisional Table */}
      {rows.length > 0 && (
        <ProviderEditorSection>
          <Box data-business-toolbar
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 2,
            }}
          >
            <ProviderEditorHeading id={reviewId} variant="h3" ref={reviewTitle} tabIndex={-1}>
              {t("business:provider_provisional_table_title", {
                count: rows.length,
              })}
            </ProviderEditorHeading>
            <Button
              variant="contained"
              onClick={handleSubmitAll}
              disabled={hasErrors || isBusy}
              loading={isBusy}
            >
              {t("business:save_bulk_providers_btn")}
            </Button>
          </Box>

          {importMutation.isError && <Alert severity="error">{t("business:provider_csv_import_error")}</Alert>}
          <ProviderImportScroll role="region" aria-labelledby={reviewId} tabIndex={0}>
            <Table stickyHeader sx={{ minWidth: 1400, '& th': { whiteSpace: 'nowrap' }, '& td': { overflowWrap: 'normal' } }}>
              <TableHead>
                <TableRow>
                  <TableCell width={165}>{t("business:product_status")}</TableCell>
                  <TableCell>{t("business:provider_name")}</TableCell>
                  <TableCell width={100}>
                    {t("business:provisional_table_type")}
                  </TableCell>
                  <TableCell>{t('business:provider_csv_contacts_label')}</TableCell>
                  <TableCell align="center" width={110}>
                    {t("business:provider_tax")}
                  </TableCell>
                  <TableCell>{t("business:provider_col_code")}</TableCell>
                  <TableCell>
                    {t("business:provider_col_cost_price")}
                  </TableCell>
                  <TableCell>
                    {t("business:provider_col_cost_price_tax")}
                  </TableCell>
                  <TableCell>
                    {t("business:provider_col_packages")}
                  </TableCell>
                  <TableCell>
                    {t("business:provider_col_units_per_package")}
                  </TableCell>
                  <TableCell align="center" width={100}>{t("business:active_label")}</TableCell>
                  <TableCell align="right" width={90}>
                    {t("core:actions")}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow
                    key={row.draftId}
                    hover
                  >
                    <TableCell sx={{ fontWeight: 600, color: row.isValid ? "success.main" : "error.main" }}>
                      {row.isValid ? t("business:row_valid_tooltip") : t("business:row_error_tooltip", {
                        errors: row.errors.map(error => t(error)).join(", "),
                      })}
                    </TableCell>

                    <TableCell sx={{ fontWeight: 600, minWidth: 140 }}>{row.name}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          row.id
                            ? t("business:provisional_table_type_update")
                            : t('business:provider_csv_type_upsert')
                        }
                        color={row.id ? "secondary" : "primary"}
                        variant="outlined"
                      />
                    </TableCell>

                    <TableCell sx={{ maxWidth: 260, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.contactsJson || t('business:provider_csv_contacts_unchanged')}</TableCell>

                    {/* Tax */}
                    <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                      {Number.isFinite(row.tax) ? `${row.tax}%` : "—"}
                    </TableCell>

                    {/* Code mapping */}
                    <TableCell sx={{ fontSize: "0.85rem" }}>
                      {row.code.value || "-"}
                    </TableCell>

                    {/* Cost price mapping */}
                    <TableCell sx={{ fontSize: "0.85rem" }}>
                      {row.cost_price.value || "-"}
                    </TableCell>

                    {/* Cost price tax mapping */}
                    <TableCell sx={{ fontSize: "0.85rem" }}>
                      {row.cost_price_tax.value || "-"}
                    </TableCell>

                    {/* Packages mapping */}
                    <TableCell sx={{ fontSize: "0.85rem" }}>
                      {row.packages.value || "-"}
                    </TableCell>

                    {/* Units per package mapping */}
                    <TableCell sx={{ fontSize: "0.85rem" }}>
                      {row.units_per_package.value || "-"}
                    </TableCell>

                    {/* Status */}
                    <TableCell align="center">
                      <Chip
                        size="small"
                        label={
                          row.is_active
                            ? t("business:status_active")
                            : t("business:status_inactive")
                        }
                        color={row.is_active ? "success" : "default"}
                      />
                    </TableCell>

                    {/* Actions */}
                    <TableCell align="right" sx={{ whiteSpace: "nowrap", px: 1 }}>
                      <Tooltip title={t("business:edit_row_tooltip")}>
                        <IconButton
                          size="small"
                          aria-label={t("business:edit_row_tooltip")}
                          ref={button => {
                            if (button) editButtons.current.set(row.draftId, button);
                            else editButtons.current.delete(row.draftId);
                          }}
                          onClick={event => handleOpenEdit(idx, event.currentTarget)}
                          disabled={isBusy}
                          sx={{ width: 44, height: 44 }}
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t("business:remove_row_tooltip")}>
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={t("business:remove_row_tooltip")}
                          onClick={() => handleRemoveRow(idx)}
                          disabled={isBusy}
                          sx={{ width: 44, height: 44 }}
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ProviderImportScroll>
        </ProviderEditorSection>
      )}

      {/* Edit Provisional Provider Modal */}
      <BaseModal
        open={editingIndex !== null}
        onClose={() => setEditingIndex(null)}
        onExited={() => {
          const trigger = editTrigger.current;
          editTrigger.current = null;
          if (trigger?.isConnected) trigger.focus();
        }}
        title={t("business:edit_provisional_provider")}
        size="md"
        actions={
          <ModalActionsContainer>
            <Button
              variant="contained"
              type="submit"
              form={editFormId}
            >
              {t("business:save_changes")}
            </Button>
            <Button variant="outlined" onClick={() => setEditingIndex(null)}>
              {t("core:cancel")}
            </Button>
          </ModalActionsContainer>
        }
      >
        <FormContainer id={editFormId} noValidate onSubmit={(e) => { e.preventDefault(); handleSaveEdit(); }}>
          <TextInput
            label={t("business:provider_name")}
            value={editFormData.name ?? ""}
            onChange={(e) =>
              setEditFormData((prev) => ({ ...prev, name: e.target.value }))
            }
            required
            autoFocus
          />

          <TextInput
            label={t("business:provider_tax")}
            type="number"
            inputMode="numeric"
            value={Number.isNaN(editFormData.tax) ? "" : String(editFormData.tax ?? 19)}
            onChange={(e) =>
              setEditFormData((prev) => ({
                ...prev,
                tax: e.target.value === "" ? Number.NaN : Number(e.target.value),
              }))
            }
          />

          <TextInput label={t('business:provider_csv_contacts_label')} multiline minRows={4}
            value={editFormData.contactsJson ?? ''}
            onChange={(event) => setEditFormData((previous) => ({ ...previous, contactsJson: event.target.value }))}
            helperText={t('business:provider_csv_contacts_help')} />

          <SwitchWrapper>
            <StyledFormControlLabel
              control={
                <StyledSwitch
                  checked={editFormData.is_active ?? true}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      is_active: e.target.checked,
                    }))
                  }
                />
              }
              label={t('business:status_active')}
              labelPlacement="start"
            />
          </SwitchWrapper>

          <Box>
            <FormControlLabel control={<Checkbox checked={editFormData.use_ocr === true} onChange={(_, checked) => setEditFormData(previous => ({ ...previous, use_ocr: checked }))} />}
              label={t("business:provider_use_ocr_label")} sx={{ m: 0, minHeight: 44 }} />
            <Typography variant="body2" color="text.secondary">{t("business:provider_use_ocr_help")}</Typography>
          </Box>

          {editFormData.use_ocr === true && <ProviderEditorSection>
            <ProviderEditorHeading variant="h3">
              {t("business:invoice_columns_mapping_title")}
            </ProviderEditorHeading>

            <Grid container spacing={2}>
              {/* Code */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_code_label")}
                  value={editFormData.code?.value ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      code: {
                        value: e.target.value,
                        instructions: prev.code?.instructions ?? "",
                      },
                    }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_instructions_label")}
                  value={editFormData.code?.instructions ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      code: {
                        value: prev.code?.value ?? "",
                        instructions: e.target.value,
                      },
                    }))
                  }
                />
              </Grid>

              {/* Cost price */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_cost_price_label")}
                  value={editFormData.cost_price?.value ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      cost_price: {
                        value: e.target.value,
                        instructions: prev.cost_price?.instructions ?? "",
                      },
                    }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_instructions_label")}
                  value={editFormData.cost_price?.instructions ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      cost_price: {
                        value: prev.cost_price?.value ?? "",
                        instructions: e.target.value,
                      },
                    }))
                  }
                />
              </Grid>

              {/* Cost price tax */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_cost_price_tax_label")}
                  value={editFormData.cost_price_tax?.value ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      cost_price_tax: {
                        value: e.target.value,
                        instructions: prev.cost_price_tax?.instructions ?? "",
                      },
                    }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_instructions_label")}
                  value={editFormData.cost_price_tax?.instructions ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      cost_price_tax: {
                        value: prev.cost_price_tax?.value ?? "",
                        instructions: e.target.value,
                      },
                    }))
                  }
                />
              </Grid>

              {/* Packages */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_packages_label")}
                  value={editFormData.packages?.value ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      packages: {
                        value: e.target.value,
                        instructions: prev.packages?.instructions ?? "",
                      },
                    }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_instructions_label")}
                  value={editFormData.packages?.instructions ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      packages: {
                        value: prev.packages?.value ?? "",
                        instructions: e.target.value,
                      },
                    }))
                  }
                />
              </Grid>

              {/* Units per package */}
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_units_per_package_label")}
                  value={editFormData.units_per_package?.value ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      units_per_package: {
                        value: e.target.value,
                        instructions: prev.units_per_package?.instructions ?? "",
                      },
                    }))
                  }
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextInput
                  label={t("business:mapping_field_instructions_label")}
                  value={editFormData.units_per_package?.instructions ?? ""}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      units_per_package: {
                        value: prev.units_per_package?.value ?? "",
                        instructions: e.target.value,
                      },
                    }))
                  }
                />
              </Grid>
          </Grid></ProviderEditorSection>}
        </FormContainer>
      </BaseModal>
    </ImportWorkflow>
  );
};
