import { useState } from "react";
import {
  Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, useMediaQuery, useTheme,
} from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import ActiveStatusSelect from "../../../../../../../components/Filter/components/ActiveStatusSelect";
import type { ActiveFilterStatus } from "../../../../../../../components/Filter/components/ActiveStatusSelect/types";
import InputSearch from "../../../../../../../components/inputs/InputSearch";
import SelectSingleInput from "../../../../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../../../../components/inputs/TextInput";
import MobileRecordCard from "../../../../../../../components/MobileRecordCard";
import QueryErrorAlert from "../../../../../../../components/QueryErrorAlert";
import BusinessPagination from "../../../../../components/BusinessPagination";
import { formatStock, parseStockQuantity } from "../../../../../infrastructure/productStock";
import type { GetProductsParams, ProductEntity } from "../../../../../infrastructure/types";
import { useCreateProduct, useProducts, useUpdateProduct } from "../../../../../infrastructure/useServices";
import type { DemoProductImageChange } from "../../../../../infrastructure/demoProductImage";
import PriceRuleEditor from "../components/PriceRuleEditor";
import ProductModal, { type ProductFormData } from "../components/ProductModal";
import type { ProductSaveTarget } from "../components/ProductModal/hooks/useDeferredProductSave";
import ProductSalePrice from "../components/ProductSalePrice";
import ProductHistoryDrawer from "../components/ProductHistoryDrawer";
import { CatalogFilters, CatalogToolbar } from "./styles";

type Editor = { kind: "create" } | { kind: "edit" | "rule"; product: ProductEntity };
type Presence = "present" | "missing" | "all";

export default function DemoProductsTab({ businessId }: { businessId: string }) {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ActiveFilterStatus>("active");
  const [code, setCode] = useState<Presence>("all");
  const [barcode, setBarcode] = useState<Presence>("all");
  const [stock, setStock] = useState("");
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [editor, setEditor] = useState<Editor>();
  const [historyProduct, setHistoryProduct] = useState<ProductEntity>();
  const maximum = stock.trim() ? parseStockQuantity(stock) : null;
  const params: GetProductsParams = { page: page + 1, limit, q: {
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
  const busy = products.isPending || products.isFetching || products.isError || writing;
  const close = () => setEditor(undefined);
  const save = (data: ProductFormData, target?: ProductSaveTarget, demoPhoto?: DemoProductImageChange) => {
    const { expected_version, price_update_target_expected_version, ...fields } = data;
    if (target) return update.mutateAsync({ id: target.id, demoPhoto, payload: {
      ...fields, expected_version: target.version ?? expected_version,
      ...(price_update_target_expected_version !== undefined && { price_update_target_expected_version }),
    } });
    return create.mutateAsync({ ...fields, business_id: businessId, demoPhoto });
  };
  const presenceOptions = (["all", "present", "missing"] as const).map(value => (
    { value, label: t(`business:product_presence_${value}`) }
  ));
  const setPresence = (value: string | null, setter: (next: Presence) => void) => {
    if (value === "all" || value === "present" || value === "missing") { setter(value); setPage(0); }
  };
  const clear = () => {
    setSearch(""); setStatus("active"); setCode("all"); setBarcode("all"); setStock(""); setPage(0);
  };
  const name = (product: ProductEntity) => product.alias || product.name;
  const statusFor = (product: ProductEntity) =>
    <Chip size="small" label={t(product.is_active ? "business:status_active" : "business:status_inactive")} />;
  const price = (product: ProductEntity) => <ProductSalePrice
    salePrice={product.sale_price} offerEnabled={product.is_offer_enabled} offerPrice={product.offer_price}
    measurementUnit={product.measurement_unit} />;
  const balance = (product: ProductEntity) => product.track_stock
    ? formatStock(product, i18n.language) : t("business:stock_tracking.untracked");
  const edit = (product: ProductEntity) => setEditor({ kind: "edit", product });
  const rule = (product: ProductEntity) => setEditor({ kind: "rule", product });
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <CatalogToolbar>
        <InputSearch value={search} onChange={value => { setSearch(value); setPage(0); }}
          placeholder={t("business:search_products_placeholder")} ariaLabel={t("business:search_products_label")} disabled={writing} />
        <Button variant="contained" startIcon={<AddOutlined />} disabled={busy}
          onClick={() => setEditor({ kind: "create" })}>{t("business:add_single_product")}</Button>
      </CatalogToolbar>
      <CatalogFilters>
        <ActiveStatusSelect value={status} onChange={value => { setStatus(value); setPage(0); }} disabled={writing} />
        <SelectSingleInput label={t("business:product_code_presence")} value={code} options={presenceOptions}
          onChange={value => setPresence(value, setCode)} clearable={false} searchable={false} disabled={writing} />
        <SelectSingleInput label={t("business:product_barcode_presence")} value={barcode} options={presenceOptions}
          onChange={value => setPresence(value, setBarcode)} clearable={false} searchable={false} disabled={writing} />
        <TextInput label={t("business:stock_tracking.maximum")} value={stock} inputMode="decimal"
          onChange={event => { setStock(event.target.value); setPage(0); }} disabled={writing}
          error={Boolean(stock.trim()) && maximum === null}
          helperText={stock.trim() && maximum === null ? t("business:stock_tracking.invalid") : undefined} />
        <Button variant="outlined" onClick={clear} disabled={writing}>{t("core:clear_filters")}</Button>
      </CatalogFilters>
      <QueryErrorAlert isError={products.isError} isFetching={products.isFetching} onRetry={products.refetch} />
      {products.isFetching && !products.isPending && <LinearProgress />}
      <Skeleton loading={products.isPending} name="demo-business-products">
        <Stack spacing={1}>
          {products.isPending && <Paper variant="outlined" sx={{ minHeight: 164 }} />}
          {!products.isPending && !products.isError && rows.length === 0 && (
            <Alert severity="info">{t("business:products_empty_title")}</Alert>
          )}
          {rows.length > 0 && (mobile ? (
            <Stack spacing={1.5}>{rows.map(product => (
              <MobileRecordCard key={product.id} title={name(product)} status={statusFor(product)} disabled={busy}
                fields={[
                  { key: "price", label: t("business:product_sale_price"), value: price(product) },
                  { key: "stock", label: t("business:product_stock"), value: balance(product) },
                  { key: "code", label: t("business:product_code_presence"), value: product.code ?? "—" },
                  { key: "barcode", label: t("business:product_barcode_presence"), value: product.barcode ?? "—" },
                ]}
                primaryAction={{ key: "edit", label: t("business:pos.edit_product"), onClick: () => edit(product), icon: <EditOutlined /> }}
                actions={[
                  { key: "history", label: t("business:product_history.action"), icon: <HistoryOutlined />, onClick: () => setHistoryProduct(product) },
                  { key: "rule", label: t("business:price_update.title"), onClick: () => rule(product) },
                ]}
              />
            ))}</Stack>
          ) : (
            <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto" }}>
              <Table size="small" aria-label={t("business:manage_products")} sx={{ minWidth: 650 }}>
                <TableHead><TableRow>
                  <TableCell>{t("business:product_name")}</TableCell>
                  <TableCell>{t("business:product_code_presence")}</TableCell>
                  <TableCell>{t("business:product_barcode_presence")}</TableCell>
                  <TableCell>{t("business:product_sale_price")}</TableCell>
                  <TableCell>{t("business:product_stock")}</TableCell>
                  <TableCell>{t("business:product_status")}</TableCell>
                  <TableCell>{t("core:actions")}</TableCell>
                </TableRow></TableHead>
                <TableBody>{rows.map(product => (
                  <TableRow key={product.id}>
                    <TableCell component="th" scope="row" sx={{ overflowWrap: "anywhere" }}>{name(product)}</TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>{product.code ?? "—"}</TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>{product.barcode ?? "—"}</TableCell>
                    <TableCell>{price(product)}</TableCell>
                    <TableCell>{balance(product)}</TableCell>
                    <TableCell>{statusFor(product)}</TableCell>
                    <TableCell><Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                      <Button size="small" disabled={busy} onClick={() => edit(product)}>{t("business:pos.edit_product")}</Button>
                      <Button size="small" disabled={busy} onClick={() => rule(product)}>{t("business:price_update.title")}</Button>
                      <Button size="small" disabled={busy} onClick={() => setHistoryProduct(product)}>{t("business:product_history.action")}</Button>
                    </Box></TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </TableContainer>
          ))}
          {rows.length > 0 && <BusinessPagination component="div" count={total ?? rows.length} page={page} rowsPerPage={limit}
            onPageChange={(_, next) => setPage(next)} onRowsPerPageChange={event => {
              setLimit(Number(event.target.value)); setPage(0);
            }} disabled={busy} />}
        </Stack>
      </Skeleton>
      {historyProduct?.business_id === businessId && (
        <ProductHistoryDrawer key={historyProduct.id} product={historyProduct} onClose={() => setHistoryProduct(undefined)} />
      )}
      {editor?.kind === "rule"
        ? <PriceRuleEditor businessId={businessId} source={editor.product} mode="products"
            disabled={writing} onClose={close} onSave={async (rule, divisor) => {
              await update.mutateAsync({ id: editor.product.id, payload: {
                expected_version: editor.product.version, price_update_rule: rule, price_update_divisor: divisor,
              } });
            }} />
        : editor && <ProductModal open businessId={businessId} initialData={editor.kind === "edit" ? editor.product : undefined}
            isSubmitting={writing} onClose={close} onSubmit={save} />}
    </Stack>
  );
}
