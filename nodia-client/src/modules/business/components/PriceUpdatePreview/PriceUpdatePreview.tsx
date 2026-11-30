import { useMemo } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { previewPriceUpdate, productPrice } from "../../infrastructure/priceUpdate";
import type { ProductEntity, ProductPriceUpdateField, ProductPriceValues } from "../../infrastructure/types";
import { PreviewPanel } from "./styles";

type Props = {
  source: ProductPriceValues;
  target?: Pick<ProductEntity, "name" | "barcode" | ProductPriceUpdateField> | null;
  divisor: number | null;
  fields: readonly ProductPriceUpdateField[];
  showTarget?: boolean;
};

export default function PriceUpdatePreview({ source, target, divisor, fields, showTarget = false }: Props) {
  const { t, i18n } = useTranslation("business");
  const currency = useMemo(() => new Intl.NumberFormat(i18n.language.startsWith("en") ? "en-US" : "es-CL", {
    style: "currency", currency: "CLP",
  }), [i18n.language]);
  const preview = previewPriceUpdate(source, divisor, fields);
  const amount = (value: number | null) => value === null ? t("invoice_match_no_value") : currency.format(value);

  return <PreviewPanel aria-live="polite">
    <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("price_update.preview")}</Typography>
    {target && showTarget && <Typography variant="body2" sx={{ fontWeight: 600 }}>
      {[target.name, target.barcode].filter(Boolean).join(" · ")}
    </Typography>}
    {(!target || !preview.length) && <Typography variant="body2" color="text.secondary">{t("price_update.preview_empty")}</Typography>}
    {target && preview.map(({ key, label, origin, amount: next }) => <Box key={key}>
      <Typography variant="body2">{t(label)}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t("price_update.preview_value", { current: amount(productPrice(target[key])), next: amount(next) })}
      </Typography>
      {next !== null && <Typography variant="caption" color="text.secondary">
        {t("price_update.calculation", { source: amount(origin), divisor, next: amount(next) })}
      </Typography>}
    </Box>)}
    {divisor !== null && divisor > 0 && preview.some(item => item.amount === null) && (
      <Typography variant="body2" color="error.main">{t("price_update.calculation_invalid")}</Typography>
    )}
  </PreviewPanel>;
}
