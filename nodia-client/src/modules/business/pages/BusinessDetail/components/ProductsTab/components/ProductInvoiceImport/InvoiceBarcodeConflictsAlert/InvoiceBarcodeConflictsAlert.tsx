import { useRef } from "react";
import { AlertTitle, Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { InvoiceBarcodeConflict } from "../invoiceBarcodeConflicts";
import { BarcodeAlert, ConflictDetails, ConflictLayout, ConflictList, StickyNotice } from "./styles";

interface Props {
  conflicts: readonly InvoiceBarcodeConflict[];
  unresolved?: boolean;
  onJumpToRow: (rowIndex: number, noticeHeight: number) => void;
}

export default function InvoiceBarcodeConflictsAlert({ conflicts, unresolved = false, onJumpToRow }: Props) {
  const { t } = useTranslation("business", { keyPrefix: "invoice_barcode_conflicts" });
  const noticeRef = useRef<HTMLDivElement>(null);
  const [first, ...remaining] = conflicts;

  const formatProvider = (providerId: InvoiceBarcodeConflict["providerId"]) => {
    if (providerId === null) return t("unassigned_provider");
    return providerId ? t("provider_id", { id: providerId }) : t("unknown_provider");
  };

  const renderDescription = ({ rowIndex, barcode, providerId, match }: InvoiceBarcodeConflict) => {
    const provider = formatProvider(match.providerId);
    const ownerMessage = match.kind === "row"
      ? t("draft_owner", { row: match.rowIndex + 1, provider })
      : match.rowIndex === undefined
        ? t("catalog_owner", { product: match.name, id: match.productId, provider })
        : t("catalog_row_owner", { row: match.rowIndex + 1, product: match.name, id: match.productId, provider });
    return <>
      <Typography variant="body2" component="p" sx={{ fontWeight: 600 }}>
        {t("row", { row: rowIndex + 1, barcode, provider: formatProvider(providerId) })}
      </Typography>
      <Typography variant="body2" component="p">{ownerMessage}</Typography>
    </>;
  };

  const jumpButton = (rowIndex: number) => (
    <Button color="error" variant="outlined" size="small"
      onClick={() => onJumpToRow(rowIndex, noticeRef.current?.offsetHeight ?? 0)}>
      {t("jump_to_row", { row: rowIndex + 1 })}
    </Button>
  );

  return (
    <StickyNotice ref={noticeRef} data-visible={Boolean(first || unresolved)}>
      <Box role="status" aria-atomic="true">
        {first ? (
          <BarcodeAlert role="presentation" severity="error">
            <ConflictLayout>
              <Box>
                <AlertTitle sx={{ mb: 0.25 }}>{t("title")}</AlertTitle>
                {renderDescription(first)}
              </Box>
              {jumpButton(first.rowIndex)}
              {remaining.length > 0 && <ConflictDetails>
                <summary>{t("more_conflicts", { count: remaining.length })}</summary>
                <ConflictList>
                  {remaining.map(conflict => <li key={conflict.rowIndex}>
                    {renderDescription(conflict)}
                    {jumpButton(conflict.rowIndex)}
                  </li>)}
                </ConflictList>
              </ConflictDetails>}
            </ConflictLayout>
          </BarcodeAlert>
        ) : unresolved && <BarcodeAlert role="presentation" severity="error">{t("unresolved")}</BarcodeAlert>}
      </Box>
    </StickyNotice>
  );
}
