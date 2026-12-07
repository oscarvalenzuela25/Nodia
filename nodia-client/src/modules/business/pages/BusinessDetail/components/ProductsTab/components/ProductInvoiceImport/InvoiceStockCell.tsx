import { useId } from "react";
import { Box, IconButton, TableCell, Tooltip, Typography } from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import SyncAltOutlinedIcon from "@mui/icons-material/SyncAltOutlined";
import { visuallyHidden } from "@mui/utils";
import { useTranslation } from "react-i18next";
import TextInput from "../../../../../../../../components/inputs/TextInput";
import { invoiceStockQuantity, type evaluateInvoiceStock, type InvoiceStockReview } from "./invoiceStock";

export type InvoiceStockEdit = Partial<Pick<InvoiceStockReview, "quantity" | "mode">>;

type StockFieldProps = {
  name: string;
  invoicedQuantity: number;
  review: InvoiceStockReview;
  result: ReturnType<typeof evaluateInvoiceStock>;
  disabled: boolean;
  onChange: (change: InvoiceStockEdit) => void;
};

type StockCellProps = Omit<StockFieldProps, "review"> & { review?: InvoiceStockReview };

export default function InvoiceStockCell({ review, ...props }: StockCellProps) {
  return <TableCell align="left" sx={{ minWidth: 160 }}>
    {review?.tracking ? <InvoiceStockField {...props} review={review} compact /> : "—"}
  </TableCell>;
}

export function InvoiceStockField({
  name, invoicedQuantity, review, result, disabled, onChange, compact = false,
}: StockFieldProps & { compact?: boolean }) {
  const { t, i18n } = useTranslation("business");
  const inputId = useId();

  const descriptionId = `${inputId}-description`;
  const errorId = `${inputId}-error`;
  const mode = t(review.mode === "add" ? "ocr_stock_add" : "ocr_stock_replace");
  const format = (value: number | null) => value === null ? "—" :
    value.toLocaleString(i18n.language, { maximumFractionDigits: 3 });

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "flex-end", gap: 0.5 }}>
        <Box sx={compact
          ? { position: "relative", fontSize: "0.875rem", width: "calc(14ch + 28px)", flexShrink: 0 }
          : { minWidth: 0, flex: 1 }}>
          {compact && <Box component="label" htmlFor={inputId} sx={visuallyHidden}>
            {t("ocr_stock_amount")}
          </Box>}
          <TextInput
            id={inputId}
            label={compact ? undefined : t("ocr_stock_amount")}
            inputMode="decimal"
            value={invoiceStockQuantity(review, invoicedQuantity)}
            disabled={disabled}
            error={Boolean(result.error)}
            aria-describedby={result.error ? errorId : descriptionId}
            onChange={(event) => onChange({ quantity: event.target.value })}
          />
        </Box>
        <Tooltip title={mode}>
          <Box component="span" sx={{ display: "inline-flex" }}>
            <IconButton
              type="button"
              aria-label={t("ocr_stock_mode_for_product", { mode, name })}
              disabled={disabled}
              onClick={() => onChange({
                mode: review.mode === "add" ? "replace" : "add",
                ...(review.quantity === null ? { quantity: "0" } : {}),
              })}
              sx={{ width: 44, height: 44 }}
            >
              {review.mode === "add" ? <AddOutlinedIcon /> : <SyncAltOutlinedIcon />}
            </IconButton>
          </Box>
        </Tooltip>
      </Box>
      {result.error && (
        <Typography id={errorId} component="p" variant="caption" color="error" sx={{ mt: 0.5 }}>
          {t(result.error)}
        </Typography>
      )}
      <Typography id={descriptionId} variant="caption" color="text.secondary" sx={{ display: "block" }}>
        {mode} · {t("ocr_stock_current", { balance: format(review.observedBalance) })}
        {!result.error && result.projectedBalance !== undefined &&
          <> · {t("ocr_stock_projected", { balance: format(result.projectedBalance) })}</>}
      </Typography>
      {!result.error && result.action && result.multiplier !== undefined && (
        <Typography component="p" variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {t("invoice_stock_multiplier.preview", {
            quantity: invoicedQuantity.toLocaleString(i18n.language, { maximumSignificantDigits: 21 }),
            multiplier: result.multiplier.toLocaleString(i18n.language, { maximumSignificantDigits: 21 }),
            stock: format(result.action.quantity),
          })}
        </Typography>
      )}
    </Box>
  );
}
