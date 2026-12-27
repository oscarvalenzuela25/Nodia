import { type MouseEvent, type RefObject, useEffect, useId, useRef, useState } from "react";
import { Alert, Box, Button, IconButton, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Skeleton as MuiSkeleton, Stack, Typography } from "@mui/material";
import { ThemeProvider, useTheme, type Theme } from "@mui/material/styles";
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
import useAuth from "../../../../hooks/useAuth";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
import { useProductDetailReturn } from "../../infrastructure/productDetailNavigation";
import type { UpdateProductPayload } from "../../infrastructure/types";
import { useUpdateProduct } from "../../infrastructure/useServices";
import PriceRuleEditor from "../BusinessDetail/components/ProductsTab/components/PriceRuleEditor";
import ProductHistoryDrawer from "../BusinessDetail/components/ProductsTab/components/ProductHistoryDrawer";
import InvoicePriceDivision from "../BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/InvoicePriceDivision";
import CategoryAssignmentEntry from "./CategoryAssignmentEntry";
import { ProductDetailPanels, ProductDetailStatus } from "./ProductDetailPanels";
import { ProductDetailEditor } from "./ProductDetailEditor";
import { ProductDetailRecovery } from "./ProductDetailRecovery";
import { ProductGallery, ProductGalleryDialog } from "./ProductGallery";
import { useProductDetailSave } from "./infrastructure/detailSave";
import { productDetailTarget, type ProductDetailData } from "./infrastructure/services";
import { type ProductDetailScope, useProductDetail } from "./infrastructure/useServices";
import { CoverFrame } from "./galleryStyles";
import { detailErrorAlertSx, DetailLayout, DetailTitle, Fact, FactList, Header, HeaderActions, Panel, SummaryGrid } from "./styles";

type Action = "history" | "division" | "priceRule" | "activity" | "cover" | "categories";
type Overlay = { action: Action; snapshot: ProductDetailData };

function ProductDetailWorkspace({ data, scope, busy, onReload, title, legacyTheme }: {
  data: ProductDetailData;
  scope: ProductDetailScope;
  busy: boolean;
  onReload: () => Promise<ProductDetailData | null>;
  title: RefObject<HTMLHeadingElement | null>;
  legacyTheme: Theme;
}) {
  const { t } = useTranslation(["business", "product"]);
  const update = useUpdateProduct();
  const { product, business, images } = data;
  const save = useProductDetailSave(scope);
  const [editing, setEditing] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const selectedIndex = Math.max(0, images.findIndex(image => image.id === selection));
  const selected = images[selectedIndex];
  const workspace = useRef<HTMLDivElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const overlayTrigger = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef<"edit" | "overlay" | null>(null);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const menuAction = useRef<Overlay | null>(null);
  const menuId = useId();
  const triggerId = useId();
  const isBusy = busy || update.isPending || save.isPending;
  const onRefresh = async () => Boolean(await onReload());

  useEffect(() => {
    if (editing || overlay || isBusy || !restoreFocus.current) return;
    const frame = requestAnimationFrame(() => {
      const origin = restoreFocus.current === "edit" ? editButton.current : overlayTrigger.current;
      restoreFocus.current = null;
      overlayTrigger.current = null;
      const doc = workspace.current?.ownerDocument;
      const focused = doc?.activeElement;
      if (focused && focused !== doc?.body && !workspace.current?.contains(focused) &&
          !focused.closest('[role="dialog"]')) return;
      if (origin?.isConnected && !origin.disabled) origin.focus({ preventScroll: true });
      else title.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [editing, overlay, isBusy, title]);

  const openCover = (event: MouseEvent<HTMLButtonElement>) => {
    overlayTrigger.current = event.currentTarget;
    setOverlay({ action: "cover", snapshot: data });
  };
  const closeAction = () => {
    restoreFocus.current = "overlay";
    setOverlay(null);
  };
  const openMenu = (event: MouseEvent<HTMLButtonElement>) => setAnchor(event.currentTarget);
  const selectAction = (action: Action) => {
    overlayTrigger.current = menuButton.current;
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
    onExit={() => { restoreFocus.current = "edit"; setEditing(false); }}
  />;

  return <Stack ref={workspace} spacing={3} useFlexGap sx={{ position: "relative", minWidth: 0 }}>
    {busy && <LinearProgress aria-label={t("product:detail.refreshing")} sx={{ position: "absolute", insetInline: 0, top: -12 }} />}
    <Header>
      <Box sx={{ minWidth: 0 }}>
        <DetailTitle ref={title} tabIndex={-1}>{product.name}</DetailTitle>
        <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.5, alignItems: "baseline", flexWrap: "wrap" }}>
          <Typography color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{business.name}</Typography>
          {product.code && <>
            <Box component="span" sx={{ color: "text.secondary" }} aria-hidden="true">·</Box>
            <Typography color="text.secondary" sx={{ overflowWrap: "anywhere", fontVariantNumeric: "tabular-nums" }}>{product.code}</Typography>
          </>}
        </Stack>
        <ProductDetailStatus product={product} />
      </Box>
      <HeaderActions>
        <Button ref={editButton} variant="contained" startIcon={<EditOutlined />} disabled={isBusy || save.pendingRecovery}
          onClick={() => { save.resetIssue(); setEditing(true); }}
        >
          {t("product:detail.edit")}
        </Button>
        <IconButton
          ref={menuButton}
          id={triggerId}
          aria-label={t("product:detail.actions")}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          aria-controls={anchor ? menuId : undefined}
          disabled={isBusy || save.pendingRecovery}
          onClick={openMenu}
          sx={{ border: 1, borderColor: "divider", width: 44, height: 44, borderRadius: 0 }}
        >
          <MoreHorizOutlined />
        </IconButton>
      </HeaderActions>
    </Header>

    {save.pendingRecovery && <ProductDetailRecovery save={save} busy={isBusy} />}
    <ProductDetailPanels data={data} identityInHeader gallery={<ProductGallery images={images} productName={product.name}
      selectedId={selection} onSelect={setSelection} onRefresh={onRefresh} onEnlarge={openCover} busy={isBusy}
    />} />
    <Menu
      open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      slotProps={{
        list: { id: menuId, "aria-labelledby": triggerId },
        paper: { sx: clientEditorialTypography },
        transition: { onExited: finishMenuClose },
      }}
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
      closeOnEscape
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
    {overlay?.action === "categories" && (
      <ThemeProvider theme={() => legacyTheme}>
        <CategoryAssignmentEntry scope={scope} onClose={closeAction} />
      </ThemeProvider>
    )}
    {overlay?.action === "cover" && <ProductGalleryDialog
      image={selected} name={selectedIndex === 0 ? t("product:detail.cover_alt", { name: product.name })
        : t("product:detail.image_alt", { name: product.name, number: selectedIndex + 1 })} busy={isBusy}
      onRefresh={onRefresh} onClose={closeAction}
    />}
  </Stack>;
}

export default function ProductDetail({ focusOnMount = false }: { focusOnMount?: boolean }) {
  const { t } = useTranslation(["core", "product"]);
  const legacyTheme = useTheme();
  const { businessId, productId } = useParams();
  const returnLink = useProductDetailReturn(businessId, productId);
  const { user, isSessionActive, isSessionValid, isRefreshing, sessionVersion } = useAuth();
  const target = productDetailTarget(businessId, productId);
  const scope = target && user?.id ? { ...target, actorId: user.id, sessionVersion } : null;
  const query = useProductDetail(scope, isSessionActive);
  const { data, unavailable, isError, isPending, isFetching, refetch } = query;
  const busy = isFetching || isRefreshing;
  const loading = Boolean(scope) && !unavailable && (isSessionValid ? isPending : isRefreshing);
  const title = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLAnchorElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const focusOnRecovery = useRef(focusOnMount);

  useEffect(() => {
    if (!focusOnRecovery.current || busy || loading) return;
    const frame = requestAnimationFrame(() => {
      focusOnRecovery.current = false;
      const doc = back.current?.ownerDocument;
      if (doc && (doc.activeElement === doc.body || doc.activeElement === retry.current)) {
        const destination = isError && !unavailable ? retry.current : title.current ?? back.current;
        destination?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, loading, isError, unavailable]);

  return <EditorialThemeProvider><DetailLayout>
    <Button ref={back} component={Link} {...returnLink} startIcon={<ArrowBackOutlined />} sx={{ justifySelf: "start", minHeight: 44 }}>
      {t("product:detail.back")}
    </Button>
    {(!scope || unavailable || (!isSessionValid && !loading)) && <Alert severity="info">{t("product:detail.unavailable")}</Alert>}
    {scope && isSessionValid && !unavailable && isError && <Alert
      severity="error"
      sx={detailErrorAlertSx}
      action={<Button ref={retry} disabled={busy} onClick={() => {
        focusOnRecovery.current = true;
        void refetch();
      }}>{t("core:retry")}</Button>}
    >
      {t("product:detail.error")}
    </Alert>}
    <Skeleton loading={loading} fallback={<Stack spacing={3} role="status" aria-label={t("product:detail.loading")}>
      <Header aria-hidden="true">
        <Box sx={{ minWidth: 0 }}>
          <MuiSkeleton animation={false} width="62%" height={44} />
          <MuiSkeleton animation={false} width="40%" height={28} />
        </Box>
      </Header>
      <SummaryGrid aria-hidden="true">
        <Panel>
          <MuiSkeleton animation={false} width="45%" height={28} />
          <MuiSkeleton animation={false} width="32%" height={20} />
          <CoverFrame>
            <MuiSkeleton animation={false} variant="rectangular" width="100%" height="100%" />
          </CoverFrame>
        </Panel>
        <Stack spacing={3}>
          <Panel>
            <MuiSkeleton animation={false} width="45%" height={28} />
            <MuiSkeleton animation={false} width="32%" height={40} />
            <FactList>
              {[0, 1, 2, 3].map((index) => (
                <Fact key={index}>
                  <MuiSkeleton animation={false} component="dt" width="70%" />
                  <MuiSkeleton animation={false} component="dd" width="50%" />
                </Fact>
              ))}
            </FactList>
          </Panel>
          <Panel>
            <MuiSkeleton animation={false} width="42%" height={28} />
            <MuiSkeleton animation={false} width="52%" height={26} />
          </Panel>
        </Stack>
      </SummaryGrid>
    </Stack>}>
      {scope && isSessionValid && data && <ProductDetailWorkspace
        key={JSON.stringify([scope.actorId, scope.sessionVersion, scope.businessId, scope.productId])}
        scope={scope}
        data={data}
        busy={busy}
        title={title}
        legacyTheme={legacyTheme}
        onReload={async () => {
          const fresh = await refetch();
          return fresh.isSuccess && fresh.data.kind === "available" ? fresh.data.detail : null;
        }}
      />}
    </Skeleton>
  </DetailLayout></EditorialThemeProvider>;
}
