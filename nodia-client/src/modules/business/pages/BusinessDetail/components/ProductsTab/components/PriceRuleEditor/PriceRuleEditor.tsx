import { useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import SelectSingleInput from "../../../../../../../../components/inputs/SelectSingleInput";
import QueryErrorAlert from "../../../../../../../../components/QueryErrorAlert";
import { parseDivisionInput } from "../../../../../../../../components/PriceDivisionDialog/calculation";
import PriceUpdatePreview from "../../../../../../components/PriceUpdatePreview";
import type { OcrPriceUpdateRule, PriceRuleScope } from "../../../../../../infrastructure/cashTypes";
import { previewPriceUpdate, priceUpdateFields, priceUpdateRule } from "../../../../../../infrastructure/priceUpdate";
import type { ProductEntity, ProductPriceUpdateField, ProductPriceUpdateRule, ProductPriceValues } from "../../../../../../infrastructure/types";
import { useInvoiceMatchProducts } from "../ProductInvoiceImport/InvoiceProductMatch/infrastructure/useServices";
import { useProductCommandFocus } from "../ProductModal/hooks/useProductCommandFocus";
import { PriceRuleActions, PriceRuleSource, actionSize } from "./styles";

type PriceRuleOrigin = ProductPriceValues & Pick<ProductEntity, "name" | "code" | "barcode" | "price_update_rule" | "price_update_divisor"> & { id?: string };

type Props = { businessId: string; source: PriceRuleOrigin; disabled?: boolean; onClose: () => void } & (
  | { mode: "products"; onSave: (rule: ProductPriceUpdateRule | null, divisor: number) => Promise<void> }
  | { mode: "ocr"; prepared?: OcrPriceUpdateRule; onPrepare: (rule: OcrPriceUpdateRule | null, target: ProductEntity | null) => boolean }
);

const positive = (value: number | null | undefined): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;
const divisorInputFormat = new Intl.NumberFormat("en-US", { useGrouping: false, maximumSignificantDigits: 21 });

export default function PriceRuleEditor(props: Props) {
  const { businessId, source, mode, disabled = false, onClose } = props;
  const { t } = useTranslation(["business", "core", "product"]);
  const editorial = Boolean(useTheme().editorial) && mode === "products";
  const savedRule = priceUpdateRule(source.price_update_rule);
  const savedDivisor = positive(source.price_update_divisor) ? source.price_update_divisor : 1;
  const prepared = mode === "ocr" ? props.prepared : undefined;
  const initial = prepared ?? savedRule;
  const [productId, setProductId] = useState<string | null>(initial?.target_product_id ?? null);
  const [fields, setFields] = useState<ProductPriceUpdateField[]>(initial?.fields ?? ["sale_price"]);
  const [divisorText, setDivisorText] = useState(() => divisorInputFormat.format(prepared?.divisor ?? savedDivisor));
  const [divisorTouched, setDivisorTouched] = useState(false);
  const [settingsScope, setSettingsScope] = useState<PriceRuleScope>(prepared?.rule_scope ?? "session");
  const [divisorScope, setDivisorScope] = useState<PriceRuleScope>(prepared?.divisor_scope ?? "session");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const { products, selected, options, setSearch, canInteract, scopeKey } = useInvoiceMatchProducts(businessId, productId, true);
  const [openedScope] = useState(scopeKey);
  const stale = openedScope !== scopeKey;
  const product = selected.data;
  const busy = disabled || saving || !canInteract || stale || selected.isFetching;
  const rememberFocus = useProductCommandFocus(busy, editorial);
  const lookupBusy = busy || products.isFetching;
  const lookupError = products.isError || selected.isError;
  const divisor = parseDivisionInput(divisorText);
  const preview = previewPriceUpdate(source, divisor, fields);
  const validPreview = preview.length > 0 && preview.every(item => item.amount !== null);
  const targetUnavailable = product?.is_active === false;
  const targetReady = productId !== null && product?.id === productId && product.id !== source.id
    && product.is_active === true && product.version !== undefined;
  const changed = productId !== (savedRule?.target_product_id ?? null) || divisor !== savedDivisor
    || (productId !== null && (fields.length !== savedRule?.fields.length || fields.some(field => !savedRule?.fields.includes(field))));
  const canSave = !busy && positive(divisor) && (mode === "products"
    ? changed && (productId === null || (!lookupError && targetReady && fields.length > 0))
    : !lookupError && targetReady && validPreview);
  const choices = (product && !options.some(item => item.id === product.id) ? [product, ...options] : options)
    .filter(item => item.id !== source.id && (item.is_active === true || item.id === productId))
    .map(item => ({ value: item.id, label: [item.alias?.trim() || item.name, item.barcode || item.code].filter(Boolean).join(" · ") }));
  const scopeOptions = [
    { value: "session", label: t("business:price_update.invoice") },
    { value: "permanent", label: t("business:price_update.future") },
  ];

  const submit = async () => {
    if (!canSave || !positive(divisor) || savingRef.current) return;
    if (props.mode === "ocr") {
      if (!product || product.version === undefined) return;
      if (props.onPrepare({ target_product_id: product.id, fields, divisor, target_expected_version: product.version,
        rule_scope: settingsScope, divisor_scope: divisorScope }, product)) onClose();
      return;
    }
    savingRef.current = true;
    rememberFocus();
    setSaving(true);
    try {
      await props.onSave(productId === null ? null : { target_product_id: productId, fields }, divisor);
      onClose();
    } catch { /* The mutation reports the server error and the editor retains the draft. */ }
    finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (stale) return null;

  return (
    <BaseModal open size="md" onClose={() => { if (!savingRef.current) onClose(); }} disableEscapeKeyDown={saving}
      showCloseButton={!editorial || !saving}
      title={t("business:price_update.title")} subtitle={t(mode === "ocr" ? "business:price_update.ocr_description" : "business:price_update.products_description")}
      actions={<PriceRuleActions>
        {props.mode === "ocr" && (prepared || savedRule) && <Button variant="outlined" disabled={disabled} onClick={() => {
          if (props.onPrepare(null, null)) onClose();
        }} sx={actionSize}>{t("business:price_update.remove_prepared")}</Button>}
        <Button variant="outlined" disabled={saving} onClick={onClose} sx={actionSize}>{t("core:cancel")}</Button>
        <Button variant="contained" onClick={() => { void submit(); }} disabled={!canSave} loading={editorial && saving} sx={actionSize}>
          {t(mode === "ocr" ? "business:price_update.prepare" : "business:save")}
        </Button>
      </PriceRuleActions>}
    >
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <PriceRuleSource>
          <Typography variant="body2" color="text.secondary">{t("business:price_update.source")}</Typography>
          <Typography sx={{ fontWeight: 600 }}>{source.name}</Typography>
          {source.barcode && <Typography variant="body2" color={editorial ? "text.secondary" : undefined}>{t("business:pos.barcode")} · {source.barcode}</Typography>}
          {source.code && <Typography variant="body2" color={editorial ? "text.secondary" : undefined}>{t("business:product_invoice_code")} · {source.code}</Typography>}
        </PriceRuleSource>
        <SelectSingleInput label={t("business:price_update.target")} value={productId} options={choices}
          onChange={setProductId} onSearchChange={setSearch} searchPlaceholder={t("business:price_update.search")}
          loadingOptions={products.isFetching} searchWhileLoading hasMore={products.hasNextPage}
          onLoadMore={() => { if (!lookupBusy) void products.fetchNextPage(); }}
          disabled={busy || products.isLoading}
        />
        <QueryErrorAlert isError={lookupError} isFetching={lookupBusy} onRetry={() => {
          if (!lookupBusy) { void products.refetch(); if (productId) void selected.refetch(); }
        }} />
        {targetUnavailable && <Alert severity="error">{t("product:price_update_target_invalid")}</Alert>}
        <Box component="fieldset" disabled={busy} sx={{ m: 0, p: 0, border: 0, minWidth: 0 }}>
          <Typography component="legend" variant="body2" sx={{ fontWeight: 600 }}>{t("business:price_update.fields")}</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ flexWrap: "wrap" }}>
            {priceUpdateFields.map(({ key, label }) => <FormControlLabel key={key} label={t(label)}
              sx={editorial ? { minHeight: 44, mx: 0, mr: { sm: 2 } } : undefined}
              control={<Checkbox checked={fields.includes(key)} disabled={busy}
                onChange={(_, checked) => setFields(previous => checked ? [...previous, key] : previous.filter(value => value !== key))}
              />} />)}
          </Stack>
        </Box>
        <TextInput label={t("business:price_division.divisor")} value={divisorText} inputMode="decimal"
          onChange={event => setDivisorText(event.target.value)} onBlur={() => setDivisorTouched(true)}
          error={divisorTouched && !positive(divisor)}
          helperText={divisorTouched && !positive(divisor) ? t("business:price_update.divisor_invalid") : undefined}
          disabled={busy}
        />
        {mode === "ocr" && <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ "& > *": { minWidth: 0 } }}>
          <SelectSingleInput label={t("business:price_update.rule_scope")} options={scopeOptions} value={settingsScope}
            searchable={false} clearable={false} disabled={busy} onChange={value => { if (value === "permanent" || value === "session") setSettingsScope(value); }} />
          <SelectSingleInput label={t("business:price_update.divisor_scope")} options={scopeOptions} value={divisorScope}
            searchable={false} clearable={false} disabled={busy} onChange={value => { if (value === "permanent" || value === "session") setDivisorScope(value); }} />
        </Stack>}
        <PriceUpdatePreview source={source} target={product} divisor={divisor} fields={fields} />
      </Stack>
    </BaseModal>
  );
}
