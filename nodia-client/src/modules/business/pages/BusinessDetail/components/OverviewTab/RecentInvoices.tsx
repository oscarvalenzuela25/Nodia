import { useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box, Button, IconButton, LinearProgress, ListItemIcon, ListItemText,
  Menu, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, Tooltip,
  useMediaQuery, useTheme,
} from "@mui/material";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import MobileRecordCard from "../../../../../../components/MobileRecordCard";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { RecordCardSkeleton, TableSkeleton } from "../../../../../../components/skeletons";
import type { InvoiceEntity } from "../../../../infrastructure/types";
import { useInvoices } from "../../../../infrastructure/useServices";
import { StatusDot } from "../../styles";
import InvoicePreviewModal from "../InvoicesTab/components/InvoicePreviewModal/InvoicePreviewModal";
import { formatOverviewInvoiceDate, isOverviewScopeError, overviewLocale } from "./overviewValues";
import { OverviewCaption, OverviewHeader, OverviewHeading, OverviewInvoiceScroll, OverviewPanel } from "./styles";

type Props = {
  businessId: string;
  onOpenInvoices?: () => void;
  onOpenNewInvoice?: () => void;
};

type InvoiceMenu = { anchor: HTMLButtonElement; invoice: InvoiceEntity };
type Preview = { open: boolean; invoice: InvoiceEntity; origin: HTMLElement | null };

export default function RecentInvoices({ businessId, onOpenInvoices, onOpenNewInvoice }: Props) {
  const { t, i18n } = useTranslation();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const retryFocus = useRef<HTMLElement | null>(null);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const locale = overviewLocale(i18n.resolvedLanguage ?? i18n.language);
  const [menu, setMenu] = useState<InvoiceMenu>();
  const [preview, setPreview] = useState<Preview>();
  const recent = useInvoices({
    page: 1,
    limit: 10,
    q: { business_id_eq: businessId, is_active_eq: true, s: "created_at desc" },
  });
  const scopeError = isOverviewScopeError(recent.error);
  const data = scopeError ? undefined : recent.data;
  const validPage = Array.isArray(data?.data) && data.data.every((invoice) => invoice?.business_id === businessId);
  const invoices = validPage ? data.data.filter((invoice) => invoice.is_active).slice(0, 10) : [];
  const error = recent.isError || Boolean(data && !validPage);
  const busy = recent.isLoading || recent.isFetching;
  const currentMenu = mobile ? undefined : invoices.find((invoice) => invoice.id === menu?.invoice.id);
  if (menu && !currentMenu) setMenu(undefined);
  if (scopeError && preview?.open) setPreview({ ...preview, open: false });

  useLayoutEffect(() => {
    const previous = retryFocus.current;
    if (busy || !previous) return;
    retryFocus.current = null;
    const { activeElement, body } = previous.ownerDocument;
    if (activeElement === body || activeElement === previous) {
      (previous.isConnected ? previous : heading.current)?.focus({ preventScroll: true });
    }
  }, [busy, recent.dataUpdatedAt, recent.errorUpdatedAt]);

  const retry = () => {
    const active = heading.current?.ownerDocument.activeElement;
    if (active instanceof HTMLButtonElement) retryFocus.current = active;
    void recent.refetch({ cancelRefetch: false });
  };

  const openPreview = (invoice: InvoiceEntity, origin: HTMLElement | null) => {
    if (!busy && invoice.path_storage) setPreview({ invoice, open: true, origin });
  };
  const closePreview = () => {
    if (preview) setPreview({ ...preview, open: false });
  };
  const finishPreview = () => {
    const origin = preview?.origin;
    setPreview(undefined);
    (origin?.isConnected && !origin.matches(":disabled") ? origin : heading.current)?.focus({ preventScroll: true });
  };

  const copyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      sileo.success({ title: t("business:invoice_path_copied_toast"), description: path });
    } catch {
      sileo.error({ title: t("core:server_error_toast") });
    }
  };
  const status = (invoice: InvoiceEntity) => (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
      <StatusDot active={invoice.is_active} aria-hidden />
      {t(invoice.is_active ? "business:status_active" : "business:status_inactive")}
    </Box>
  );
  const amount = (invoice: InvoiceEntity) => Number.isSafeInteger(invoice.total_amount)
    ? `$${invoice.total_amount.toLocaleString(locale)}`
    : "—";
  const date = (invoice: InvoiceEntity) => formatOverviewInvoiceDate(invoice.data?.issue_date || invoice.created_at, locale);
  const headers = [
    { header: t("business:invoice_code") },
    { header: t("business:invoice_provider") },
    { align: "right", header: t("business:invoice_total") },
    { header: t("business:invoice_issue_date_col") },
    { header: t("business:invoice_path") },
    { align: "center", header: t("business:invoice_view_file_column") },
    { align: "center", header: t("business:active_label") },
    { align: "right", header: t("core:actions") },
  ] as const;

  return (
    <OverviewPanel aria-labelledby={`${id}-heading`} aria-busy={busy} sx={{ rowGap: { sm: 2 } }}>
      <OverviewHeader>
        <OverviewHeading id={`${id}-heading`} ref={heading} tabIndex={-1}>
          {t("business:recent_invoices_title")}
        </OverviewHeading>
        {onOpenInvoices && (
          <Button variant="text" endIcon={<ArrowForward fontSize="small" />} onClick={onOpenInvoices}>
            {t("business:view_all_invoices")}
          </Button>
        )}
      </OverviewHeader>
      {onOpenNewInvoice && (
        <Button variant="outlined" disabled={busy || error} onClick={onOpenNewInvoice}
          sx={{ minHeight: 44, justifySelf: { xs: "stretch", sm: "start" } }}>
          {t("business:new_invoice_btn")}
        </Button>
      )}
      <QueryErrorAlert isError={error} isFetching={recent.isFetching} onRetry={retry} />
      {recent.isFetching && !recent.isLoading && <LinearProgress sx={{ height: 2 }} />}
      <Skeleton loading={recent.isLoading} fallback={mobile ? <RecordCardSkeleton rows={2} /> : <TableSkeleton columns={[...headers]} rows={4} />}>
        {!recent.isLoading && !invoices.length && !error && (
          <OverviewCaption>{t("business:invoices_empty_desc")}</OverviewCaption>
        )}
        {invoices.length > 0 && (mobile ? (
          <Box sx={{ display: "grid", gap: 0.5, minWidth: 0 }}>
            {invoices.map((invoice) => (
              <MobileRecordCard
                key={invoice.id}
                title={invoice.code || "—"}
                accessibleTitle={invoice.code ? undefined : t("business:invoice_without_code")}
                status={status(invoice)}
                disabled={busy}
                sx={{ border: 0, borderBottom: "1px solid", borderColor: "divider", borderRadius: 0,
                  backgroundColor: "transparent", px: 0, "& .MuiButton-root": { borderRadius: 0 } }}
                fields={[
                  { key: "provider", label: t("business:invoice_provider"), value: invoice.provider?.name ?? "—" },
                  { key: "total", label: t("business:invoice_total"), value: amount(invoice) },
                  { key: "date", label: t("business:invoice_issue_date_col"), value: date(invoice) },
                  { key: "path", label: t("business:invoice_path"), value: invoice.path_storage || "—", fullWidth: true },
                ]}
                actions={invoice.path_storage ? [{
                  key: "copy",
                  label: t("business:invoice_copy_path_tooltip"),
                  icon: <ContentCopyOutlined />,
                  onClick: () => void copyPath(invoice.path_storage),
                }] : undefined}
                primaryAction={invoice.path_storage ? {
                  key: "preview",
                  label: t("business:invoice_view_file_tooltip"),
                  icon: <VisibilityOutlined />,
                  onClick: () => {
                    const active = heading.current?.ownerDocument.activeElement;
                    openPreview(invoice, active instanceof HTMLButtonElement ? active : null);
                  },
                } : undefined}
              />
            ))}
          </Box>
        ) : (
          <OverviewInvoiceScroll tabIndex={0} role="region" aria-labelledby={`${id}-heading`} data-testid="recent-invoices-scroll-panel">
            <Table size="small" sx={{ minWidth: 840 }}>
              <TableHead><TableRow>
                {headers.map(({ header, ...attributes }) => <TableCell key={header} {...attributes}>{header}</TableCell>)}
              </TableRow></TableHead>
              <TableBody>
                {invoices.map((invoice) => {
                  const fileName = invoice.path_storage.split("/").pop() || invoice.path_storage;
                  const menuId = `${id}-action-${invoice.id}`;
                  return (
                    <TableRow key={invoice.id} hover>
                      <TableCell sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{invoice.code || "—"}</TableCell>
                      <TableCell sx={{ overflowWrap: "anywhere" }}>{invoice.provider?.name ?? "—"}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", fontWeight: 600 }}>{amount(invoice)}</TableCell>
                      <TableCell sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{date(invoice)}</TableCell>
                      <TableCell>
                        {fileName ? <Tooltip title={fileName}>
                          <Button variant="text" size="small" startIcon={<ContentCopyOutlined />} disabled={busy}
                            aria-label={`${t("business:invoice_copy_path_tooltip")} ${fileName}`}
                            onClick={() => void copyPath(invoice.path_storage)}
                            sx={{ minHeight: 44, maxWidth: 190, textAlign: "left" }}
                            data-testid={`invoice-path-btn-${invoice.id}`}>
                            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fileName}</Box>
                          </Button>
                        </Tooltip> : "—"}
                      </TableCell>
                      <TableCell align="center">
                        {fileName ? <Tooltip title={t("business:invoice_view_file_tooltip")}>
                          <IconButton aria-label={t("business:invoice_view_file_tooltip")} color="primary" disabled={busy}
                            onClick={(event) => openPreview(invoice, event.currentTarget)}
                            data-testid={`invoice-view-file-btn-${invoice.id}`}
                            sx={{ width: 44, height: 44 }}>
                            <VisibilityOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip> : "—"}
                      </TableCell>
                      <TableCell align="center" sx={{ whiteSpace: "nowrap" }}>{status(invoice)}</TableCell>
                      <TableCell align="right">
                        <IconButton id={menuId} aria-label={t("core:actions")} aria-haspopup="menu" disabled={busy}
                          aria-expanded={currentMenu?.id === invoice.id}
                          aria-controls={currentMenu?.id === invoice.id ? `${id}-menu` : undefined}
                          onClick={(event) => setMenu({ invoice, anchor: event.currentTarget })}
                          data-testid={`invoice-actions-btn-${invoice.id}`} sx={{ width: 44, height: 44 }}>
                          <MoreVertOutlined fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </OverviewInvoiceScroll>
        ))}
      </Skeleton>

      {/* 3-Dots Action Menu for Invoices */}
      <Menu anchorEl={menu?.anchor} open={Boolean(currentMenu)} onClose={() => setMenu(undefined)}
        slotProps={{
          list: { id: `${id}-menu`, "aria-labelledby": menu?.anchor.id, sx: { "& .MuiMenuItem-root": { minHeight: 44 } } },
          paper: { sx: { minWidth: 180 } },
        }}>
        {currentMenu?.path_storage && (
          <MenuItem disabled={busy} data-testid="menu-item-preview-invoice" onClick={() => {
            openPreview(currentMenu, menu?.anchor ?? null);
            setMenu(undefined);
          }}>
            <ListItemIcon><VisibilityOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>{t("business:invoice_view_file_tooltip")}</ListItemText>
          </MenuItem>
        )}
        {currentMenu?.path_storage && (
          <MenuItem disabled={busy} data-testid="menu-item-copy-path" onClick={() => {
            void copyPath(currentMenu.path_storage);
            setMenu(undefined);
          }}>
            <ListItemIcon><ContentCopyOutlined fontSize="small" /></ListItemIcon>
            <ListItemText>{t("business:invoice_copy_path_tooltip")}</ListItemText>
          </MenuItem>
        )}
        {onOpenInvoices && (
          <MenuItem data-testid="menu-item-view-all-invoices" onClick={() => {
            setMenu(undefined);
            onOpenInvoices();
          }}>
            <ListItemIcon><ArrowForward fontSize="small" /></ListItemIcon>
            <ListItemText>{t("business:view_all_invoices")}</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {/* Preview Invoice File Modal */}
      {preview && (
        <InvoicePreviewModal
          key={preview.invoice.id}
          open={preview.open}
          onClose={closePreview}
          onExited={finishPreview}
          invoice={scopeError ? null : preview.invoice}
        />
      )}
    </OverviewPanel>
  );
}
