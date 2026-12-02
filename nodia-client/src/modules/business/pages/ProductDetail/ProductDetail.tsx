import { type MouseEvent, useId, useRef, useState } from "react";
import { Alert, Box, Button, IconButton, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import CalculateOutlined from "@mui/icons-material/CalculateOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import MoreHorizOutlined from "@mui/icons-material/MoreHorizOutlined";
import PriceChangeOutlined from "@mui/icons-material/PriceChangeOutlined";
import PublishedWithChangesOutlined from "@mui/icons-material/PublishedWithChangesOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import { HeaderCardSkeleton, KpiCardSkeleton } from "../../../../components/skeletons";
import useAuth from "../../../../hooks/useAuth";
import { buildCatalogProductUpdate } from "../../infrastructure/catalogProductUpdate";
import { useProductDetailReturn } from "../../infrastructure/productDetailNavigation";
import type { UpdateProductPayload } from "../../infrastructure/types";
import { usePagedProviderOptions } from "../../infrastructure/usePagedOptions";
import { useUpdateProduct } from "../../infrastructure/useServices";
import PriceRuleEditor from "../BusinessDetail/components/ProductsTab/components/PriceRuleEditor";
import ProductHistoryDrawer from "../BusinessDetail/components/ProductsTab/components/ProductHistoryDrawer";
import InvoicePriceDivision from "../BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoicePriceDivision";
import ProductModal from "../BusinessDetail/components/ProductsTab/components/ProductModal";
import { ProductCoverDialog, ProductDetailPanels } from "./ProductDetailPanels";
import { productDetailTarget, type ProductDetailData } from "./infrastructure/services";
import { useProductCover } from "./infrastructure/useProductCover";
import { type ProductDetailScope, useProductDetail } from "./infrastructure/useServices";
import { DetailLayout, Header, HeaderActions, SummaryGrid } from "./styles";

type Action = "edit" | "history" | "division" | "priceRule" | "activity" | "cover";
type Overlay = { action: Action; snapshot: ProductDetailData };

function ProductEditDialog({ scope, snapshot, busy, onClose }: {
  scope: ProductDetailScope;
  snapshot: ProductDetailData;
  busy: boolean;
  onClose: () => void;
}) {
  const suppliers = usePagedProviderOptions(scope.businessId, true, { actorScope: [scope.actorId, scope.sessionVersion] });
  const update = useUpdateProduct();
  const { provider, product } = snapshot;
  const providers = provider && !suppliers.providers.some(({ id }) => id === provider.id)
    ? [provider, ...suppliers.providers] : suppliers.providers;

  return <ProductModal
    open
    showImageControls={false}
    businessId={scope.businessId}
    initialData={product}
    providers={providers}
    providerSearch={{
      onSearchChange: suppliers.setSearch,
      onLoadMore: () => { void suppliers.fetchNextPage(); },
      hasMore: suppliers.hasNextPage,
      loadingOptions: suppliers.isFetching,
    }}
    isSubmitting={busy || update.isPending}
    onClose={onClose}
    onSubmit={(data, target) => update.mutateAsync({
      id: product.id,
      payload: buildCatalogProductUpdate(data, target, product.version),
    })}
  />;
}

function ProductDetailRead({ data, scope, busy, onRefresh }: {
  data: ProductDetailData;
  scope: ProductDetailScope;
  busy: boolean;
  onRefresh: () => Promise<boolean>;
}) {
  const { t } = useTranslation(["business", "product"]);
  const update = useUpdateProduct();
  const { product, business, images: [cover] } = data;
  const coverState = useProductCover(cover, onRefresh);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const menuAction = useRef<Overlay | null>(null);
  const menuId = useId();
  const triggerId = useId();
  const isBusy = busy || update.isPending;

  const openAction = (action: Action) => setOverlay({ action, snapshot: data });
  const closeAction = () => setOverlay(null);
  const openMenu = (event: MouseEvent<HTMLButtonElement>) => setAnchor(event.currentTarget);
  const selectAction = (action: Action) => {
    menuAction.current = { action, snapshot: data };
    setAnchor(null);
  };
  const finishMenuClose = () => {
    if (menuAction.current) setOverlay(menuAction.current);
    menuAction.current = null;
  };
  const updateSnapshot = async (payload: UpdateProductPayload) => {
    if (!overlay) return;
    const original = overlay.snapshot.product;
    await update.mutateAsync({ id: original.id, payload: { expected_version: original.version, ...payload } });
  };
  const original = overlay?.snapshot.product;

  return <Stack spacing={3} useFlexGap sx={{ position: "relative", minWidth: 0 }}>
    {busy && <LinearProgress aria-label={t("product:detail.refreshing")} sx={{ position: "absolute", insetInline: 0, top: -12 }} />}
    <Header>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{product.name}</Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.5, alignItems: "baseline", flexWrap: "wrap" }}>
          <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{business.name}</Typography>
          {product.code && <>
            <Box component="span" sx={{ color: "text.secondary" }} aria-hidden="true">·</Box>
            <Typography color="text.secondary" sx={{ overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums" }}>{product.code}</Typography>
          </>}
        </Stack>
      </Box>
      <HeaderActions>
        <Button variant="contained" startIcon={<EditOutlined />} disabled={isBusy} onClick={() => openAction("edit")}>
          {t("product:detail.edit")}
        </Button>
        <IconButton
          id={triggerId}
          aria-label={t("product:detail.actions")}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          aria-controls={anchor ? menuId : undefined}
          disabled={isBusy}
          onClick={openMenu}
          sx={{ border: 1, borderColor: "divider", width: 44, height: 44, borderRadius: 2 }}
        >
          <MoreHorizOutlined />
        </IconButton>
      </HeaderActions>
    </Header>

    <ProductDetailPanels data={data} busy={isBusy} coverState={coverState} onOpenCover={() => openAction("cover")} />
    <Menu
      open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      slotProps={{ list: { id: menuId, "aria-labelledby": triggerId }, transition: { onExited: finishMenuClose } }}
    >
      <MenuItem onClick={() => selectAction("history")} disabled={isBusy}>
        <ListItemIcon><HistoryOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:product_history.action")}</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => selectAction("division")} disabled={isBusy}>
        <ListItemIcon><CalculateOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("business:invoice_price_division.catalog_action")}</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => selectAction("priceRule")} disabled={isBusy}>
        <ListItemIcon><PriceChangeOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("product:detail.price_rule")}</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => selectAction("activity")} disabled={isBusy}>
        <ListItemIcon><PublishedWithChangesOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t(product.is_active ? "business:action_deactivate" : "business:action_activate")}</ListItemText>
      </MenuItem>
    </Menu>

    {overlay?.action === "edit" && <ProductEditDialog scope={scope} snapshot={overlay.snapshot} busy={busy} onClose={closeAction} />}
    {original && overlay?.action === "history" && <ProductHistoryDrawer product={original} onClose={closeAction} />}
    {original && overlay?.action === "division" && <InvoicePriceDivision
      mode="catalog" product={original} disabled={isBusy} onClose={closeAction}
      onSave={(ocr_price_division) => updateSnapshot({ ocr_price_division })}
    />}
    {original && overlay?.action === "priceRule" && <PriceRuleEditor
      mode="products" businessId={scope.businessId} source={original} disabled={isBusy} onClose={closeAction}
      onSave={(price_update_rule, price_update_divisor) => updateSnapshot({ price_update_rule, price_update_divisor })}
    />}
    {original && overlay?.action === "activity" && <ConfirmDialog
      open
      title={t(original.is_active ? "business:confirm_deactivate_product_title" : "business:confirm_activate_product_title")}
      message={t(original.is_active ? "business:confirm_deactivate_product_message" : "business:confirm_activate_product_message")}
      confirmText={t(original.is_active ? "business:action_deactivate" : "business:action_activate")}
      confirmDisabled={isBusy}
      isLoading={update.isPending}
      autoFocusCancel
      onClose={closeAction}
      onConfirm={async () => {
        try {
          await updateSnapshot({ is_active: !original.is_active });
          closeAction();
        } catch {
          // The mutation reports the error. Keep the confirmation open.
        }
      }}
    />}
    {overlay?.action === "cover" && <ProductCoverDialog
      cover={cover} name={product.name} busy={isBusy} state={coverState} onClose={closeAction}
    />}
  </Stack>;
}

export default function ProductDetail() {
  const { t } = useTranslation(["core", "product"]);
  const { businessId, productId } = useParams();
  const returnLink = useProductDetailReturn(businessId, productId);
  const { user, isSessionActive, isSessionValid, isRefreshing, sessionVersion } = useAuth();
  const target = productDetailTarget(businessId, productId);
  const scope = target && user?.id ? { ...target, actorId: user.id, sessionVersion } : null;
  const query = useProductDetail(scope, isSessionActive);
  const { data, unavailable, isError, isPending, isFetching, refetch } = query;
  const busy = isFetching || isRefreshing;
  const loading = Boolean(scope) && !unavailable && (isSessionValid ? isPending : isRefreshing);

  return <DetailLayout>
    <Button component={Link} {...returnLink} startIcon={<ArrowBackOutlined />} sx={{ justifySelf: "start", minHeight: 44 }}>
      {t("product:detail.back")}
    </Button>
    {(!scope || unavailable || (!isSessionValid && !loading)) && <Alert severity="info">{t("product:detail.unavailable")}</Alert>}
    {scope && isSessionValid && !unavailable && isError && <Alert
      severity="error"
      action={<Button disabled={busy} onClick={() => void refetch()}>{t("core:retry")}</Button>}
    >
      {t("product:detail.error")}
    </Alert>}
    <Skeleton loading={loading} fallback={<Stack spacing={3} role="status" aria-label={t("product:detail.loading")}>
      <HeaderCardSkeleton />
      <SummaryGrid>
        <KpiCardSkeleton />
        <KpiCardSkeleton />
      </SummaryGrid>
    </Stack>}>
      {scope && isSessionValid && data && <ProductDetailRead
        key={JSON.stringify([scope.actorId, scope.sessionVersion, scope.businessId, scope.productId])}
        scope={scope}
        data={data}
        busy={busy}
        onRefresh={async () => (await refetch()).isSuccess}
      />}
    </Skeleton>
  </DetailLayout>;
}
