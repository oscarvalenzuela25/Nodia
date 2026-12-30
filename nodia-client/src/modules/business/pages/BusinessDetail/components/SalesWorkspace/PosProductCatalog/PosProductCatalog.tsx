import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Alert, Autocomplete, Box, Button, CircularProgress, TextField, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import { useDemoSalePort } from "../../../../../infrastructure/demoSalePort";
import { usePosCatalog } from "../../../../../infrastructure/usePosCatalog";
import { productToCartLine } from "../../../../../infrastructure/salesPolicies";
import type { ProductWithLocalPhoto } from "../../../../../infrastructure/types";
import ProductPrice from "../ProductPrice";
import { measurementUnit } from "../../../../../infrastructure/measurementUnits";
import { formatStock } from "../../../../../infrastructure/productStock";
import { OptionItem, ProductContent, ProductCopy, ProductName, ProductPicture, catalogPopupPaper, catalogueScrollbars } from "./styles";

export interface PosProductCatalogProps {
  businessId: string;
  disabled: boolean;
  assignmentMode?: boolean;
  onSelect: (product: ProductWithLocalPhoto) => void;
  onFetchingChange?: (fetching: boolean) => void;

}
const eligible = (product: ProductWithLocalPhoto, assignmentMode: boolean) => {
  if (assignmentMode) return product.is_active;
  try { productToCartLine(product); return true; } catch { return false; }
};
function ProductSummary({ product, unavailableStock }: { product: ProductWithLocalPhoto; unavailableStock: boolean }) {
  const { t, i18n } = useTranslation("business");
  return <ProductContent>
    <ProductPicture variant="rounded" src={product.image?.url} localPhoto={product.localPhoto} alt="" slotProps={{ img: { loading: "lazy" } }} />
    <ProductCopy>
      <ProductName>{product.name}</ProductName>
      <ProductPrice price={product.effective_price} regularPrice={product.sale_price} onOffer={product.is_offer_enabled === true} measurementUnit={measurementUnit(product.measurement_unit)} />
      {product.track_stock === true && <Typography variant="body2" color="text.secondary">
        {unavailableStock
          ? t("pos.catalog_out_of_stock")
          : t("stock_tracking.available_balance", { stock: formatStock(product, i18n.language) })}
      </Typography>}
    </ProductCopy>
  </ProductContent>;
}

export default function PosProductCatalog({ businessId, disabled, assignmentMode = false, onSelect, onFetchingChange }: PosProductCatalogProps) {
  const { t } = useTranslation(["business", "core"]);
  const { editorial } = useTheme();
  const demo = useDemoSalePort();
  const showStockRestrictions = Boolean(demo) && !assignmentMode;
  const catalog = usePosCatalog(businessId, assignmentMode);
  const inputId = useId();
  const searchHintId = `${inputId}-hint`;
  const searchHint = t("business:pos.search_products");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const retryFocusScope = useRef<string | null>(null);
  const appendScroll = useRef<{ element: HTMLElement; top: number; count: number; scope: string } | null>(null);
  const scope = JSON.stringify([catalog.context, catalog.search]);
  const blocked = disabled || catalog.fetching || catalog.isError;
  useEffect(() => { onFetchingChange?.(catalog.fetching); }, [catalog.fetching, onFetchingChange]);
  useLayoutEffect(() => {
    if (disabled || retryFocusScope.current !== scope) {
      retryFocusScope.current = null;
      return;
    }
    if (catalog.fetching) return;
    retryFocusScope.current = null;
    const target = catalog.isError ? retryButton.current : input.current;
    // Retry can unmount the focused action. Keep any focus the user moved elsewhere.
    if (target && target.ownerDocument.activeElement === target.ownerDocument.body) target.focus();
  }, [catalog.fetching, catalog.isError, disabled, scope]);
  useLayoutEffect(() => {
    const saved = appendScroll.current;
    if (!saved) return;
    if (!open || disabled || saved.scope !== scope) { appendScroll.current = null; return; }
    if (catalog.products.length <= saved.count) return;
    // MUI can reset highlighted-option scroll while appending options, even on the same UL.
    saved.element.scrollTop = saved.top;
    const frame = requestAnimationFrame(() => {
      if (appendScroll.current === saved && saved.element.isConnected) {
        saved.element.scrollTop = saved.top;
        appendScroll.current = null;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [catalog.products.length, scope, open, disabled]);
  const choose = (product: ProductWithLocalPhoto) => {
    if (blocked) return;
    const current = catalog.resolveSelection(product.id);
    if (current && eligible(current, assignmentMode)) { onSelect(current); catalog.setSearch(""); setOpen(false); }
  };
  return <Box sx={{ minWidth: 0 }}>
    <Typography component="label" htmlFor={inputId} variant="body2" sx={{ display: "block", fontWeight: 600, mb: editorial ? 0 : .75 }}>{t("business:pos.catalog_select_label")}</Typography>
    {editorial && <Typography id={searchHintId} component="p" variant="caption" color="text.secondary" sx={{ mb: .75 }}>{searchHint}</Typography>}
    <Autocomplete<ProductWithLocalPhoto> id={inputId} fullWidth options={catalog.products} value={null} inputValue={catalog.search}
      open={open && !disabled} onOpen={() => setOpen(true)} onClose={() => { appendScroll.current = null; setOpen(false); }}
      filterOptions={(options) => options} getOptionLabel={(option) => option.name} getOptionKey={(option) => option.id} isOptionEqualToValue={(option, value) => option.id === value.id}
      disabled={disabled || (catalog.isLoading && !open)} loading={catalog.fetching}
      disabledItemsFocusable={showStockRestrictions && !blocked}
      getOptionDisabled={(product) => blocked || !eligible(product, assignmentMode)}
      onInputChange={(_, value, reason) => { if (!disabled && !catalog.networkFetching && (reason === "input" || reason === "clear")) catalog.setSearch(value); }}
      onChange={(_, product) => { if (product) choose(product); }}
      noOptionsText={t(catalog.isError ? "core:server_error_alert" : "business:pos.catalog_empty")} loadingText={t("business:pos.catalog_loading")}
      openText={t("business:pos.catalog_open")} closeText={t("core:close")} clearText={t("core:clear_search")}
      slotProps={{ popupIndicator: { disabled: disabled || catalog.networkFetching }, clearIndicator: { disabled: disabled || catalog.networkFetching }, listbox: { sx: (theme) => ({ ...catalogueScrollbars(theme), maxHeight: "min(400px, calc((100svh - 88px) / 2))", p: 0, overflowAnchor: "none" }), onScroll: (event) => {
        const list = event.currentTarget;
        if (!disabled && !catalog.fetching && !catalog.isError && catalog.hasNextPage &&
          !(appendScroll.current && catalog.products.length > appendScroll.current.count) && list.scrollHeight - list.scrollTop - list.clientHeight < 100) {
          appendScroll.current = { element: list, top: list.scrollTop, count: catalog.products.length, scope };
          void catalog.loadMore();
        }
      } }, paper: { sx: catalogPopupPaper }, popper: { sx: { minWidth: 0, maxWidth: "calc(100vw - 32px)" } } }}
      renderInput={(params) => (
        <TextField
          {...params}
          inputRef={input}
          placeholder={editorial ? undefined : searchHint}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: <>
                {catalog.fetching && (
                  <CircularProgress size={18} aria-label={t("business:pos.catalog_loading")} sx={{ flexShrink: 0, mr: 0.5 }} />
                )}
                {params.slotProps.input.endAdornment}
              </>,
            },
            htmlInput: {
              ...params.slotProps.htmlInput,
              readOnly: catalog.networkFetching,
              ...(editorial && { "aria-describedby": searchHintId }),
              "aria-busy": catalog.fetching,
              "aria-disabled": disabled || catalog.networkFetching,
            },
          }}
        />
      )}
      renderOption={({ key, ...props }, product) => {
        const unavailableStock = showStockRestrictions && product.track_stock === true && product.stock === 0 && product.allow_zero_stock_sales !== true;
        return <OptionItem key={key} {...props} sx={unavailableStock && !blocked ? { "&&[aria-disabled='true']": { opacity: 1 } } : undefined}>
          <ProductSummary product={product} unavailableStock={unavailableStock} />
        </OptionItem>;
      }} />
    {catalog.isError && <Alert severity="error" sx={{ mt: 1 }} action={
      <Button ref={retryButton} disabled={disabled || catalog.fetching} onClick={(event) => {
        const button = event.currentTarget;
        retryFocusScope.current = button.ownerDocument.activeElement === button ? scope : null;
        void catalog.retry();
      }}>{t("business:pos.retry")}</Button>
    }>{t("core:server_error_alert")}</Alert>}
  </Box>;
}
