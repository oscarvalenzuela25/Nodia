import { AlertTitle, Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { InvoiceBarcodeConflict } from "../invoiceBarcodeConflicts";
import { BarcodeAlert, ConflictList } from "./styles";

interface Props {
  conflicts: readonly InvoiceBarcodeConflict[];
  unresolved?: boolean;
}

export default function InvoiceBarcodeConflictsAlert({ conflicts, unresolved = false }: Props) {
  const { t } = useTranslation("business", { keyPrefix: "invoice_barcode_conflicts" });

  const formatProvider = (providerId: InvoiceBarcodeConflict["providerId"]) => {
    if (providerId === null) return t("unassigned_provider");
    return providerId ? t("provider_id", { id: providerId }) : t("unknown_provider");
  };

  return <Box role="status" aria-atomic="true">
    {conflicts.length > 0 ? (
      <BarcodeAlert role="presentation" severity="error">
        <AlertTitle>{t("title")}</AlertTitle>
        <ConflictList>
          {conflicts.map(({ rowIndex, barcode, providerId, match }) => {
            const provider = formatProvider(match.providerId);
            const ownerMessage = match.kind === "row"
              ? t("draft_owner", { row: match.rowIndex + 1, provider })
              : match.rowIndex === undefined
                ? t("catalog_owner", { product: match.name, id: match.productId, provider })
                : t("catalog_row_owner", { row: match.rowIndex + 1, product: match.name, id: match.productId, provider });
            return <li key={rowIndex}>
              <Typography variant="body2" component="p" sx={{ fontWeight: 600 }}>
                {t("row", { row: rowIndex + 1, barcode, provider: formatProvider(providerId) })}
              </Typography>
              <Typography variant="body2" component="p">{ownerMessage}</Typography>
            </li>;
          })}
        </ConflictList>
      </BarcodeAlert>
    ) : unresolved && <BarcodeAlert role="presentation" severity="error">{t("unresolved")}</BarcodeAlert>}
  </Box>;
}
