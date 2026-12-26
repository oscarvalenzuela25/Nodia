import { useId, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, LinearProgress, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Skeleton } from "boneyard-js/react";
import BaseModal from "../../../../../../../../../components/BaseModal";
import SelectSingleInput from "../../../../../../../../../components/inputs/SelectSingleInput";
import QueryErrorAlert from "../../../../../../../../../components/QueryErrorAlert";
import type { ProductEntity } from "../../../../../../../infrastructure/types";
import { invoiceFieldCanBeSelected, invoiceRowForMatch, INVOICE_OFFER_FIELDS, INVOICE_MATCH_FIELDS, type InvoiceProvisionalRow, type InvoiceUpdateField } from "../helpers";
import { ReviewDialogActions } from "../invoiceReviewDialogStyles";
import { useInvoiceMatchProducts } from "./infrastructure/useServices";
import { Comparison } from "./styles";

type Props = { businessId: string; row: InvoiceProvisionalRow; disabled: boolean; onClose: () => void; onApply: (product: ProductEntity, fields: InvoiceUpdateField[]) => boolean };
const defaultFields: InvoiceUpdateField[] = ["code", "cost_price", "cost_price_tax"];
const comparisonFields = INVOICE_MATCH_FIELDS.filter(field => field !== "is_offer_enabled");
const labels = {
  code: "business:product_code", name: "business:product_name", alias: "business:product_alias",
  barcode: "business:pos.barcode", measurement_unit: "product:measurement_unit", provider_id: "business:product_provider",
  cost_price: "business:product_cost_price", cost_price_tax: "business:product_cost_tax", sale_price: "business:product_sale_price",
  offer_price: "business:pos.alternate_price", is_active: "business:active_label",
} as const;

export default function InvoiceProductMatch({ businessId, row, disabled, onClose, onApply }: Props) {
  const { t, i18n } = useTranslation(["business", "product", "core"]);
  const comparisonId = useId();
  const [productId, setProductId] = useState<string | null>(null);
  const [fields, setFields] = useState<InvoiceUpdateField[] | null>(null);
  const { products, selected, options, setSearch, canInteract, scopeKey } = useInvoiceMatchProducts(businessId, productId);
  const [openedScope] = useState(scopeKey);
  const staleScope = openedScope !== scopeKey;
  const product = selected.data;
  const loading = disabled || !canInteract || staleScope || selected.isFetching;
  const lookupBusy = loading || products.isFetching;
  const canApply = !loading && !selected.isError && product !== undefined;
  const proposal = product ? invoiceRowForMatch(row, product) : row;
  const invalid = (field: InvoiceUpdateField) => !invoiceFieldCanBeSelected(proposal, field);
  const requestedFields = fields ?? [...new Set([...defaultFields, ...(proposal.savedPriceDivision?.fields ?? [])])];
  const chosen = requestedFields.filter(field => !invalid(field));
  const display = (value: unknown) => value === null || value === undefined || value === "" || typeof value === "number" && !Number.isFinite(value)
    ? t("business:invoice_match_no_value") : String(value);
  const currency = new Intl.NumberFormat(i18n.language.startsWith("en") ? "en-US" : "es-CL", {
    style: "currency", currency: "CLP", currencyDisplay: "code",
  });
  const formatPrice = (price: number | null | undefined) => typeof price === "number" && Number.isFinite(price)
    ? currency.format(Math.trunc(price)) : display(price);
  const translateActive = (active: boolean | undefined) => active === undefined ? display(active) : t(active ? "business:active_label" : "business:status_inactive");
  const formatOffer = (price: number | null | undefined, enabled: boolean | undefined) => {
    const amount = formatPrice(price);
    if (enabled === undefined) return amount;
    return `${amount} · ${t(enabled ? "business:pos.alternate_applied" : "business:status_inactive")}`;
  };
  const present = (field: keyof typeof labels, source: ProductEntity | InvoiceProvisionalRow, providerName?: string) => {
    if (field === "measurement_unit") return t(`product:units.${source.measurement_unit ?? "unit"}`);
    if (field === "is_active") return translateActive(source.is_active);
    if (field === "offer_price") return formatOffer(source.offer_price, source.is_offer_enabled);
    if (field === "cost_price" || field === "cost_price_tax" || field === "sale_price") return formatPrice(source[field]);
    if (field === "provider_id") return display(providerName ?? source.provider_id);
    return display(source[field]);
  };
  const toggleField = (field: keyof typeof labels, checked: boolean) => {
    const group: readonly InvoiceUpdateField[] = field === "offer_price" ? INVOICE_OFFER_FIELDS : [field];
    setFields(checked ? [...new Set([...requestedFields, ...group])] : requestedFields.filter(value => !group.includes(value)));
  };
  const optionsList = options.map(item => ({ value: item.id, label: `${item.alias?.trim() || item.name} (${item.code?.trim() || t("business:invoice_match_no_code")})` }));
  return <BaseModal open onClose={onClose} title={t("business:invoice_match_title")} subtitle={t("business:invoice_match_help")} size="md" actions={<ReviewDialogActions>
    <Button variant="outlined" onClick={onClose}>{t("core:cancel")}</Button>
    <Button variant="contained" disabled={!canApply} onClick={() => { if (canApply && onApply(product, chosen)) onClose(); }}>{t("business:invoice_match_apply")}</Button>
  </ReviewDialogActions>}>
    <Stack sx={{ gap: 2, minWidth: 0 }}>
      <SelectSingleInput label={t("business:invoice_match_select")} placeholder={t("business:invoice_match_search")} options={optionsList} value={productId}
        onChange={id => { setProductId(id); setFields(null); }} onSearchChange={setSearch} loadingOptions={products.isFetching}
        hasMore={products.hasNextPage} onLoadMore={() => { if (canInteract && !staleScope) void products.fetchNextPage(); }} disabled={disabled || !canInteract || staleScope || products.isLoading || selected.isFetching} />
      {staleScope && <Alert severity="warning">{t("business:invoice_match_scope_changed")}</Alert>}
      <QueryErrorAlert isError={products.isError || selected.isError} isFetching={lookupBusy} onRetry={() => { if (!lookupBusy) { void products.refetch(); if (productId) void selected.refetch(); } }} />
      {product && proposal.priceDivisionNeedsReview && chosen.some(field => proposal.savedPriceDivision?.fields.some(price => price === field)) &&
        <Alert severity="warning">{t("business:invoice_price_division.review_required")}</Alert>}
      {productId && <Box sx={{ minWidth: 0 }}>
        {selected.isFetching && !selected.isLoading && <LinearProgress />}
        <Skeleton loading={selected.isLoading}>
          <Box sx={{ minHeight: selected.isLoading ? 120 : undefined }}>
            {product && <Typography variant="subtitle2" component="h3" sx={{ overflowWrap: "anywhere" }}>{product.name}</Typography>}
            {!selected.isError && !selected.isLoading && !product && <Alert severity="warning">{t("business:invoice_match_invalid_product")}</Alert>}
          </Box>
        </Skeleton>
        {product && <Comparison>
          {comparisonFields.map(field => {
            const proposed = !invalid(field);
            const valuesId = `${comparisonId}-${field}`;
            return <Box className="field" key={field}>
              <FormControlLabel control={<Checkbox checked={chosen.includes(field)} disabled={loading || selected.isError || !proposed}
                slotProps={{ input: { "aria-describedby": valuesId } }}
                onChange={(_, checked) => toggleField(field, checked)} />} label={t(labels[field])} />
              <Box className="values" id={valuesId}>
                <Box><Typography variant="caption" color="text.secondary">{t("business:invoice_match_current")}</Typography>
                  <Typography variant="body2">{present(field, product, product.provider?.name)}</Typography></Box>
                <Typography aria-hidden sx={{ pt: 2, color: "text.secondary" }}>→</Typography>
                <Box><Typography variant="caption" color="text.secondary">{t("business:invoice_match_invoice")}</Typography>
                  <Typography variant="body2" color={proposed ? "text.primary" : "text.secondary"}>{proposed
                    ? present(field, proposal, proposal.providerName) : t("business:invoice_match_no_proposal")}</Typography></Box>
              </Box>
            </Box>;
          })}
        </Comparison>}
      </Box>}
      <Alert severity="info">{t(product && !chosen.length ? "business:ocr_stock_only_match" : "business:invoice_match_preserve")}</Alert>
    </Stack>
  </BaseModal>;
}
