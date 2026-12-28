import { Box } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Filter from "../../../../../../components/Filter";
import ActiveStatusSelect from "../../../../../../components/Filter/components/ActiveStatusSelect";
import FilterChips from "../../../../../../components/Filter/components/FilterChips";
import SelectMultipleInput from "../../../../../../components/inputs/SelectMultipleInput";
import BusinessDateRange from "../../../../components/BusinessDateRange";
import { usePagedInvoiceCodeOptions, usePagedProviderOptions } from "../../../../infrastructure/usePagedOptions";
import { initialInvoiceFilters, type InvoiceFilters } from "./invoiceFilters";

type FilterProps = {
  value: InvoiceFilters;
  disabled: boolean;
  businessId: string;
  demo: boolean;
  onApply: (filters: InvoiceFilters) => void;
  onRemove: (filters: InvoiceFilters) => void;
  formatDate: (value?: string) => string;
};

export default function InvoiceCatalogFilters({
  value, disabled, businessId, demo, onApply, onRemove, formatDate,
}: FilterProps) {
  const { t } = useTranslation("business");
  const [draft, setDraft] = useState(value);
  const providerQuery = usePagedProviderOptions(businessId, true, { demo });
  const codeQuery = usePagedInvoiceCodeOptions(businessId, true, demo);
  const applied = [
    ...value.codes.map((code) => ({
      key: `code-${code}`, label: t("filter_chips_code", { value: code }),
      next: { ...value, codes: value.codes.filter((item) => item !== code) },
    })),
    ...value.providers.map((id) => ({
      key: `provider-${id}`, label: t("filter_chips_provider", {
        value: providerQuery.options.find((item) => item.value === id)?.label ?? id,
      }),
      next: { ...value, providers: value.providers.filter((item) => item !== id) },
    })),
    ...(value.from ? [{ key: "from", label: t("filter_chips_date_from", { value: formatDate(value.from) }), next: { ...value, from: "" } }] : []),
    ...(value.to ? [{ key: "to", label: t("filter_chips_date_to", { value: formatDate(value.to) }), next: { ...value, to: "" } }] : []),
    ...(value.active ? [{
      key: "activity", label: t(value.active === "active" ? "status_active" : "status_inactive"),
      next: { ...value, active: null },
    }] : []),
  ];

  return <Box sx={{ display: "grid", justifyItems: "start", gap: 1.5, minWidth: 0 }}>
    <Filter
      disabled={disabled}
      onOpen={() => setDraft(value)}
      onFilter={() => onApply(draft)}
      onClear={() => onApply(initialInvoiceFilters)}
      activeCount={applied.length}
      title={t("filter_invoices_title")}
      subtitle={t("filter_invoices_subtitle")}
    >
      <SelectMultipleInput
        label={t("filter_invoice_code_label")} placeholder={t("filter_invoice_code_placeholder")}
        options={codeQuery.options} value={draft.codes} onChange={(codes) => setDraft({ ...draft, codes })}
        onSearchChange={codeQuery.setSearch} hasMore={codeQuery.hasNextPage}
        onLoadMore={() => { void codeQuery.fetchNextPage(); }} loadingOptions={codeQuery.isFetching}
        disabled={disabled}
      />
      <SelectMultipleInput
        label={t("filter_provider_label")} placeholder={t("filter_provider_placeholder")}
        options={providerQuery.options} value={draft.providers}
        onChange={(providers) => setDraft({ ...draft, providers })}
        onSearchChange={providerQuery.setSearch} hasMore={providerQuery.hasNextPage}
        onLoadMore={() => { void providerQuery.fetchNextPage(); }} loadingOptions={providerQuery.isFetching}
        disabled={disabled}
      />
      <BusinessDateRange
        from={{
          label: t("filter_date_from_label"), value: draft.from, onChange: (from) => setDraft({ ...draft, from }),
          disabled, dataTestId: "filter-invoice-date-from-input",
        }}
        to={{
          label: t("filter_date_to_label"), value: draft.to, onChange: (to) => setDraft({ ...draft, to }),
          disabled, dataTestId: "filter-invoice-date-to-input",
        }}
      />
      <ActiveStatusSelect
        value={draft.active ?? "all"}
        onChange={(active) => setDraft({ ...draft, active: active === "all" ? null : active })}
        disabled={disabled}
      />
    </Filter>
    {applied.length > 0 && (
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, minWidth: 0 }}>
        {applied.map(({ key, label, next }) => (
          <FilterChips key={key} label={label} disabled={disabled} onAction={() => onRemove(next)} />
        ))}
      </Box>
    )}
  </Box>;
}
