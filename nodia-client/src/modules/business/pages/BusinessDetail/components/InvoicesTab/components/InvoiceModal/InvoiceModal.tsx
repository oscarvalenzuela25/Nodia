import dayjs from "dayjs";
import DateInput from "../../../../../../../../components/inputs/DateInput";
import type { FC, ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Grid,
  Typography,
} from "@mui/material";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";

import BaseModal from "../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import SelectSingleInput from "../../../../../../../../components/inputs/SelectSingleInput";
import type { SelectSingleInputProps } from "../../../../../../../../components/inputs/SelectSingleInput/types";
import type { InvoiceEntity, ProviderEntity } from "../../../../../../infrastructure/types";
import type { CashScope } from "../../../../../../infrastructure/cashTypes";
import { formatCashAmount, isCashCivilDate } from "../../../../../../infrastructure/cashValues";
import { isValidInvoiceAttachment } from "../../../../../../infrastructure/invoiceAttachment";
import {
  CashExpenseCategoryPicker,
  QuickCashCategoryForm,
  type CashCategoryOption,
} from "../../../../../../components/CashExpenseCategoryPicker";
import {
  invoiceSchema,
  MAX_INVOICE_TOTAL,
  toInvoiceFormData,
  type InvoiceFormData,
  type InvoiceFormSource,
  type InvoiceFormSubmitData,
} from "./invoiceCommands";
import InvoiceAttachmentPicker from "./InvoiceAttachmentPicker";
import {
  FormContainer,
  InvoiceSection,
  InvoiceSectionTitle,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
  ModalActionsContainer,
} from "./styles";

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: InvoiceFormSubmitData) => Promise<void>;
  initialData?: InvoiceFormSource | InvoiceEntity | null;
  providers?: ProviderEntity[];
  providerSearch?: Pick<SelectSingleInputProps, "onSearchChange" | "onLoadMore" | "hasMore" | "loadingOptions">;
  isSubmitting?: boolean;
  cash?: {
    scope: CashScope;
    feedback?: ReactNode;
    blocked?: boolean;
  };
}

export const InvoiceModal: FC<Props> = ({
  open,
  onClose,
  onSubmit,
  initialData,
  providers = [],
  providerSearch,
  isSubmitting = false,
  cash,
}) => {
  const { t, i18n } = useTranslation(["business", "core"]);
  const formId = useId();
  const pickerId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [validatingAttachment, setValidatingAttachment] = useState(false);
  const [invalidAttachment, setInvalidAttachment] = useState(false);
  const attachmentSelection = useRef(0);
  const [cashCategory, setCashCategory] = useState<CashCategoryOption | null>();
  const [quickOpen, setQuickOpen] = useState(false);
  const returnToPicker = useRef(false);
  const canUploadAttachment = !initialData;

  useEffect(() => () => { attachmentSelection.current += 1; }, []);

  // Prevent browser default behavior of opening dropped files in tab
  useEffect(() => {
    if (!open || !canUploadAttachment) return;
    const preventBrowserFileDrop = (e: globalThis.DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener("dragover", preventBrowserFileDrop);
    window.addEventListener("drop", preventBrowserFileDrop);
    return () => {
      window.removeEventListener("dragover", preventBrowserFileDrop);
      window.removeEventListener("drop", preventBrowserFileDrop);
    };
  }, [open, canUploadAttachment]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, defaultValues, dirtyFields },
  } = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: initialData ? toInvoiceFormData(initialData) : {
      code: "",
      provider_id: null,
      total_amount: 0,
      path_storage: "",
      issue_date: dayjs().format("YYYY-MM-DD"),
      notes: "",
      is_active: true,
    },
  });

  useEffect(() => {
    if (initialData) reset(toInvoiceFormData(initialData), { keepDirtyValues: true });
  }, [initialData, reset]);

  useEffect(() => {
    if (quickOpen || !returnToPicker.current) return;
    const frame = requestAnimationFrame(() => {
      returnToPicker.current = false;
      document.getElementById(pickerId)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [pickerId, quickOpen]);

  const [amount, issueDate, providerId] = useWatch({ control, name: ["total_amount", "issue_date", "provider_id"] });
  const currentCategory = initialData?.cash_expense?.category ?? null;
  const category = cashCategory === undefined ? currentCategory : cashCategory;
  const invalidAmount = Boolean(category) && !(amount > 0 && Number.isInteger(amount) && amount <= MAX_INVOICE_TOTAL);
  const invalidDate = Boolean(category) && !isCashCivilDate(issueDate);
  const invalidCategory = Boolean(category && !category.is_active && category.id !== currentCategory?.id);
  const changesExpense = category?.id !== currentCategory?.id ||
    Boolean(category && (amount !== defaultValues?.total_amount || issueDate !== defaultValues?.issue_date));
  const cashEffect = changesExpense && (category && !invalidAmount && !invalidDate && !invalidCategory
    ? t(currentCategory ? "business:cash.invoice_effect_update" : "business:cash.invoice_effect_activate", {
        amount: formatCashAmount(String(amount), i18n.language),
        date: issueDate,
        category: category.name,
      })
    : !category && currentCategory && t("business:cash.invoice_effect_withdraw"));
  const locked = isSubmitting || Boolean(cash?.blocked);
  // Subscribing dirtyFields lets RHF keep the user's modified values when the
  // base version is replaced after an explicit review.
  const keepProviderChoice = dirtyFields.provider_id && providerId !== initialData?.provider?.id;
  const [providerChoice, setProviderChoice] = useState<{ id: string; name: string }>();

  const providerOptions = useMemo(() => {
    const selected = keepProviderChoice && providerChoice?.id === providerId ? providerChoice : initialData?.provider;
    const items = selected && !providers.some((provider) => provider.id === selected.id) ? [selected, ...providers] : providers;
    return items.map((p) => ({
      value: p.id,
      label: p.name,
    }));
  }, [providers, initialData?.provider, keepProviderChoice, providerChoice, providerId]);

  const handleFileSelection = async (selected: File) => {
    if (isSubmitting) return;
    const selection = ++attachmentSelection.current;
    setValidatingAttachment(true);
    setInvalidAttachment(false);
    const valid = await isValidInvoiceAttachment(selected).catch(() => false);
    if (selection !== attachmentSelection.current) return;
    setValidatingAttachment(false);
    setInvalidAttachment(!valid);
    if (valid) setFile(selected);
  };

  const handleRemoveFile = () => {
    attachmentSelection.current += 1;
    setFile(null);
    setInvalidAttachment(false);
    setValidatingAttachment(false);
  };

  const getFileIcon = (fileName: string) => {
    const lower = fileName.toLowerCase();
    if (lower.endsWith(".pdf")) {
      return <PictureAsPdfOutlinedIcon color="error" />;
    }
    if (/\.(png|jpg|jpeg|webp)$/.test(lower)) {
      return <ImageOutlinedIcon color="primary" />;
    }
    return <DescriptionOutlinedIcon color="action" />;
  };

  const modalActions = (
    <ModalActionsContainer>
      <Button
        variant="outlined"
        onClick={onClose}
        disabled={isSubmitting}
      >
        {t("business:cancel")}
      </Button>
      <Button
        variant="contained"
        color="primary"
        type="submit"
        form={formId}
        disabled={locked || validatingAttachment || invalidAmount || invalidDate || invalidCategory}
        data-testid="save-invoice-btn"
      >
        {t("business:save")}
      </Button>
    </ModalActionsContainer>
  );

  const onFormSubmit = async (data: InvoiceFormData) => {
    if (locked || validatingAttachment || invalidAmount || invalidDate || invalidCategory) return;
    await onSubmit({
      ...data,
      file,
      ...(cashCategory === undefined ? {} : { cashCategory }),
    });
  };

  const closeQuickCategory = () => {
    returnToPicker.current = true;
    setQuickOpen(false);
  };

  if (cash && quickOpen) {
    return (
      <QuickCashCategoryForm
        scope={cash.scope}
        onCreated={(created) => {
          setCashCategory(created);
          closeQuickCategory();
        }}
        onCancel={closeQuickCategory}
      >
        {({ content, actions, locked, onClose }) => (
          <BaseModal
            open={open}
            title={t("business:cash.category_add")}
            onClose={onClose}
            actions={actions}
            showCloseButton={!locked}
            disableEscapeKeyDown={locked}
          >
            {content}
          </BaseModal>
        )}
      </QuickCashCategoryForm>
    );
  }

  return (
    <BaseModal
      open={open}
      onClose={onClose}
      title={
        initialData
          ? t("business:edit_invoice_modal_title")
          : t("business:new_invoice_modal_title")
      }
      size="sm"
      actions={modalActions}
      disableEscapeKeyDown={isSubmitting}
      showCloseButton={!isSubmitting}
    >
      <FormContainer
        id={formId}
        noValidate
        onSubmit={handleSubmit(onFormSubmit)}
      >
        {cash?.feedback}

        <InvoiceSection>
          <InvoiceSectionTitle>{t("business:invoice_editor_identity")}</InvoiceSectionTitle>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="code"
                control={control}
                render={({ field }) => (
                  <TextInput
                    id="invoice-code"
                    name={field.name}
                    label={t("business:invoice_code")}
                    placeholder="FAC-2026-001"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={!!errors.code}
                    helperText={errors.code?.message ? t(errors.code.message) : t("business:invoice_code_optional_helper")}
                    disabled={isSubmitting}
                    data-testid="invoice-code-input"
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="provider_id"
                control={control}
                render={({ field }) => (
                  <SelectSingleInput
                    id="invoice-provider"
                    label={t("business:invoice_provider")}
                    {...providerSearch}
                    options={providerOptions}
                    value={field.value || null}
                    onChange={(val) => {
                      const option = providerOptions.find((item) => item.value === val);
                      setProviderChoice(option ? { id: option.value, name: option.label } : undefined);
                      field.onChange(val || null);
                    }}
                    placeholder={t("business:select_provider_optional")}
                    disabled={isSubmitting}
                    clearable
                    data-testid="invoice-provider-select"
                  />
                )}
              />
            </Grid>
          </Grid>
        </InvoiceSection>

        <InvoiceSection>
          <InvoiceSectionTitle>{t("business:invoice_editor_amount")}</InvoiceSectionTitle>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="total_amount"
                control={control}
                render={({ field }) => (
                  <TextInput
                    id="invoice-total-amount"
                    name={field.name}
                    type="number"
                    label={t("business:invoice_total")}
                    value={Number.isNaN(field.value) ? "" : String(field.value)}
                    onChange={(e) => field.onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
                    onBlur={field.onBlur}
                    error={!!errors.total_amount || invalidAmount}
                    helperText={invalidAmount ? t("business:cash_invoice_invalid_amount") : errors.total_amount?.message && t(errors.total_amount.message)}
                    required
                    disabled={isSubmitting}
                    data-testid="invoice-total-amount-input"
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="issue_date"
                control={control}
                render={({ field }) => (
                  <DateInput
                    id="invoice-issue-date"
                    name={field.name}
                    label={t("business:invoice_issue_date")}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSubmitting}
                    required={Boolean(category)}
                    error={invalidDate}
                    helperText={invalidDate ? t("business:cash_invoice_invalid_date") : undefined}
                    data-testid="invoice-issue-date-input"
                  />
                )}
              />
            </Grid>

            {cash && (
              <Grid size={{ xs: 12 }}>
                <CashExpenseCategoryPicker
                  id={pickerId}
                  scope={cash.scope}
                  selected={category}
                  onChange={setCashCategory}
                  onQuickCreate={() => setQuickOpen(true)}
                  disabled={isSubmitting}
                  error={invalidCategory}
                  helperText={invalidCategory ? t("business:cash_category_inactive") : undefined}
                />
                {((currentCategory && initialData) || cashEffect) && (
                  <Alert severity="info" role="status" sx={{ mt: 1 }}>
                    {currentCategory && initialData && (
                      <Typography variant="body2">
                        {t("business:cash.invoice_current_effect", {
                          amount: formatCashAmount(String(initialData.total_amount), i18n.language),
                          date: defaultValues?.issue_date || "—",
                          category: currentCategory.name,
                        })}
                      </Typography>
                    )}
                    {cashEffect && <Typography variant="body2">{cashEffect}</Typography>}
                  </Alert>
                )}
              </Grid>
            )}
          </Grid>
        </InvoiceSection>

        {(initialData?.path_storage || canUploadAttachment || !cash?.scope.local) && (
          <InvoiceSection>
            <InvoiceSectionTitle>{t("business:invoice_file_label")}</InvoiceSectionTitle>
            {initialData?.path_storage && (
              <Box data-testid="invoice-existing-file" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                {getFileIcon(initialData.path_storage)}
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                    {initialData.path_storage.split("/").pop() || initialData.path_storage}
                  </Typography>
                  {!dirtyFields.path_storage && (
                    <Typography variant="caption" color="text.secondary">
                      {t("business:cash.invoice_attachment_edit_hint")}
                    </Typography>
                  )}
                </Box>
              </Box>
            )}
            {canUploadAttachment && (
              <InvoiceAttachmentPicker
                file={file}
                onSelect={(selected) => { void handleFileSelection(selected); }}
                onRemove={handleRemoveFile}
                disabled={isSubmitting}
                validating={validatingAttachment}
                invalid={invalidAttachment}
              />
            )}
            {!cash?.scope.local && <Box>
              <Controller
                name="path_storage"
                control={control}
                render={({ field }) => (
                  <TextInput
                    id="invoice-path-storage"
                    name={field.name}
                    label={t("business:invoice_path")}
                    placeholder="https://storage.nodia.app/invoices/fac-001.pdf"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={!!errors.path_storage}
                    helperText={errors.path_storage?.message}
                    disabled={isSubmitting}
                    data-testid="invoice-path-input"
                  />
                )}
              />
            </Box>}
          </InvoiceSection>
        )}

        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <Controller
              name="notes"
              control={control}
              render={({ field }) => (
                <TextInput
                  id="invoice-notes"
                  name={field.name}
                  label={t("business:invoice_notes")}
                  placeholder={t("business:invoice_notes_placeholder")}
                  multiline
                  rows={2}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isSubmitting}
                  data-testid="invoice-notes-input"
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <SwitchWrapper>
              <Controller
                name="is_active"
                control={control}
                render={({ field }) => (
                  <StyledFormControlLabel
                    control={
                      <StyledSwitch
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                        name="is_active"
                        disabled={isSubmitting}
                        data-testid="invoice-active-switch"
                      />
                    }
                    label={t("business:active_label")}
                    labelPlacement="start"
                  />
                )}
              />
            </SwitchWrapper>
          </Grid>
        </Grid>
      </FormContainer>
    </BaseModal>
  );
};

export default InvoiceModal;
