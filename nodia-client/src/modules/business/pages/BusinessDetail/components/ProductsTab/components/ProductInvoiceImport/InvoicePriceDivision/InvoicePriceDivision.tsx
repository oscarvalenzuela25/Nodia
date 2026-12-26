import { useId, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Stack, Tooltip, Typography, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../../components/inputs/TextInput";
import { parseDivisionInput } from "../../../../../../../../../components/PriceDivisionDialog/calculation";
import { formatCashAmount } from "../../../../../../../infrastructure/cashValues";
import { priceUpdateFields, productPrice } from "../../../../../../../infrastructure/priceUpdate";
import type { ProductEntity, ProductPriceUpdateField, UpdateProductPayload } from "../../../../../../../infrastructure/types";
import { applyInvoicePriceDivision, invoicePriceDivisionFields, invoiceStockUnitChanged, type InvoiceProvisionalRow } from "../helpers";
import { InvoiceStockField } from "../InvoiceStockCell";
import { evaluateInvoiceStock, invoiceStockMultiplier, multiplyInvoiceStockQuantity, stageInvoiceStockMultiplier, type InvoiceStockReview } from "../invoiceStock";
import { ReviewDialogActions } from "../invoiceReviewDialogStyles";
import { Actions, Fieldset, Preview } from "./styles";
import { useProductCommandFocus } from "../../ProductModal/hooks/useProductCommandFocus";

export type InvoiceAdjustments = {
  price?: { divisor: number; fields: readonly ProductPriceUpdateField[]; remember: boolean };
  stock?: InvoiceStockReview;
};

type ProductOcrPreferences = Pick<UpdateProductPayload, "ocr_price_division" | "ocr_stock_multiplier">;

type Props = {
  disabled: boolean;
  onClose: () => void;
} & (
  | { mode?: "invoice"; row: InvoiceProvisionalRow; onApply: (adjustments: InvoiceAdjustments) => boolean }
  | { mode: "catalog"; product: Pick<ProductEntity, "name" | "ocr_price_division" | "ocr_stock_multiplier">; onSave: (preferences: ProductOcrPreferences) => Promise<void> }
);

const inputFormat = new Intl.NumberFormat("en-US", { useGrouping: false, maximumSignificantDigits: 21 });

export function InvoicePriceDivisionBadge({ divisor }: { divisor: number }) {
  const { t, i18n } = useTranslation("business");
  const formatted = divisor.toLocaleString(i18n.language, { maximumSignificantDigits: 21 });
  const description = t("invoice_price_division.badge_description", { divisor: formatted });
  return <Tooltip title={description}>
    <Chip size="small" variant="outlined" color="primary" role="img" aria-label={description}
      label={t("invoice_price_division.badge", { divisor: formatted })} />
  </Tooltip>;
}

export default function InvoicePriceDivision(props: Props) {
  const { disabled, onClose } = props;
  const catalog = props.mode === "catalog" ? props.product : undefined;
  const row = props.mode === "catalog" ? undefined : props.row;
  const { editorial } = useTheme();
  const editorialCatalog = Boolean(editorial && catalog);
  const editorialInvoice = Boolean(editorial && row);
  const DialogActions = editorialInvoice ? ReviewDialogActions : Actions;
  const { t, i18n } = useTranslation(["business", "core"]);
  const formId = useId();
  const rememberHelpId = `${formId}-remember-help`;
  const stockHelpId = `${formId}-stock-help`;
  const available = row ? invoicePriceDivisionFields(row) : priceUpdateFields.map(({ key }) => key);
  const savedReview = row?.priceDivisionNeedsReview ? row.savedPriceDivision : catalog?.ocr_price_division;
  const division = row?.priceDivision;
  const initialFields = division ? available.filter(field => division.base[field] !== undefined)
    : savedReview ? available.filter(field => savedReview.fields.includes(field)) : available;
  const initialDivisor = division?.divisor ?? savedReview?.divisor ?? 1;
  const initialRemember = row?.rememberPriceDivision ?? true;
  const [fields, setFields] = useState(initialFields);
  const [text, setText] = useState(() => inputFormat.format(initialDivisor));
  const [touched, setTouched] = useState(false);
  const [remember, setRemember] = useState(initialRemember);
  const initialStock = row?.stockReview;
  const initialMultiplier = catalog?.ocr_stock_multiplier ?? invoiceStockMultiplier(initialStock);
  const initialRememberStock = initialStock?.multiplierOverride?.remember ?? true;
  const [stockText, setStockText] = useState(() => inputFormat.format(initialMultiplier));
  const [stockTouched, setStockTouched] = useState(false);
  const [stockDraft, setStockDraft] = useState(initialStock);
  const [rememberStock, setRememberStock] = useState(initialRememberStock);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const busy = disabled || saving;
  const rememberFocus = useProductCommandFocus(busy, editorialCatalog);
  const divisor = parseDivisionInput(text);
  const validDivisor = divisor !== null && divisor > 0;
  const proposed = row && validDivisor ? applyInvoicePriceDivision(row, divisor, fields) : null;
  const priceSelectionChanged = fields.length !== initialFields.length || fields.some(field => !initialFields.includes(field));
  const priceChanged = divisor !== initialDivisor || (divisor !== 1 && priceSelectionChanged) ||
    Boolean(row && (divisor !== 1 || row.savedPriceDivision) && remember !== initialRemember) ||
    Boolean(row?.priceDivisionNeedsReview && proposed);
  const invalidPrice = priceChanged && (!validDivisor || (row ? !proposed : divisor !== 1 && !fields.length));
  const preview = priceUpdateFields.filter(({ key }) => fields.includes(key) || division?.base[key] !== undefined);

  const multiplier = parseDivisionInput(stockText);
  const validMultiplier = multiplier !== null && multiplier > 0;
  const editMultiplier = (value: string) => {
    setStockText(value);
    const next = parseDivisionInput(value);
    if (next !== null && next > 0) {
      setStockDraft(previous => previous && stageInvoiceStockMultiplier(previous, next, rememberStock));
    }
  };
  const stockAvailable = Boolean(catalog || initialStock);
  const multiplierChanged = stockAvailable && (multiplier !== initialMultiplier ||
    Boolean(row && (multiplier !== 1 || initialStock?.savedMultiplier) && rememberStock !== initialRememberStock));
  const stockChanged = multiplierChanged || stockDraft?.quantity !== initialStock?.quantity ||
    stockDraft?.mode !== initialStock?.mode;
  const reviewedStock = stockDraft && validMultiplier && multiplierChanged
    ? stageInvoiceStockMultiplier(stockDraft, multiplier, rememberStock) : stockDraft;
  const stockResult = evaluateInvoiceStock(reviewedStock, row?.quantity ?? Number.NaN, Boolean(row && invoiceStockUnitChanged(row)));
  const stockPreview = row && reviewedStock && validMultiplier &&
    (!reviewedStock.tracking || (reviewedStock.quantity === undefined && multiplier === 1))
    ? multiplyInvoiceStockQuantity(row.quantity, multiplier) : null;
  const invalidStock = stockChanged && (!validMultiplier || Boolean(stockResult.error));
  const canSave = !busy && (priceChanged || stockChanged) && !invalidPrice && !invalidStock;

  const submit = async () => {
    if (!canSave || divisor === null || multiplier === null || submitting.current) return;
    if (props.mode !== "catalog") {
      if (props.onApply({
        ...(priceChanged ? { price: { divisor, fields, remember } } : {}),
        ...(stockChanged && reviewedStock ? { stock: reviewedStock } : {}),
      })) onClose();
      return;
    }
    submitting.current = true;
    rememberFocus();
    setSaving(true);
    try {
      await props.onSave({
        ...(priceChanged ? { ocr_price_division: divisor === 1 ? null : { divisor, fields } } : {}),
        ...(stockChanged ? { ocr_stock_multiplier: multiplier === 1 ? null : multiplier } : {}),
      });
      onClose();
    } catch { /* The product mutation reports the failure and the form keeps the preference draft. */ }
    finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  const formatPrice = (value: number | undefined) => value === undefined || productPrice(value) === null
    ? t("business:invoice_match_no_value")
    : formatCashAmount(String(value), i18n.language);
  const formatQuantity = (value: number) => value.toLocaleString(i18n.language, { maximumSignificantDigits: 21 });

  return <BaseModal open size="md" title={t(catalog ? "business:invoice_price_division.catalog_action" : "business:invoice_price_division.action")}
    subtitle={catalog?.name || row?.name || undefined} onClose={() => { if (!submitting.current) onClose(); }}
    disableEscapeKeyDown={saving} showCloseButton={!saving}
    actions={<DialogActions>
      <Button variant="outlined" type="button" disabled={saving} onClick={onClose}>{t("core:cancel")}</Button>
      <Button variant="contained" type="submit" form={formId} loading={saving} disabled={!canSave}>{t("core:save")}</Button>
    </DialogActions>}>
    <Box component="form" id={formId} sx={{
      display: "grid", gap: 2, gridTemplateColumns: {
        xs: "minmax(0, 1fr)", sm: stockAvailable ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)",
      },
      ...((editorialCatalog || editorialInvoice) && {
        columnGap: 3,
        "& > *": { minWidth: 0, borderBlockStart: "1px solid", borderColor: "divider", pt: 1.5 },
        "& input": { fontVariantNumeric: "tabular-nums" },
      }),
    }} onSubmit={event => {
      event.preventDefault();
      void submit();
    }}>
      <Stack spacing={1.5}>
        <Typography variant="subtitle2" component="h3">{t("business:invoice_price_division.heading")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t(catalog ? "business:invoice_price_division.catalog_help" : "business:invoice_price_division.description")}
        </Typography>
        {row?.priceDivisionNeedsReview && <Alert severity="warning">{t("business:invoice_price_division.review_required")}</Alert>}
        <TextInput autoFocus name="price-divisor" label={t("business:price_division.divisor")} value={text} inputMode="decimal"
          disabled={busy} onChange={event => setText(event.target.value)} onBlur={() => setTouched(true)}
          error={touched && !validDivisor} helperText={touched && !validDivisor ? t("business:price_update.divisor_invalid") : undefined} />
        <Fieldset disabled={busy}>
          <Typography component="legend" variant="body2" sx={{ fontWeight: 600 }}>{t("business:invoice_price_division.fields")}</Typography>
          {priceUpdateFields.map(({ key, label }) => <FormControlLabel key={key} label={t(label)}
            sx={editorialCatalog || editorialInvoice ? { minHeight: 44, mx: 0 } : undefined}
            control={<Checkbox checked={fields.includes(key)} disabled={busy || !available.includes(key)}
              onChange={(_, checked) => setFields(previous => checked ? [...previous, key] : previous.filter(field => field !== key))}
            />} />)}
        </Fieldset>
        {!available.length && <Alert severity="info">{t("business:invoice_price_division.no_prices")}</Alert>}
        {row && validDivisor && fields.length > 0 && !proposed && <Alert severity="warning">
          {t("business:price_update.calculation_invalid")}
        </Alert>}
        {row && !!preview.length && <Preview aria-live="polite">
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("business:invoice_price_division.preview")}</Typography>
          {preview.map(({ key, label }) => <Box key={key}>
            <Typography variant="body2">{t(label)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t("business:price_update.preview_value", { current: formatPrice(row[key]), next: formatPrice(proposed?.[key]) })}
            </Typography>
          </Box>)}
        </Preview>}
        {row && <Box>
          <FormControlLabel label={t("business:invoice_price_division.remember")} sx={{ minHeight: 44, ...(editorialInvoice && { mx: 0 }) }}
            control={<Checkbox checked={remember} disabled={busy} onChange={(_, checked) => setRemember(checked)}
              slotProps={{ input: { "aria-describedby": rememberHelpId } }} />} />
          <Typography id={rememberHelpId} variant="body2" color="text.secondary">
            {t(remember ? "business:invoice_price_division.remember_help" : "business:invoice_price_division.invoice_only_help")}
          </Typography>
        </Box>}
      </Stack>
      {stockAvailable && <Stack spacing={1.5}>
        <Typography variant="subtitle2" component="h3">{t("business:invoice_stock_multiplier.heading")}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t("business:invoice_stock_multiplier.help")}
        </Typography>
        <TextInput name="stock-multiplier" label={t("business:invoice_stock_multiplier.input")} value={stockText}
          inputMode="decimal" disabled={busy} onChange={event => editMultiplier(event.target.value)}
          onBlur={() => { if (multiplierChanged) setStockTouched(true); }}
          error={stockTouched && !validMultiplier}
          helperText={stockTouched && !validMultiplier ? t("business:invoice_stock_multiplier.invalid") : undefined} />
        {row && reviewedStock?.tracking && <InvoiceStockField name={row.name} review={reviewedStock}
          invoicedQuantity={row.quantity} result={stockResult} disabled={busy}
          onChange={change => setStockDraft(previous => previous && { ...previous, ...change })} />}
        {row && (stockPreview !== null || reviewedStock?.tracking === false) && <Box aria-live="polite">
          {stockPreview !== null && multiplier !== null && <Preview>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("business:invoice_stock_multiplier.preview", {
              quantity: formatQuantity(row.quantity), multiplier: formatQuantity(multiplier), stock: formatQuantity(stockPreview),
            })}</Typography>
          </Preview>}
          {reviewedStock?.tracking === false && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t("business:invoice_stock_multiplier.tracking_disabled")}
          </Typography>}
        </Box>}
        {row && <Box>
          <FormControlLabel label={t("business:invoice_stock_multiplier.remember")} sx={{ minHeight: 44, ...(editorialInvoice && { mx: 0 }) }}
            control={<Checkbox checked={rememberStock} disabled={busy}
              onChange={(_, checked) => setRememberStock(checked)}
              slotProps={{ input: { "aria-describedby": stockHelpId } }} />} />
          <Typography id={stockHelpId} variant="body2" color="text.secondary">
            {t(rememberStock ? "business:invoice_stock_multiplier.remember_help" : "business:invoice_price_division.invoice_only_help")}
          </Typography>
        </Box>}
      </Stack>}
    </Box>
  </BaseModal>;
}
