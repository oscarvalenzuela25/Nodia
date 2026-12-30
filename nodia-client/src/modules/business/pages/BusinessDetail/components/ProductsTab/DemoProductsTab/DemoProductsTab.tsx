import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Alert, Box, Button, Chip, IconButton, LinearProgress, ListItemIcon, ListItemText, Paper, Stack, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import PowerSettingsNewOutlined from "@mui/icons-material/PowerSettingsNewOutlined";
import PriceChangeOutlined from "@mui/icons-material/PriceChangeOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../../components/ConfirmDialog";
import Filter from "../../../../../../../components/Filter";
import ActiveStatusSelect from "../../../../../../../components/Filter/components/ActiveStatusSelect";
import type { ActiveFilterStatus } from "../../../../../../../components/Filter/components/ActiveStatusSelect/types";
import FilterChips from "../../../../../../../components/Filter/components/FilterChips";
import { TableToolbar } from "../../../../../../../components/TableToolbar";
import InputSearch from "../../../../../../../components/inputs/InputSearch";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../../../../components/inputs/TextInput";
import MenuItemWithHelp, { MenuWithHelp } from "../../../../../../../components/MenuItemWithHelp";
import MobileRecordCard, { type MobileCardAction } from "../../../../../../../components/MobileRecordCard";
import QueryErrorAlert from "../../../../../../../components/QueryErrorAlert";
import { RecordCardSkeleton, TableSkeleton } from "../../../../../../../components/skeletons";
import BusinessPagination from "../../../../../components/BusinessPagination";
import { productAliasUsesName } from "../../../../../infrastructure/productAliases";
import { formatStock, parseStockQuantity } from "../../../../../infrastructure/productStock";
import { formatQuantity } from "../../../../../infrastructure/saleQuantities";
import type { GetProductsParams, ProductEntity, ProductWithLocalPhoto } from "../../../../../infrastructure/types";
import { useCreateProduct, useProducts, useUpdateProduct } from "../../../../../infrastructure/useServices";
import { getDemoProductImage } from "../../../../../infrastructure/demoBusinessCatalog";
import type { DemoProductImageChange } from "../../../../../infrastructure/demoProductImage";
import PriceRuleEditor from "../components/PriceRuleEditor";
import ProductModal, { type ProductFormData } from "../components/ProductModal";
import type { ProductSaveTarget } from "../components/ProductModal/hooks/useDeferredProductSave";
import ProductSalePrice from "../components/ProductSalePrice";
import ProductHistoryDrawer from "../components/ProductHistoryDrawer";
import ProductImageThumbnail from "../components/ProductImageThumbnail";
import ProductImageDraft from "../components/ProductModal/ProductImageDraft";
import { ProductCatalog, ProductCatalogHeading, ProductCatalogResults, ProductCatalogTableScroll } from "../catalogStyles";
import { AppliedCriteria, CatalogFilters } from "./styles";

type Editor = { kind: "create" } | { kind: "edit" | "rule" | "history" | "activity" | "image"; product: ProductEntity };
type Presence = "present" | "missing" | "all";
interface Criteria {
  status: ActiveFilterStatus;
  code: Presence;
  barcode: Presence;
  stock: string;
}

const defaultCriteria: Criteria = { status: "active", code: "all", barcode: "all", stock: "" };

function DesktopActions({ label, id, actions, disabled }: {
  label: string;
  id: string;
  actions: MobileCardAction[];
  disabled: boolean;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const menuId = useId();
  return <>
    <IconButton id={id} aria-label={label} aria-haspopup="menu" aria-expanded={Boolean(anchor)}
      aria-controls={anchor ? menuId : undefined} disabled={disabled}
      onClick={event => setAnchor(event.currentTarget)} sx={{ width: 44, height: 44 }}>
      <MoreVertOutlined />
    </IconButton>
    <MenuWithHelp id={menuId} anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
      slotProps={{ list: { "aria-labelledby": id } }}>
      {actions.map(action => <MenuItemWithHelp key={action.key} help={action.help ?? action.label} disabled={disabled || action.disabled}
        onClick={() => { setAnchor(null); action.onClick(); }}>
        <ListItemIcon>{action.icon}</ListItemIcon>
        <ListItemText>{action.label}</ListItemText>
      </MenuItemWithHelp>)}
    </MenuWithHelp>
  </>;
}

export default function DemoProductsTab({ businessId, invoiceGate }: { businessId: string; invoiceGate: ReactNode }) {
  const { t, i18n } = useTranslation(["business", "core", "product", "layout"]);
  const theme = useTheme();
  const editorial = Boolean(theme.editorial);
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [search, setSearch] = useState("");
  const [criteria, setCriteria] = useState(defaultCriteria);
  const [draft, setDraft] = useState(defaultCriteria);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [editor, setEditor] = useState<Editor>();
  const heading = useRef<HTMLHeadingElement>(null);
  const catalog = useRef<HTMLDivElement>(null);
  const [opener, setOpener] = useState<{ id: string; menu?: Element }>();
  const createId = useId();
  const { status, code, barcode, stock } = criteria;
  const maximum = parseStockQuantity(stock);
  const params: GetProductsParams = { page: page + 1, limit, includes: true, q: {
    business_id_eq: businessId,
    catalog_search: search.trim(),
    ...(status !== "all" && { is_active_eq: status === "active" }),
    ...(code !== "all" && { code_presence: code }),
    ...(barcode !== "all" && { barcode_presence: barcode }),
    ...(maximum !== null && { tracked_stock_lteq: maximum }),
  } };
  const products = useProducts(params);
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const total = products.data?.meta.total_items;
  if (total !== undefined && !products.isPlaceholderData && page > 0 && page * limit >= total) {
    setPage(Math.max(0, Math.ceil(total / limit) - 1));
  }
  const rows = products.data?.data ?? [];
  const writing = create.isPending || update.isPending;
  const busy = products.isPending || products.isFetching || products.isError || writing || (editorial && Boolean(editor));

  useEffect(() => {
    if (editor || !opener || products.isFetching || writing) return;
    const frame = requestAnimationFrame(() => {
      setOpener(undefined);
      const doc = catalog.current?.ownerDocument;
      if (!doc) return;
      const focused = doc.activeElement;
      const target = doc.getElementById(opener.id);
      const scope = catalog.current;
      if (focused && focused !== doc.body && !scope?.contains(focused) && !opener.menu?.contains(focused) &&
          !focused.closest('[role="dialog"]')) return;
      if (target instanceof HTMLButtonElement && !target.disabled) target.focus({ preventScroll: true });
      else heading.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [editor, opener, products.isFetching, writing]);

  const open = (next: Editor, id: string) => {
    if (editorial) {
      const menu = document.activeElement?.closest('[role="menu"]') ?? undefined;
      setOpener({ id, menu });
    }
    setEditor(next);
  };
  const close = () => setEditor(undefined);
  const save = (data: ProductFormData, target?: ProductSaveTarget, demoPhoto?: DemoProductImageChange) => {
    const { expected_version, price_update_target_expected_version, ...fields } = data;
    if (target) return update.mutateAsync({ id: target.id, demoPhoto, payload: {
      ...fields, expected_version: target.version ?? expected_version,
      ...(price_update_target_expected_version !== undefined && { price_update_target_expected_version }),
    } });
    return create.mutateAsync({ ...fields, business_id: businessId, demoPhoto });
  };

  const apply = (next: Criteria) => { setCriteria(next); setPage(0); };
  const clear = () => {
    if (!editorial) setSearch("");
    apply(defaultCriteria);
  };
  const presenceOptions = (["all", "present", "missing"] as const).map(value => ({
    value, label: t("business:product_presence_" + value),
  }));
  const filterFields = (value: Criteria, setValue: (next: Criteria) => void) => (
    <CatalogFilters>
      <ActiveStatusSelect value={value.status} onChange={next => setValue({ ...value, status: next })} disabled={writing} />
      <SelectSingleInput label={t("business:product_code_presence")} value={value.code} options={presenceOptions}
        onChange={next => {
          if (next === "all" || next === "present" || next === "missing") setValue({ ...value, code: next });
        }} clearable={false} searchable={false} disabled={writing} />
      <SelectSingleInput label={t("business:product_barcode_presence")} value={value.barcode} options={presenceOptions}
        onChange={next => {
          if (next === "all" || next === "present" || next === "missing") setValue({ ...value, barcode: next });
        }} clearable={false} searchable={false} disabled={writing} />
      <TextInput label={t("business:stock_tracking.maximum")} value={value.stock} inputMode="decimal"
        onChange={event => setValue({ ...value, stock: event.target.value })} disabled={writing}
        error={Boolean(value.stock.trim()) && parseStockQuantity(value.stock) === null}
        helperText={value.stock.trim() && parseStockQuantity(value.stock) === null ? t("business:stock_tracking.invalid") : undefined} />
      {!editorial && <Button variant="outlined" onClick={clear} disabled={writing}>{t("core:clear_filters")}</Button>}
    </CatalogFilters>
  );

  const activeCount = Number(status !== "all") + Number(code !== "all") + Number(barcode !== "all") + Number(maximum !== null);
  const name = (product: ProductEntity) => editorial ? product.name : (product.alias || product.name);
  const distinctAlias = (product: ProductEntity) => productAliasUsesName(product.name, product.alias) ? undefined : product.alias ?? undefined;
  const statusFor = (product: ProductEntity) => {
    const label = t(product.is_active ? "business:status_active" : "business:status_inactive");
    return editorial ? <Typography variant="body2" component="span">{label}</Typography> : <Chip size="small" label={label} />;
  };
  const price = (product: ProductEntity) => <ProductSalePrice
    salePrice={product.sale_price} offerEnabled={product.is_offer_enabled} offerPrice={product.offer_price}
    measurementUnit={product.measurement_unit} />;
  const balance = (product: ProductEntity) => product.track_stock
    ? formatStock(product, i18n.language) : t("business:stock_tracking.untracked");
  const costs = new Intl.NumberFormat(i18n.language, { style: "currency", currency: "CLP", currencyDisplay: "code" });
  const actionId = (product: ProductEntity) => "demo-product-actions-" + product.id;
  const thumbnail = (product: ProductWithLocalPhoto) => {
    if (!product.localPhoto) return "—";
    const id = `demo-product-image-${product.id}`;
    return <ProductImageThumbnail id={id} name={product.name} localPhoto={product.localPhoto} disabled={busy}
      onOpen={() => open({ kind: "image", product }, id)} />;
  };
  const actions = (product: ProductEntity): MobileCardAction[] => {
    const id = actionId(product);
    const items: MobileCardAction[] = [
      { key: "history", label: t("business:product_history.action"), help: editorial ? t("business:product_menu_help.history") : undefined,
        icon: <HistoryOutlined />, onClick: () => open({ kind: "history", product }, id) },
      { key: "rule", label: t("business:price_update.title"), help: editorial ? t("business:product_menu_help.update_other") : undefined,
        icon: editorial ? <PriceChangeOutlined /> : <HistoryOutlined />, onClick: () => open({ kind: "rule", product }, id) },
    ];
    if (editorial) items.unshift(
      { key: "edit", label: t("business:pos.edit_product"), help: t("business:product_menu_help.edit"),
        icon: <EditOutlined />, onClick: () => open({ kind: "edit", product }, id) },
      { key: "activity", label: t(product.is_active ? "business:action_deactivate" : "business:action_activate"),
        help: t(product.is_active ? "business:product_menu_help.deactivate" : "business:product_menu_help.activate"),
        icon: <PowerSettingsNewOutlined />, onClick: () => open({ kind: "activity", product }, id) },
    );
    return items;
  };

  const searchInput = <InputSearch value={search} onChange={value => { setSearch(value); setPage(0); }}
    placeholder={t("business:search_products_placeholder")} ariaLabel={t("business:search_products_label")} disabled={writing} />;
  const addProduct = <Button id={editorial ? createId : undefined} variant="contained" startIcon={<AddOutlined />}
    disabled={busy} onClick={() => open({ kind: "create" }, createId)}>{t("business:add_single_product")}</Button>;
  const Root = editorial ? ProductCatalog : Stack;
  const TableScroll = editorial ? ProductCatalogTableScroll : TableContainer;
  const align = editorial ? "right" : "inherit";
  const tableColumns: { header: string; align?: typeof align | "center" }[] = [
    { header: t("business:product_name") },
    { header: t("business:product_code_presence") },
    { header: t("business:product_barcode_presence") },
    ...(editorial ? [{ header: t("business:product_cost_tax"), align: "right" as const }] : []),
    { header: t("business:product_sale_price"), align },
    { header: t("business:product_stock"), align },
    { header: t("business:product_status") },
    { header: t("business:pos.image_column"), align: "center" },
    { header: t("core:actions"), align },
  ];
  const resultLabel = t("business:tab_products");
  const renderLegacyActions = (product: ProductEntity) => <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
    <Button size="small" disabled={busy} onClick={() => open({ kind: "edit", product }, actionId(product))}>{t("business:pos.edit_product")}</Button>
    <Button size="small" disabled={busy} onClick={() => open({ kind: "rule", product }, actionId(product))}>{t("business:price_update.title")}</Button>
    <Button size="small" disabled={busy} onClick={() => open({ kind: "history", product }, actionId(product))}>{t("business:product_history.action")}</Button>
  </Box>;
  const applyActivity = async (product: ProductEntity) => {
    if (writing) return;
    try {
      await update.mutateAsync({ id: product.id, payload: {
        expected_version: product.version, is_active: !product.is_active,
      } });
      close();
    } catch {
      // The mutation reports the error. Keep the original product and revision visible.
    }
  };

  const filters = <Filter
    title={t("business:filter_products_title")}
    activeCount={activeCount} disabled={busy}
    applyDisabled={Boolean(draft.stock.trim()) && parseStockQuantity(draft.stock) === null}
    onOpen={() => setDraft(criteria)} onFilter={() => apply(draft)} onClear={clear}>
    {filterFields(draft, setDraft)}
  </Filter>;

  return (
    <Root ref={catalog} {...(!editorial && { spacing: 2 })} sx={editorial ? { rowGap: { xs: 1.5, sm: 2 } } : { minWidth: 0 }}>
      {editorial && <ProductCatalogHeading ref={heading} tabIndex={-1}>{resultLabel}</ProductCatalogHeading>}
      <TableToolbar
        filter={filters}
        selectedFilters={activeCount > 0 && <AppliedCriteria>
          {status !== "all" && <FilterChips label={t("business:filter_chips_status", { value: t("core:active_filter." + status) })}
            onAction={() => apply({ ...criteria, status: "all" })} disabled={busy} />}
          {(["code", "barcode"] as const).map(key => criteria[key] !== "all" && <FilterChips key={key}
            label={t("business:product_" + key + "_presence") + " · " + t("business:product_presence_" + criteria[key])}
            onAction={() => apply({ ...criteria, [key]: "all" })} disabled={busy} />)}
          {maximum !== null && <FilterChips label={t("business:filter_chips_stock", { value: "≤ " + formatQuantity(maximum, i18n.language) })}
            onAction={() => apply({ ...criteria, stock: "" })} disabled={busy} />}
        </AppliedCriteria>}
        search={searchInput}
        actions={addProduct}
      />
      {invoiceGate}
      <QueryErrorAlert isError={products.isError} isFetching={products.isFetching} onRetry={products.refetch} />
      {products.isFetching && !products.isPending && <LinearProgress />}
      <ProductCatalogResults sx={!editorial ? { display: "grid", rowGap: { xs: 1, sm: 0 } } : undefined}>
        <Skeleton loading={products.isLoading} name="demo-business-products"
          fallback={editorial ? mobile ? <RecordCardSkeleton /> : <TableSkeleton columns={tableColumns.map(({ header, align }) => ({ header, align: align === "right" ? align : undefined }))} rows={5} /> : undefined}>
          {products.isLoading && !editorial && <Paper variant="outlined" sx={{ minHeight: 164 }} />}
          {!products.isPending && !products.isError && rows.length === 0 && (
            <Alert severity="info">{t("business:products_empty_title")}</Alert>
          )}
          {rows.length > 0 && (mobile ? (
            <Stack spacing={editorial ? 0 : 1.5}>{rows.map(product => (
              <MobileRecordCard key={product.id} title={name(product)} titleComponent={editorial ? "h3" : undefined}
                subtitle={editorial ? distinctAlias(product) : undefined} status={statusFor(product)} disabled={busy}
                actionsTriggerId={editorial ? actionId(product) : undefined}
                fields={[
                  ...(editorial ? [{ key: "cost", label: t("business:product_cost_tax"), value: costs.format(product.cost_price_tax) }] : []),
                  { key: "price", label: t("business:product_sale_price"), value: price(product) },
                  { key: "stock", label: t("business:product_stock"), value: balance(product) },
                  { key: "code", label: t("business:product_code_presence"), value: product.code ?? "—" },
                  { key: "barcode", label: t("business:product_barcode_presence"), value: product.barcode ?? "—" },
                  ...(product.localPhoto ? [{ key: "image", label: t("business:pos.image_column"), value: thumbnail(product) }] : []),
                ]}
                primaryAction={editorial ? undefined : { key: "edit", label: t("business:pos.edit_product"), onClick: () => open({ kind: "edit", product }, actionId(product)), icon: <EditOutlined /> }}
                actions={actions(product)}
              />
            ))}</Stack>
          ) : (
            <TableScroll {...(editorial && { tabIndex: 0, role: "region", "aria-label": resultLabel })}>
              <Table size="small" aria-label={t("business:manage_products")} sx={{ minWidth: 650 }}>
                <TableHead><TableRow>
                  {tableColumns.map(({ header, align }) => <TableCell key={header} scope="col" align={align}>{header}</TableCell>)}
                </TableRow></TableHead>
                <TableBody>{rows.map(product => (
                  <TableRow key={product.id}>
                    <TableCell component="th" scope="row" sx={{ overflowWrap: "anywhere" }}>
                      {editorial ? <><Typography variant="body2" sx={{ fontWeight: 600 }}>{name(product)}</Typography>
                        {distinctAlias(product) && <Typography variant="caption" color="text.secondary">{product.alias}</Typography>}</>
                        : name(product)}
                    </TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>{product.code ?? "—"}</TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>{product.barcode ?? "—"}</TableCell>
                    {editorial && <TableCell align="right">{costs.format(product.cost_price_tax)}</TableCell>}
                    <TableCell align={align} sx={editorial ? { whiteSpace: "nowrap" } : undefined}>{price(product)}</TableCell>
                    <TableCell align={align}>{balance(product)}</TableCell>
                    <TableCell>{statusFor(product)}</TableCell>
                    <TableCell align="center">{thumbnail(product)}</TableCell>
                    <TableCell align={align}>{editorial
                      ? <DesktopActions label={t("layout:mobile_cards.actions", { name: name(product) })}
                        id={actionId(product)} actions={actions(product)} disabled={busy} />
                      : renderLegacyActions(product)}</TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </TableScroll>
          ))}
          {rows.length > 0 && <BusinessPagination component="div" count={total ?? rows.length} page={page} rowsPerPage={limit}
            onPageChange={(_, next) => setPage(next)} onRowsPerPageChange={event => {
              setLimit(Number(event.target.value)); setPage(0);
            }} disabled={busy} {...(editorial && {
              labelRowsPerPage: t("core:pagination.rows_per_page"),
              labelDisplayedRows: ({ from, to, count }: { from: number; to: number; count: number }) => t("core:displayed_rows", { from, to, count }),
              getItemAriaLabel: (kind: "first" | "last" | "next" | "previous") => t("core:pagination.page_" + kind),
            })} />}
        </Skeleton>
      </ProductCatalogResults>
      {editor?.kind === "history" && editor.product.business_id === businessId && (
        <ProductHistoryDrawer key={editor.product.id} product={editor.product} onClose={close} />
      )}
      {editor?.kind === "image" && editor.product.business_id === businessId && (
        <BaseModal open onClose={close} size="lg" title={t("business:pos.image_preview_title")}
          actions={<Button variant="outlined" onClick={close}>{t("core:close")}</Button>}>
          <ProductImageDraft businessId={businessId} productId={editor.product.id} readLocal={getDemoProductImage}
            variant="viewer" readOnly value={{ kind: "keep" }} onChange={() => undefined} />
        </BaseModal>
      )}
      {editor?.kind === "activity" && (
        <ConfirmDialog open closeOnEscape autoFocusCancel title={t(editor.product.is_active ? "business:confirm_deactivate_product_title" : "business:confirm_activate_product_title")}
          message={t(editor.product.is_active ? "business:confirm_deactivate_product_message" : "business:confirm_activate_product_message")}
          confirmText={t(editor.product.is_active ? "business:action_deactivate" : "business:action_activate")}
          isLoading={writing} onClose={() => { if (!writing) close(); }} onConfirm={() => applyActivity(editor.product)}>
          <Typography variant="body2" sx={{ mt: 1, fontWeight: 600, overflowWrap: "anywhere" }}>
            {editor.product.name}
          </Typography>
        </ConfirmDialog>
      )}
      {editor?.kind === "rule" && (
        <PriceRuleEditor businessId={businessId} source={editor.product} mode="products"
          disabled={writing} onClose={close} onSave={async (rule, divisor) => {
            await update.mutateAsync({ id: editor.product.id, payload: {
              expected_version: editor.product.version, price_update_rule: rule, price_update_divisor: divisor,
            } });
          }} />
      )}
      {(editor?.kind === "create" || editor?.kind === "edit") && (
        <ProductModal open businessId={businessId} initialData={editor.kind === "edit" ? editor.product : undefined}
          editActivity={!editorial} isSubmitting={writing} onClose={close} onSubmit={save} />
      )}
    </Root>
  );
}
