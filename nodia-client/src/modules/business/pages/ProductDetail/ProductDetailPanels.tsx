import { type ReactNode, useId, useState } from "react";
import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { useTranslation } from "react-i18next";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
import { formatStock } from "../../infrastructure/productStock";
import { formatClp } from "../../infrastructure/salesPolicies";
import type { ProductDetailData } from "./infrastructure/services";
import { DetailSectionTitle, Fact, FactList, HeaderFacts, Panel, SummaryGrid } from "./styles";

export function ProductPanel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return <Panel aria-labelledby={id}>
    <DetailSectionTitle id={id}>{title}</DetailSectionTitle>
    {children}
  </Panel>;
}

function DetailFact({ label, children }: { label: string; children: ReactNode }) {
  return <Fact>
    <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
    <Typography component="dd" variant="body1" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
      {children}
    </Typography>
  </Fact>;
}

export function ProductDetailStatus({ product }: { product: Pick<ProductDetailData["product"], "is_active" | "is_publish"> }) {
  const { t } = useTranslation("business");
  const publication = t("publication.label");
  const [showHelp, setShowHelp] = useState(false);

  return <HeaderFacts>
    <DetailFact label={t("product:detail.pos_activity")}>
      <Stack component="span" direction="row" sx={{ alignItems: "center", gap: 0.75 }}>
        <Box component="span" aria-hidden sx={{
          width: 7, height: 7, flexShrink: 0, borderRadius: "50%",
          bgcolor: product.is_active ? "success.main" : "text.secondary",
        }} />
        {t(product.is_active ? "status_active" : "status_inactive")}
      </Stack>
    </DetailFact>
    <DetailFact label={publication}>
      <Stack component="span" direction="row" sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 0.5 }}>
        {t(product.is_publish ? "publication.published" : "publication.unpublished")}
        <Tooltip
          open={showHelp}
          disableFocusListener
          disableHoverListener
          disableTouchListener
          disableInteractive
          describeChild
          title={t("pos.field_help.is_publish")}
          slotProps={{ transition: { timeout: 0 }, tooltip: { sx: clientEditorialTypography } }}
        >
          <IconButton
            aria-label={t("pos.field_help_label", { field: publication })}
            aria-expanded={showHelp}
            size="small"
            onClick={({ currentTarget }) => {
              currentTarget.focus({ preventScroll: true });
              setShowHelp((visible) => !visible);
            }}
            onBlur={() => setShowHelp(false)}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !showHelp) return;
              event.stopPropagation();
              setShowHelp(false);
            }}
            sx={{ width: 44, height: 44, my: -1 }}
          >
            <InfoOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    </DetailFact>
  </HeaderFacts>;
}

export function ProductDetailPanels({ data, gallery, identityInHeader = false }: {
  data: Pick<ProductDetailData, "product" | "provider">;
  gallery: ReactNode;
  identityInHeader?: boolean;
}) {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const { product, provider } = data;
  const valueNotSet = t("business:pos.value_not_set");
  const language = i18n.resolvedLanguage ?? i18n.language;
  const money = (value: number | string | null) => value === null ? valueNotSet : formatClp(value, language);
  const yesNo = (enabled: boolean) => t(enabled ? "business:pos.yes" : "business:pos.no");
  const unit = t(`product:units.${product.measurement_unit}`);
  const date = new Intl.DateTimeFormat(language.startsWith("en") ? "en-CL" : "es-CL", {
    dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago",
  });

  return <>
    <SummaryGrid>
      {gallery}
      <Stack spacing={3} sx={{ minWidth: 0 }}>
        {!identityInHeader && (
          <ProductPanel title={t("product:detail.status")}>
            <ProductDetailStatus product={product} />
          </ProductPanel>
        )}
        <ProductPanel title={t("product:detail.prices")}>
          <Stack>
            <Typography variant="body2" color="text.secondary">{t("product:detail.effective_price")}</Typography>
            <Typography variant="h4" component="p" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
              {money(product.effective_price)}
            </Typography>
          </Stack>
          <FactList>
            <DetailFact label={t("product:detail.regular_price")}>{money(product.sale_price)}</DetailFact>
            <DetailFact label={t("product:detail.offer_price")}>{product.is_offer_enabled && product.offer_price !== null ? money(product.offer_price) : t("product:detail.no_offer")}</DetailFact>
            <DetailFact label={t("business:product_cost_price")}>{money(product.cost_price)}</DetailFact>
            <DetailFact label={t("business:product_cost_tax")}>{money(product.cost_price_tax)}</DetailFact>
          </FactList>
        </ProductPanel>
        <ProductPanel title={t("product:detail.inventory")}>
          <FactList>
            <DetailFact label={t("business:product_stock")}>
              {product.track_stock ? formatStock(product, language) : t("business:stock_tracking.untracked")}
            </DetailFact>
            <DetailFact label={t("business:stock_tracking.track")}>{yesNo(product.track_stock)}</DetailFact>
            <DetailFact label={t("business:stock_tracking.allow_zero_sales")}>
              {product.track_stock ? yesNo(product.allow_zero_stock_sales) : t("product:detail.not_applicable")}
            </DetailFact>
            <DetailFact label={t("business:product_updated_at")}>
              <time dateTime={product.updated_at}>{date.format(new Date(product.updated_at))}</time>
            </DetailFact>
          </FactList>
        </ProductPanel>
      </Stack>
    </SummaryGrid>
    <ProductPanel title={t("product:detail.identity")}>
      <FactList sx={{ gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
        {!identityInHeader && <DetailFact label={t("business:product_name")}>{product.name}</DetailFact>}
        <DetailFact label={t("business:product_alias")}>{product.alias || valueNotSet}</DetailFact>
        {(!identityInHeader || !product.code) && (
          <DetailFact label={t("business:product_invoice_code")}>{product.code || valueNotSet}</DetailFact>
        )}
        <DetailFact label={t("business:pos.barcode")}>{product.barcode || valueNotSet}</DetailFact>
        <DetailFact label={t("product:measurement_unit")}>{unit}</DetailFact>
        <DetailFact label={t("business:product_provider")}>{provider?.name || valueNotSet}</DetailFact>
      </FactList>
    </ProductPanel>
  </>;
}
