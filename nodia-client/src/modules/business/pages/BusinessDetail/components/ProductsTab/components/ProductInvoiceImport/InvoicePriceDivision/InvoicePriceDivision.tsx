import { useId, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, Stack, Tooltip, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../../../components/BaseModal";
import TextInput from "../../../../../../../../../components/inputs/TextInput";
import { parseDivisionInput } from "../../../../../../../../../components/PriceDivisionDialog/calculation";
import { formatCashAmount } from "../../../../../../../infrastructure/cashValues";
import { priceUpdateFields, productPrice } from "../../../../../../../infrastructure/priceUpdate";
import type { OcrPriceDivision, ProductEntity, ProductPriceUpdateField } from "../../../../../../../infrastructure/types";
import { applyInvoicePriceDivision, invoicePriceDivisionFields, type InvoiceProvisionalRow } from "../helpers";
import { Actions, Fieldset, Preview } from "./styles";

type Props = {
  disabled: boolean;
  onClose: () => void;
} & (
  | { mode?: "invoice"; row: InvoiceProvisionalRow; onApply: (divisor: number, fields: readonly ProductPriceUpdateField[], remember: boolean) => boolean }
  | { mode: "catalog"; product: Pick<ProductEntity, "name" | "ocr_price_division">; onSave: (preference: OcrPriceDivision | null) => Promise<void> }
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
  const { t, i18n } = useTranslation(["business", "core"]);
  const formId = useId();
  const rememberHelpId = `${formId}-remember-help`;
  const available = row ? invoicePriceDivisionFields(row) : priceUpdateFields.map(({ key }) => key);
  const savedReview = row?.priceDivisionNeedsReview ? row.savedPriceDivision : catalog?.ocr_price_division;
  const [fields, setFields] = useState(() => {
    if (row?.priceDivision) {
      const { base } = row.priceDivision;
      return available.filter(field => base[field] !== undefined);
    }
    return savedReview ? available.filter(field => savedReview.fields.includes(field)) : available;
  });
  const [text, setText] = useState(() => inputFormat.format(row?.priceDivision?.divisor ?? savedReview?.divisor ?? 1));
  const [touched, setTouched] = useState(false);
  const [remember, setRemember] = useState(row?.rememberPriceDivision ?? true);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const busy = disabled || saving;
  const divisor = parseDivisionInput(text);
  const validDivisor = divisor !== null && divisor > 0;
  const proposed = row && validDivisor ? applyInvoicePriceDivision(row, divisor, fields) : null;
  const canRestore = Boolean(row?.priceDivision || row?.savedPriceDivision || row?.priceDivisionNeedsReview);
  const unchanged = savedReview?.divisor === divisor && savedReview?.fields.length === fields.length &&
    fields.every(field => savedReview.fields.includes(field));
  const canSave = !busy && (catalog
    ? validDivisor && (divisor === 1 ? Boolean(savedReview) : fields.length > 0 && !unchanged)
    : proposed !== null && (divisor !== 1 || canRestore));
  const preview = priceUpdateFields.filter(({ key }) => fields.includes(key) || row?.priceDivision?.base[key] !== undefined);

  const submit = async () => {
    if (!canSave || divisor === null || submitting.current) return;
    if (props.mode !== "catalog") {
      if (props.onApply(divisor, fields, remember)) onClose();
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      await props.onSave(divisor === 1 ? null : { divisor, fields });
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

  return <BaseModal open size="sm" title={t(catalog ? "business:invoice_price_division.catalog_action" : "business:invoice_price_division.action")}
    subtitle={catalog?.name || row?.name || undefined} onClose={() => { if (!submitting.current) onClose(); }}
    disableEscapeKeyDown={saving} showCloseButton={!saving}
    actions={<Actions>
      <Button variant="outlined" disabled={saving} onClick={onClose}>{t("core:cancel")}</Button>
      <Button variant="contained" type="submit" form={formId} loading={saving} disabled={!canSave}>{t("core:save")}</Button>
    </Actions>}>
    <Stack component="form" id={formId} spacing={2} onSubmit={event => {
      event.preventDefault();
      void submit();
    }}>
      <Typography variant="body2" color="text.secondary">
        {t(catalog ? "business:invoice_price_division.catalog_help" : "business:invoice_price_division.description")}
      </Typography>
      {row?.priceDivisionNeedsReview && <Alert severity="warning">{t("business:invoice_price_division.review_required")}</Alert>}
      <TextInput autoFocus label={t("business:price_division.divisor")} value={text} inputMode="decimal"
        disabled={busy} onChange={event => setText(event.target.value)} onBlur={() => setTouched(true)}
        error={touched && !validDivisor} helperText={touched && !validDivisor ? t("business:price_update.divisor_invalid") : undefined} />
      <Fieldset disabled={busy}>
        <Typography component="legend" variant="body2" sx={{ fontWeight: 600 }}>{t("business:invoice_price_division.fields")}</Typography>
        {priceUpdateFields.map(({ key, label }) => <FormControlLabel key={key} label={t(label)}
          control={<Checkbox checked={fields.includes(key)} disabled={busy || !available.includes(key)}
            onChange={(_, checked) => setFields(previous => checked ? [...previous, key] : previous.filter(field => field !== key))}
          />} />)}
      </Fieldset>
      {!available.length && (divisor !== 1 || !canRestore) && <Alert severity="info">{t("business:invoice_price_division.no_prices")}</Alert>}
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
        <FormControlLabel label={t("business:invoice_price_division.remember")} sx={{ minHeight: 44 }}
          control={<Checkbox checked={remember} disabled={busy} onChange={(_, checked) => setRemember(checked)}
            slotProps={{ input: { "aria-describedby": rememberHelpId } }} />} />
        <Typography id={rememberHelpId} variant="body2" color="text.secondary">
          {t(remember ? "business:invoice_price_division.remember_help" : "business:invoice_price_division.invoice_only_help")}
        </Typography>
      </Box>}
    </Stack>
  </BaseModal>;
}
