import { Box, Chip, Typography, useTheme } from "@mui/material";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatStock } from "../../infrastructure/productStock";
import { formatClp } from "../../infrastructure/salesPolicies";
import EditOutlined from "@mui/icons-material/EditOutlined";
import LinkOutlined from "@mui/icons-material/LinkOutlined";
import CalculateOutlined from "@mui/icons-material/CalculateOutlined";
import BlockOutlined from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import ContactsOutlined from "@mui/icons-material/ContactsOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import type { MobileCardAction, MobileCardLinkAction } from "../../../../components/MobileRecordCard/MobileRecordCard";
import type { ProductDetailLink } from "../../infrastructure/productDetailNavigation";
import type {
  ProviderEntity,
  ProductEntity,
  ProductLogEntity,
  InvoiceEntity,
} from "../../infrastructure/types";
import { calculatePriceDiff, priceMeasurementsComparable } from "../../pages/BusinessDetail/components/ProductsTab/helpers";
import { zeroSalePriceSx } from "../../pages/BusinessDetail/components/ProductsTab/productRowStyles";
import ProductImageThumbnail from "../../pages/BusinessDetail/components/ProductsTab/components/ProductImageThumbnail";
import ProductBarcodeIndicator from "../../pages/BusinessDetail/components/ProductsTab/components/ProductBarcodeIndicator";
import ProductSalePrice from "../../pages/BusinessDetail/components/ProductsTab/components/ProductSalePrice";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
import { providerInvoiceFields, readProviderInvoiceField } from "../../infrastructure/providerInvoiceFields";

function Status({ active }: { active: boolean }) {
  const { t } = useTranslation("business");
  return (
    <Chip
      size="small"
      color={active ? "success" : "default"}
      label={t(active ? "status_active" : "status_inactive")}
    />
  );
}
function useRecordActions<T extends { is_active: boolean }>(
  record: T,
  onEdit: (record: T) => void,
  onToggle: (record: T) => void,
  help?: { edit: string; toggle: string },
): MobileCardAction[] {
  const { t } = useTranslation("business");
  return [
    {
      key: "edit",
      label: t("action_update"),
      help: help?.edit,
      icon: <EditOutlined />,
      onClick: () => onEdit(record),
    },
    {
      key: "toggle",
      label: t(record.is_active ? "action_deactivate" : "action_activate"),
      help: help?.toggle,
      icon: record.is_active ? (
        <BlockOutlined color="error" />
      ) : (
        <CheckCircleOutlined color="success" />
      ),
      onClick: () => onToggle(record),
    },
  ];
}
export function ProviderMobileCard({
  provider,
  disabled,
  onContacts,
  actionsTrigger,
  contactsTriggerId,
  contactsLoading,
}: {
  provider: ProviderEntity;
  disabled: boolean;
  onContacts: (provider: ProviderEntity) => void;
  actionsTrigger: ReactNode;
  contactsTriggerId?: string;
  contactsLoading?: boolean;
}) {
  const { t } = useTranslation("business");
  const { editorial } = useTheme();
  return (
    <MobileRecordCard
      title={provider.name}
      status={<Status active={provider.is_active} />}
      disabled={disabled}
      fields={[
        { key: "id", label: t("provider_id"), value: provider.id },
        { key: "tax", label: t("provider_tax"), value: `${provider.tax}%` },
        ...(provider.use_ocr === true ? providerInvoiceFields : []).map((key) => {
          const { value, instructions } = readProviderInvoiceField(provider.fields?.[key]);
          return {
            key,
            label: t(`provider_col_${key}`),
            fullWidth: Boolean(instructions),
            value: (
              <>
                {value || t("no_info")}
                {instructions && (
                  <Box
                    component="span"
                    sx={{
                      display: "block",
                      color: "text.secondary",
                      fontSize: "0.75rem",
                    }}
                  >
                    {t("mapping_field_instructions_label")}: {instructions}
                  </Box>
                )}
              </>
            ),
          };
        }),
      ]}
      actionsTrigger={actionsTrigger}
      primaryActionId={contactsTriggerId}
      primaryActionLoading={contactsLoading}
      sx={editorial ? { "& > .MuiButton-root": { borderRadius: 0 } } : undefined}
      primaryAction={{
        key: "contacts",
        label: t("provider_contacts:contacts"),
        icon: <ContactsOutlined />,
        onClick: () => onContacts(provider),
      }}
    />
  );
}
export function InvoiceMobileCard({
  invoice,
  disabled,
  formatDate,
  onPreview,
  actionsTrigger,
  previewTriggerId,
}: {
  invoice: InvoiceEntity;
  disabled: boolean;
  formatDate: (date?: string) => string;
  onPreview: (invoice: InvoiceEntity) => void;
  actionsTrigger: ReactNode;
  previewTriggerId?: string;
}) {
  const { t, i18n } = useTranslation("business");
  const { editorial } = useTheme();
  return (
    <MobileRecordCard
      title={invoice.code || "-"}
      accessibleTitle={invoice.code ? undefined : t("invoice_without_code")}
      subtitle={invoice.provider?.name}
      status={<Status active={invoice.is_active} />}
      disabled={disabled}
      fields={[
        {
          key: "date",
          label: t("invoice_issue_date_col"),
          value: formatDate(invoice.data?.issue_date || invoice.created_at),
        },
        {
          key: "total",
          label: t("invoice_total"),
          value: formatClp(invoice.total_amount, i18n.language),
        },
        ...(invoice.path_storage ? [{
          key: "path",
          label: t("invoice_path"),
          value: invoice.path_storage.split("/").pop() || invoice.path_storage,
          fullWidth: true,
        }] : []),
      ]}
      actionsTrigger={actionsTrigger}
      primaryActionId={previewTriggerId}
      sx={editorial ? { "& > .MuiButton-root": { borderRadius: 0 } } : undefined}
      primaryAction={
        invoice.path_storage
          ? {
              key: "preview",
              label: t("invoice_view_file_tooltip"),
              icon: <VisibilityOutlined />,
              onClick: () => onPreview(invoice),
            }
          : undefined
      }
    />
  );
}
export function ProductMobileCard({
  product,
  detail,
  actionsTriggerId,
  historical,
  expanded,
  disabled,
  formatDate,
  onExpand,
  onEdit,
  onToggle,
  onImage,
  onHistory,
  onPriceRule,
  onOcrDivision,
}: {
  product: ProductEntity;
  detail?: { shortcut: ReactNode; menuLink: ProductDetailLink; menuTriggerId: string; disabled: boolean };
  actionsTriggerId?: string;
  historical?: ProductLogEntity | null;
  expanded: boolean;
  disabled: boolean;
  formatDate: (date?: string) => string;
  onExpand: () => void;
  onEdit: (product: ProductEntity) => void;
  onToggle: (product: ProductEntity) => void;
  onImage?: (product: ProductEntity) => void;
  onHistory?: (product: ProductEntity) => void;
  onPriceRule?: (product: ProductEntity) => void;
  onOcrDivision?: (product: ProductEntity) => void;
}) {
  const { t, i18n } = useTranslation("business");
  const { editorial } = useTheme();
  const baseActions = useRecordActions(product, onEdit, onToggle, {
    edit: t("product_menu_help.edit"),
    toggle: t(product.is_active ? "product_menu_help.deactivate" : "product_menu_help.activate"),
  });
  const detailAction: MobileCardLinkAction | undefined = detail && {
    key: "product-detail",
    label: t("product_detail_open"),
    help: t("product_menu_help.open_detail"),
    icon: <ArrowForwardOutlined />,
    link: detail.menuLink,
    disabled: detail.disabled,
  };
  const historyAction: MobileCardAction | undefined = onHistory && {
    key: "product-history",
    label: t("product_history.action"),
    help: t("product_menu_help.history"),
    icon: <HistoryOutlined />,
    onClick: () => onHistory(product),
  };
  const ocrAction: MobileCardAction | undefined = onOcrDivision && product.version !== undefined ? {
    key: "ocr-division",
    label: t("invoice_price_division.catalog_action"),
    help: t("product_menu_help.configure_invoice"),
    icon: <CalculateOutlined />,
    onClick: () => onOcrDivision(product),
  } : undefined;
  const ruleAction: MobileCardAction | undefined = onPriceRule && {
    key: "price-rule",
    label: t("price_update.action"),
    help: t("product_menu_help.update_other"),
    icon: <LinkOutlined />,
    onClick: () => onPriceRule(product),
  };
  const actions = [detailAction, ...baseActions, historyAction, ocrAction, ruleAction]
    .filter((action) => action !== undefined);
  const comparable = !historical || priceMeasurementsComparable(product, historical);
  const diff = comparable ? calculatePriceDiff(product.sale_price, historical?.sale_price) : null;
  const fields = (item: ProductEntity | ProductLogEntity, current = false) => {
    const alias = item.alias?.trim();
    const identification = [
      { key: "barcode", label: t("pos.barcode"), value: !current && item.barcode === undefined ? "—" : <ProductBarcodeIndicator barcode={item.barcode} /> },
      { key: "code", label: t("product_invoice_code"), value: item.code ?? "—" },
      ...(!editorial || (alias && alias !== item.name)
        ? [{ key: "alias", label: t("product_alias"), value: alias || "—", fullWidth: true }]
        : []),
    ];
    const amounts = [
      {
        key: "cost", label: t("product_cost_tax"), fullWidth: !editorial,
        value: editorial ? formatClp(item.cost_price_tax, i18n.language) : `$${Number(item.cost_price_tax).toLocaleString()}`,
      },
      {
        key: "price", label: t("product_sale_price"),
        value: <ProductSalePrice measurementUnit={item.measurement_unit} salePrice={item.sale_price} offerPrice={current ? item.offer_price : undefined} offerEnabled={current && item.is_offer_enabled === true} />,
        fullWidth: !editorial,
      },
      {
        key: "stock", label: t("product_stock"),
        value: editorial && item.track_stock === false ? t("stock_tracking.untracked") : formatStock(item, i18n.language),
      },
    ];
    const updated = {
      key: "updated", label: t("product_updated_at"),
      value: formatDate(item.updated_at || item.created_at), fullWidth: true,
    };
    return editorial ? [...amounts, ...identification, updated] : [...identification, ...amounts, updated];
  };
  const publication = typeof product.is_publish === "boolean" && t(product.is_publish ? "publication.published" : "publication.unpublished");
  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <MobileRecordCard
        title={product.name}
        leadingAction={detail?.shortcut}
        actionsTriggerId={actionsTriggerId ?? detail?.menuTriggerId}
        actionsMenuSx={editorial ? clientEditorialTypography : undefined}
        status={editorial ? (
          <Typography variant="body2" color="text.secondary">
            {t(product.is_active ? "status_active" : "status_inactive")}
          </Typography>
        ) : <Status active={product.is_active} />}
        disabled={disabled}
        sx={product.sale_price === 0 ? zeroSalePriceSx : undefined}
        fields={[
          ...(!editorial && onImage ? [{ key: "image", label: t("pos.image_column"), value: <ProductImageThumbnail name={product.name} image={product.image} disabled={disabled} onOpen={() => onImage(product)} />, fullWidth: true }] : []),
          ...fields(product, true),
          ...(editorial && publication ? [{ key: "publication", label: t("publication.label"), value: publication }] : []),
          ...(editorial && onImage ? [{ key: "image", label: t("pos.image_column"), value: <ProductImageThumbnail name={product.name} image={product.image} disabled={disabled} onOpen={() => onImage(product)} /> }] : []),
          {
            key: "provider",
            label: t("product_provider"),
            value: product.provider?.name ?? "—",
            fullWidth: true,
          },
          ...(diff
            ? [
                {
                  key: "change",
                  label: t(
                    diff.isIncrease
                      ? "price_change_increased"
                      : "price_change_decreased",
                  ),
                  value: `${diff.isIncrease ? "+" : "−"}${diff.percent}%`,
                },
              ]
            : []),
        ]}
        actions={actions}
        primaryAction={
          historical
            ? {
                key: "history",
                label: t(
                  expanded
                    ? "collapse_historical_tooltip"
                    : "expand_historical_tooltip",
                ),
                icon: <HistoryOutlined />,
                onClick: onExpand,
              }
            : undefined
        }
      />
      {expanded && historical && (
        <MobileRecordCard
          title={`${t("historical_badge")} · ${historical.name}`}
          fields={fields(historical)}
        />
      )}
    </Box>
  );
}
