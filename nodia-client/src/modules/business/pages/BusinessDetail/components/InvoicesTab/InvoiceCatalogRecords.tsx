import { Box, Button, IconButton, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { useTranslation } from "react-i18next";
import { compactTableColors } from "@nodia/ui-preferences/theme";
import type { MouseEvent } from "react";
import { CatalogTableScroll } from "../../../../../generalSettings/catalogStyles";
import { InvoiceMobileCard } from "../../../../components/BusinessMobileCards/BusinessMobileCards";
import { formatClp } from "../../../../infrastructure/salesPolicies";
import type { InvoiceEntity } from "../../../../infrastructure/types";
import { StatusDot } from "../../styles";

export type InvoiceRowAction = "menu" | "preview";
type Props = {
  invoices: InvoiceEntity[];
  mobile: boolean;
  disabled: boolean;
  triggerId: (invoice: InvoiceEntity, action: InvoiceRowAction) => string;
  menuId: string;
  openMenuInvoiceId?: string;
  formatDate: (value?: string) => string;
  onPreview: (invoice: InvoiceEntity) => void;
  onCopy: (invoice: InvoiceEntity) => void;
  onMenu: (event: MouseEvent<HTMLButtonElement>, invoice: InvoiceEntity) => void;
};

export default function InvoiceCatalogRecords({
  invoices, mobile, disabled, triggerId, menuId, openMenuInvoiceId, formatDate, onPreview, onCopy, onMenu,
}: Props) {
  const { t, i18n } = useTranslation(["business", "core", "layout"]);
  const actions = (invoice: InvoiceEntity) => <IconButton
    id={triggerId(invoice, "menu")} disabled={disabled} sx={{ width: 44, height: 44 }}
    data-testid={`invoice-actions-btn-${invoice.id}`}
    aria-label={t("layout:mobile_cards.actions", { name: invoice.code || t("business:invoice_without_code") })}
    aria-haspopup="menu"
    aria-expanded={invoice.id === openMenuInvoiceId}
    aria-controls={invoice.id === openMenuInvoiceId ? menuId : undefined}
    onClick={(event) => onMenu(event, invoice)}
  >
    <MoreVertOutlined fontSize="small" />
  </IconButton>;

  if (mobile) return <Box>
    {invoices.map((invoice) => <InvoiceMobileCard
      key={invoice.id} invoice={invoice} disabled={disabled} formatDate={formatDate}
      onPreview={onPreview} actionsTrigger={actions(invoice)}
      previewTriggerId={triggerId(invoice, "preview")}
    />)}
  </Box>;

  return <CatalogTableScroll tabIndex={0} role="region" aria-label={t("business:invoices_results_label")}
    sx={theme => ({
      "& .MuiTableCell-root[data-invoice-actions]": {
        position: "sticky", insetInlineEnd: 0, zIndex: 1,
        backgroundColor: compactTableColors(theme).surface,
        borderInlineStart: 1, borderColor: "divider", minWidth: 88, whiteSpace: "nowrap",
        "&.MuiTableCell-head": { backgroundColor: compactTableColors(theme).header },
      },
    })}>
    <Table>
      <TableHead>
        <TableRow>
          <TableCell>{t("business:invoice_document_column")}</TableCell>
          <TableCell>{t("business:invoice_issue_date_col")}</TableCell>
          <TableCell align="right">{t("business:invoice_total")}</TableCell>
          <TableCell>{t("business:invoice_path")}</TableCell>
          <TableCell align="center">{t("business:invoice_view_file_column")}</TableCell>
          <TableCell align="right" data-invoice-actions>{t("core:actions")}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {invoices.map((invoice) => {
          const status = t(invoice.is_active ? "business:status_active" : "business:status_inactive");
          return <TableRow key={invoice.id} hover data-testid={`invoice-row-${invoice.id}`}>
            <TableCell sx={{ minWidth: 180 }}>
              <Box sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 0.75, alignItems: "center" }}>
                <Tooltip title={status}>
                  <Box component="span" role="img" aria-label={status} tabIndex={0} sx={{
                    display: "inline-flex", justifySelf: "start", p: 0.5, borderRadius: "50%",
                    "&:focus-visible": { outline: "2px solid", outlineColor: "text.primary" },
                  }}>
                    <StatusDot active={invoice.is_active} aria-hidden="true" sx={invoice.is_active ? undefined : {
                      backgroundColor: "transparent", border: "1px solid", borderColor: "error.main",
                    }} />
                  </Box>
                </Tooltip>
                <Typography component="h3" aria-label={invoice.code ? undefined : t("business:invoice_without_code")}
                  sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{invoice.code || "-"}</Typography>
                <Typography color="text.secondary" variant="body2" sx={{ gridColumn: 2 }}>{invoice.provider?.name ?? "—"}</Typography>
              </Box>
            </TableCell>
            <TableCell sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
              {formatDate(invoice.data?.issue_date || invoice.created_at)}
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
              {formatClp(invoice.total_amount, i18n.language)}
            </TableCell>
            <TableCell>
              {invoice.path_storage ? <Button
                startIcon={<ContentCopyOutlined fontSize="small" />} disabled={disabled} onClick={() => onCopy(invoice)}
                aria-label={`${t("business:invoice_copy_path_tooltip")}: ${invoice.path_storage}`}
                data-testid={`invoice-path-btn-${invoice.id}`} sx={{ minHeight: 44, maxWidth: 210, justifyContent: "flex-start" }}
              >
                <Typography component="span" variant="body2" noWrap>
                  {invoice.path_storage.split("/").pop() || invoice.path_storage}
                </Typography>
              </Button> : "—"}
            </TableCell>
            <TableCell align="center">
              {invoice.path_storage ? <IconButton
                id={triggerId(invoice, "preview")} color="primary" disabled={disabled}
                aria-label={t("business:invoice_view_file_tooltip")} data-testid={`invoice-view-file-btn-${invoice.id}`}
                onClick={() => onPreview(invoice)} sx={{ width: 44, height: 44 }}
              >
                <VisibilityOutlined fontSize="small" />
              </IconButton> : "—"}
            </TableCell>
            <TableCell align="right" data-invoice-actions>{actions(invoice)}</TableCell>
          </TableRow>;
        })}
      </TableBody>
    </Table>
  </CatalogTableScroll>;
}
