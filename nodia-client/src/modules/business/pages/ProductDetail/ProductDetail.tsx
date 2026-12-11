import { type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { Alert, Box, Button, IconButton, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import CalculateOutlined from "@mui/icons-material/CalculateOutlined";
import CategoryOutlined from "@mui/icons-material/CategoryOutlined";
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
import { useProductDetailReturn } from "../../infrastructure/productDetailNavigation";
import type { UpdateProductPayload } from "../../infrastructure/types";
import { useUpdateProduct } from "../../infrastructure/useServices";
import PriceRuleEditor from "../BusinessDetail/components/ProductsTab/components/PriceRuleEditor";
import ProductHistoryDrawer from "../BusinessDetail/components/ProductsTab/components/ProductHistoryDrawer";
import InvoicePriceDivision from "../BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoicePriceDivision";
import CategoryAssignmentEntry from "./CategoryAssignmentEntry";
import { ProductDetailPanels } from "./ProductDetailPanels";
import { ProductDetailEditor } from "./ProductDetailEditor";
import { ProductDetailRecovery } from "./ProductDetailRecovery";
import { ProductGallery, ProductGalleryDialog } from "./ProductGallery";
import { useProductDetailSave } from "./infrastructure/detailSave";
import { productDetailTarget, type ProductDetailData } from "./infrastructure/services";
import { type ProductDetailScope, useProductDetail } from "./infrastructure/useServices";
import { DetailLayout, Header, HeaderActions, SummaryGrid } from "./styles";

type Action = "history" | "division" | "priceRule" | "activity" | "cover" | "categories";
type Overlay = { action: Action; snapshot: ProductDetailData };

function ProductDetailWorkspace({ data, scope, busy, onReload }: {
  data: ProductDetailData;
  scope: ProductDetailScope;
  busy: boolean;
  onReload: () => Promise<ProductDetailData | null>;
}) {
  const { t } = useTranslation(["business", "product"]);
  const update = useUpdateProduct();
  const { product, business, images } = data;
  const save = useProductDetailSave(scope);
  const [editing, setEditing] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const selectedIndex = Math.max(0, images.findIndex(image => image.id === selection));
  const selected = images[selectedIndex];
  const editButton = useRef<HTMLButtonElement>(null);
  const restoreEditFocus = useRef(false);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const menuAction = useRef<Overlay | null>(null);
  const menuId = useId();
  const triggerId = useId();
  const isBusy = busy || update.isPending || save.isPending;
  const onRefresh = async () => Boolean(await onReload());
  useEffect(() => {
    if (!editing && !isBusy && restoreEditFocus.current) {
      restoreEditFocus.current = false;
      editButton.current?.focus();
    }
  }, [editing, isBusy]);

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

  if (save.issue === "denied") return <Alert severity="info">{t("product:detail.unavailable")}</Alert>;
  if (editing) return <ProductDetailEditor
    data={data} scope={scope} busy={busy} save={save} onReload={onReload}
    onExit={() => { restoreEditFocus.current = true; setEditing(false); }}
  />;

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
        <Button ref={editButton} variant="contained" startIcon={<EditOutlined />} disabled={isBusy || save.pendingRecovery}
          onClick={() => { save.resetIssue(); setEditing(true); }}
        >
          {t("product:detail.edit")}
        </Button>
        <IconButton
          id={triggerId}
          aria-label={t("product:detail.actions")}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          aria-controls={anchor ? menuId : undefined}
          disabled={isBusy || save.pendingRecovery}
          onClick={openMenu}
          sx={{ border: 1, borderColor: "divider", width: 44, height: 44, borderRadius: 2 }}
        >
          <MoreHorizOutlined />
        </IconButton>
      </HeaderActions>
    </Header>

    {save.pendingRecovery && <ProductDetailRecovery save={save} busy={isBusy} />}
    <ProductDetailPanels data={data} gallery={<ProductGallery images={images} productName={product.name}
      selectedId={selection} onSelect={setSelection} onRefresh={onRefresh} onEnlarge={() => openAction("cover")} busy={isBusy}
    />} />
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
      <MenuItem onClick={() => selectAction("categories")} disabled={isBusy}>
        <ListItemIcon><CategoryOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t("product:category_assignment.action")}</ListItemText>
      </MenuItem>
      <MenuItem onClick={() => selectAction("activity")} disabled={isBusy}>
        <ListItemIcon><PublishedWithChangesOutlined fontSize="small" /></ListItemIcon>
        <ListItemText>{t(product.is_active ? "business:action_deactivate" : "business:action_activate")}</ListItemText>
      </MenuItem>
    </Menu>

    {original && overlay?.action === "history" && <ProductHistoryDrawer product={original} onClose={closeAction} />}
    {original && overlay?.action === "division" && <InvoicePriceDivision
      mode="catalog" product={original} disabled={isBusy} onClose={closeAction}
      onSave={updateSnapshot}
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
    {overlay?.action === "categories" && <CategoryAssignmentEntry scope={scope} onClose={closeAction} />}
    {overlay?.action === "cover" && <ProductGalleryDialog
      image={selected} name={selectedIndex === 0 ? t("product:detail.cover_alt", { name: product.name })
        : t("product:detail.image_alt", { name: product.name, number: selectedIndex + 1 })} busy={isBusy}
      onRefresh={onRefresh} onClose={closeAction}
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
      {scope && isSessionValid && data && <ProductDetailWorkspace
        key={JSON.stringify([scope.actorId, scope.sessionVersion, scope.businessId, scope.productId])}
        scope={scope}
        data={data}
        busy={busy}
        onReload={async () => {
          const fresh = await refetch();
          return fresh.isSuccess && fresh.data.kind === "available" ? fresh.data.detail : null;
        }}
      />}
    </Skeleton>
  </DetailLayout>;
}
