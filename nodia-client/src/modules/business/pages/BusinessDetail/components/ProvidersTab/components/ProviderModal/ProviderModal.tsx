import type { FC, ChangeEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  Tooltip,
  Typography,
} from "@mui/material";
import HelpOutlineOutlinedIcon from "@mui/icons-material/HelpOutlineOutlined";

import BaseModal from "../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import TimeInput from "../../../../../../../../components/inputs/TimeInput";
import type { ProviderEntity } from "../../../../../../infrastructure/types";
import {
  FormContainer,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
  ModalActionsContainer,
  ProviderEditorFields,
  ProviderEditorSection,
  ProviderEditorHeading,
} from "./styles";

const fieldMappingSchema = z.object({
  value: z.string(),
  instructions: z.string(),
});

const providerSchema = z.object({
  name: z.string().trim().min(2, "business:provider_name_min"),
  tax: z
    .number({ message: "business:provider_tax_required" })
    .int("business:provider_tax_integer")
    .min(0, "business:provider_tax_min")
    .max(100, "business:provider_tax_max"),
  visit_alarm_time: z.string().regex(
    /^(?:(?:[01]\d|2[0-3]):[0-5]\d)?$/,
    "business:provider_visit_alarm_time_invalid",
  ),
  code: fieldMappingSchema,
  cost_price: fieldMappingSchema,
  cost_price_tax: fieldMappingSchema,
  packages: fieldMappingSchema,
  units_per_package: fieldMappingSchema,
  use_ocr: z.boolean(),
  is_active: z.boolean(),
});

export type ProviderFormValues = z.infer<typeof providerSchema>;

export interface ProviderFormData {
  name: string;
  tax: number;
  visit_alarm_time?: string | null;
  fields: Record<string, unknown>;
  use_ocr: boolean;
  is_active: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: ProviderFormData) => Promise<void>;
  initialData?: ProviderEntity | null;
  isSubmitting?: boolean;
  demo?: boolean;
}

const defaultFieldMapping = { value: "", instructions: "" };

const extractField = (
  raw: unknown
): { value: string; instructions: string } => {
  if (!raw) return { value: "", instructions: "" };
  if (typeof raw === "string") return { value: raw, instructions: "" };
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    return {
      value: typeof obj.value === "string" ? obj.value : "",
      instructions:
        typeof obj.instructions === "string" ? obj.instructions : "",
    };
  }
  return { value: "", instructions: "" };
};

export const ProviderModal: FC<Props> = ({
  open,
  onClose,
  onSubmit,
  initialData,
  isSubmitting = false,
  demo = false,
}) => {
  const { t } = useTranslation(["business", "core"]);
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const mappingTitle = useId();
  const [taxHelpOpen, setTaxHelpOpen] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting: isFormSubmitting },
  } = useForm<ProviderFormValues>({
    resolver: zodResolver(providerSchema),
    defaultValues: {
      name: "",
      tax: 19,
      visit_alarm_time: "",
      code: defaultFieldMapping,
      cost_price: defaultFieldMapping,
      cost_price_tax: defaultFieldMapping,
      packages: defaultFieldMapping,
      units_per_package: defaultFieldMapping,
      use_ocr: false,
      is_active: true,
    },
  });
  const pending = isSubmitting || isFormSubmitting;
  const handleClose = () => {
    setTaxHelpOpen(false);
    onClose();
  };

  const useOcr = useWatch({ control, name: "use_ocr" });

  // Watch field values to conditionally display instructions inputs
  const codeValue = useWatch({ control, name: "code.value" });
  const costPriceValue = useWatch({ control, name: "cost_price.value" });
  const costPriceTaxValue = useWatch({ control, name: "cost_price_tax.value" });
  const packagesValue = useWatch({ control, name: "packages.value" });
  const unitsPerPackageValue = useWatch({ control, name: "units_per_package.value" });

  useEffect(() => {
    if (initialData) {
      const rawFields = (initialData.fields as Record<string, unknown>) || {};
      reset({
        name: initialData.name,
        tax:
          initialData.tax !== undefined && initialData.tax !== null
            ? Number(initialData.tax)
            : 19,
        visit_alarm_time: initialData.visit_alarm_time ?? "",
        code: extractField(rawFields.code),
        cost_price: extractField(rawFields.cost_price),
        cost_price_tax: extractField(rawFields.cost_price_tax),
        packages: extractField(rawFields.packages),
        units_per_package: extractField(rawFields.units_per_package),
        use_ocr: initialData.use_ocr === true,
        is_active: initialData.is_active,
      });
    } else {
      reset({
        name: "",
        tax: 19,
        visit_alarm_time: "",
        code: defaultFieldMapping,
        cost_price: defaultFieldMapping,
        cost_price_tax: defaultFieldMapping,
        packages: defaultFieldMapping,
        units_per_package: defaultFieldMapping,
        use_ocr: false,
        is_active: true,
      });
    }
  }, [initialData, reset]);

  const onFormSubmit = async (data: ProviderFormValues) => {
    const fieldsRecord: Record<string, unknown> = { ...(initialData?.fields ?? {}) };
    const mappingKeys = [
      "code",
      "cost_price",
      "cost_price_tax",
      "packages",
      "units_per_package",
    ] as const;

    for (const key of mappingKeys) {
      const item = data[key];
      const val = item?.value?.trim();
      if (val) {
        fieldsRecord[key] = {
          value: val,
          instructions: item?.instructions?.trim() || "",
        };
      } else {
        delete fieldsRecord[key];
      }
    }

    await onSubmit({
      name: data.name.trim(),
      tax: Number(data.tax),
      ...(data.visit_alarm_time !== (initialData?.visit_alarm_time ?? "")
        ? { visit_alarm_time: data.visit_alarm_time || null }
        : {}),
      fields: fieldsRecord,
      use_ocr: data.use_ocr,
      is_active: data.is_active,
    });
  };

  const modalActions = (
    <ModalActionsContainer>
      <Button
        variant="contained"
        type="submit"
        form={formId}
        loading={pending}
        data-testid="save-provider-btn"
      >
        {t("core:save")}
      </Button>
      <Button variant="outlined" onClick={handleClose} disabled={pending}>
        {t("core:cancel")}
      </Button>
    </ModalActionsContainer>
  );

  return (
    <BaseModal
      open={open}
      onClose={handleClose}
      closeDisabled={pending}
      title={
        initialData
          ? t("business:edit_provider_modal_title")
          : t("business:new_provider_modal_title")
      }
      size="sm"
      actions={modalActions}
    >
      <FormContainer
        id={formId}
        ref={formRef}
        noValidate
        onKeyDown={(event) => {
          if (event.key === "Escape" && taxHelpOpen && !pending) {
            event.stopPropagation();
            setTaxHelpOpen(false);
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) void handleSubmit(onFormSubmit)(event);
        }}
      >
        <ProviderEditorFields>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <TextInput
                id="provider-name"
                name={field.name}
                label={t("business:provider_name")}
                value={field.value}
                inputElementRef={field.ref}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={!!errors.name}
                helperText={
                  errors.name?.message ? t(errors.name.message) : undefined
                }
                required
                disabled={pending}
                autoFocus
                data-testid="provider-name-input"
              />
            )}
          />

          <Controller
            name="tax"
            control={control}
            render={({ field }) => (
              <TextInput
                id="provider-tax"
                name={field.name}
                type="number"
                inputMode="numeric"
                inputElementRef={field.ref}
                label={t("business:provider_tax")}
                labelAdornment={
                  <Tooltip
                    title={pending ? "" : t("business:provider_tax_helper")}
                    describeChild
                    open={open && taxHelpOpen && !pending}
                    onOpen={() => setTaxHelpOpen(true)}
                    onClose={() => setTaxHelpOpen(false)}
                    slotProps={{
                      popper: {
                        container: () => formRef.current?.closest<HTMLElement>("[role=dialog]") ?? null,
                      },
                      tooltip: {
                        sx: { borderRadius: 0, maxWidth: "min(300px, calc(100vw - 64px))" },
                      },
                    }}
                  >
                    <IconButton
                      type="button"
                      size="small"
                      disabled={pending}
                      aria-label={t("business:provider_tax_help_label")}
                      onClick={() => setTaxHelpOpen(true)}
                      sx={{
                        width: { xs: 44, sm: 28 },
                        height: { xs: 44, sm: 28 },
                        flexShrink: 0,
                        p: 0.5,
                        color: "text.secondary",
                      }}
                    >
                      <HelpOutlineOutlinedIcon sx={{ fontSize: 17 }} />
                    </IconButton>
                  </Tooltip>
                }
                placeholder="19"
                value={field.value !== undefined ? String(field.value) : ""}
                onChange={(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  const val = e.target.value;
                  field.onChange(val === "" ? "" : Number(val));
                }}
                onBlur={field.onBlur}
                error={!!errors.tax}
                helperText={
                  errors.tax?.message ? t(errors.tax.message) : undefined
                }
                required
                disabled={pending}
                data-testid="provider-tax-input"
              />
            )}
          />
        </ProviderEditorFields>

        <SwitchWrapper>
          <Controller
            name="is_active"
            control={control}
            render={({ field }) => (
              <StyledFormControlLabel
                labelPlacement="start"
                label={t("business:active_label")}
                control={<StyledSwitch
                  checked={field.value}
                  onChange={(_, checked) => field.onChange(checked)}
                  name={field.name}
                  disabled={pending}
                  data-testid="provider-active-switch"
                />}
              />
            )}
          />
        </SwitchWrapper>

        {!demo && <ProviderEditorSection><Controller
          name="visit_alarm_time"
          control={control}
          render={({ field, fieldState }) => (
            <TimeInput
              {...field}
              label={t("business:provider_visit_alarm_time_label")}
              error={fieldState.invalid}
              helperText={
                fieldState.error?.message
                  ? t(fieldState.error.message)
                  : t("business:provider_visit_alarm_time_help")
              }
              disabled={pending}
            />
          )}
        />

        <Box>
          <Controller name="use_ocr" control={control} render={({ field }) => <FormControlLabel
            control={<Checkbox name={field.name} checked={field.value} onChange={(_, checked) => field.onChange(checked)} onBlur={field.onBlur} disabled={pending} data-testid="provider-use-ocr-checkbox" />}
            label={t("business:provider_use_ocr_label")} sx={{ m: 0, minHeight: 44 }} />} />
          <Typography variant="body2" color="text.secondary">{t("business:provider_use_ocr_help")}</Typography>
        </Box>
        </ProviderEditorSection>}

        {!demo && useOcr && <ProviderEditorSection aria-labelledby={mappingTitle}>
          <Box>
            <ProviderEditorHeading id={mappingTitle} variant="h3">
              {t("business:invoice_columns_mapping_title")}
            </ProviderEditorHeading>
            <Typography variant="body2" color="text.secondary">
              {t("business:invoice_columns_mapping_desc")}
            </Typography>
          </Box>

          {/* 1. Code Column */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Controller
              name="code.value"
              control={control}
              render={({ field }) => (
                <TextInput
                  id="provider-field-code"
                  name={field.name}
                  label={t("business:mapping_field_code_label")}
                  placeholder={t("business:mapping_field_code_placeholder")}
                  helperText={t("business:mapping_field_code_helper")}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={pending}
                  data-testid="provider-field-code-input"
                />
              )}
            />
            {Boolean(codeValue?.trim()) && (
              <Box sx={{ pl: 2 }}>
                <Controller
                  name="code.instructions"
                  control={control}
                  render={({ field }) => (
                    <TextInput
                      id="provider-field-code-instructions"
                      name={field.name}
                      label={t("business:mapping_field_instructions_label")}
                      placeholder={t(
                        "business:mapping_field_code_instructions_placeholder"
                      )}
                      helperText={t("business:mapping_field_instructions_helper")}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={pending}
                      multiline
                      minRows={3}
                      data-testid="provider-field-code-instructions-input"
                    />
                  )}
                />
              </Box>
            )}
          </Box>

          {/* 2. Cost Price Column (sin IVA) */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Controller
              name="cost_price.value"
              control={control}
              render={({ field }) => (
                <TextInput
                  id="provider-field-cost-price"
                  name={field.name}
                  label={t("business:mapping_field_cost_price_label")}
                  placeholder={t("business:mapping_field_cost_price_placeholder")}
                  helperText={t("business:mapping_field_cost_price_helper")}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={pending}
                  data-testid="provider-field-cost-price-input"
                />
              )}
            />
            {Boolean(costPriceValue?.trim()) && (
              <Box sx={{ pl: 2 }}>
                <Controller
                  name="cost_price.instructions"
                  control={control}
                  render={({ field }) => (
                    <TextInput
                      id="provider-field-cost-price-instructions"
                      name={field.name}
                      label={t("business:mapping_field_instructions_label")}
                      placeholder={t(
                        "business:mapping_field_cost_price_instructions_placeholder"
                      )}
                      helperText={t("business:mapping_field_instructions_helper")}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={pending}
                      multiline
                      minRows={3}
                      data-testid="provider-field-cost-price-instructions-input"
                    />
                  )}
                />
              </Box>
            )}
          </Box>

          {/* 3. Cost Price Tax Column (con IVA) */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Controller
              name="cost_price_tax.value"
              control={control}
              render={({ field }) => (
                <TextInput
                  id="provider-field-cost-price-tax"
                  name={field.name}
                  label={t("business:mapping_field_cost_price_tax_label")}
                  placeholder={t(
                    "business:mapping_field_cost_price_tax_placeholder"
                  )}
                  helperText={t("business:mapping_field_cost_price_tax_helper")}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={pending}
                  data-testid="provider-field-cost-price-tax-input"
                />
              )}
            />
            {Boolean(costPriceTaxValue?.trim()) && (
              <Box sx={{ pl: 2 }}>
                <Controller
                  name="cost_price_tax.instructions"
                  control={control}
                  render={({ field }) => (
                    <TextInput
                      id="provider-field-cost-price-tax-instructions"
                      name={field.name}
                      label={t("business:mapping_field_instructions_label")}
                      placeholder={t(
                        "business:mapping_field_cost_price_tax_instructions_placeholder"
                      )}
                      helperText={t("business:mapping_field_instructions_helper")}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={pending}
                      multiline
                      minRows={3}
                      data-testid="provider-field-cost-price-tax-instructions-input"
                    />
                  )}
                />
              </Box>
            )}
          </Box>

          {/* 4. Packages Column (cajas / embalaje) */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Controller
              name="packages.value"
              control={control}
              render={({ field }) => (
                <TextInput
                  id="provider-field-packages"
                  name={field.name}
                  label={t("business:mapping_field_packages_label")}
                  placeholder={t("business:mapping_field_packages_placeholder")}
                  helperText={t("business:mapping_field_packages_helper")}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={pending}
                  data-testid="provider-field-packages-input"
                />
              )}
            />
            {Boolean(packagesValue?.trim()) && (
              <Box sx={{ pl: 2 }}>
                <Controller
                  name="packages.instructions"
                  control={control}
                  render={({ field }) => (
                    <TextInput
                      id="provider-field-packages-instructions"
                      name={field.name}
                      label={t("business:mapping_field_instructions_label")}
                      placeholder={t(
                        "business:mapping_field_packages_instructions_placeholder"
                      )}
                      helperText={t("business:mapping_field_instructions_helper")}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={pending}
                      multiline
                      minRows={3}
                      data-testid="provider-field-packages-instructions-input"
                    />
                  )}
                />
              </Box>
            )}
          </Box>

          {/* 5. Units Per Package Column (unidades por caja) */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Controller
              name="units_per_package.value"
              control={control}
              render={({ field }) => (
                <TextInput
                  id="provider-field-units-per-package"
                  name={field.name}
                  label={t("business:mapping_field_units_per_package_label")}
                  placeholder={t(
                    "business:mapping_field_units_per_package_placeholder"
                  )}
                  helperText={t(
                    "business:mapping_field_units_per_package_helper"
                  )}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={pending}
                  data-testid="provider-field-units-per-package-input"
                />
              )}
            />
            {Boolean(unitsPerPackageValue?.trim()) && (
              <Box sx={{ pl: 2 }}>
                <Controller
                  name="units_per_package.instructions"
                  control={control}
                  render={({ field }) => (
                    <TextInput
                      id="provider-field-units-per-package-instructions"
                      name={field.name}
                      label={t("business:mapping_field_instructions_label")}
                      placeholder={t(
                        "business:mapping_field_units_per_package_instructions_placeholder"
                      )}
                      helperText={t("business:mapping_field_instructions_helper")}
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={pending}
                      multiline
                      minRows={3}
                      data-testid="provider-field-units-per-package-instructions-input"
                    />
                  )}
                />
              </Box>
            )}
          </Box>
        </ProviderEditorSection>}
      </FormContainer>
    </BaseModal>
  );
};

export default ProviderModal;
