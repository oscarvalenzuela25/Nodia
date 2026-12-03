import { type ReactNode, useId } from "react";
import { Chip, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import { useTranslation } from "react-i18next";
import { formatStock } from "../../infrastructure/productStock";
import { formatClp } from "../../infrastructure/salesPolicies";
import type { ProductDetailData } from "./infrastructure/services";
import { Fact, FactList, Panel, SummaryGrid } from "./styles";

export function ProductPanel({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return <Panel aria-labelledby={id}>
    <Typography id={id} component="h2" variant="h6">{title}</Typography>
    {children}
  </Panel>;
}

function DetailFact({ label, children }: { label: string; children: ReactNode }) {
  return <Fact>
    <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
    <Typography component="dd" variant="body1" sx={{ fontWeight: 600 }}>{children}</Typography>
  </Fact>;
}

export function ProductDetailPanels({ data, gallery }: {
  data: Pick<ProductDetailData, "product" | "provider">;
  gallery: ReactNode;
}) {
  const { t, i18n } = useTranslation(["business", "core", "product"]);
  const { product, provider } = data;
  const publication = t("business:publication.label");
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
        <ProductPanel title={t("product:detail.status")}>
          <FactList>
            <DetailFact label={t("product:detail.pos_activity")}>
              <Chip
                component="span"
                size="small"
                color={product.is_active ? "success" : "default"}
                label={t(product.is_active ? "business:status_active" : "business:status_inactive")}
              />
            </DetailFact>
            <DetailFact label={publication}>
              <Stack component="span" direction="row" spacing={0.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Chip
                  component="span"
                  size="small"
                  color={product.is_publish ? "info" : "default"}
                  label={t(product.is_publish ? "business:publication.published" : "business:publication.unpublished")}
                />
                <Tooltip title={t("business:pos.field_help.is_publish")} describeChild>
                  <IconButton
                    aria-label={t("business:pos.field_help_label", { field: publication })}
                    size="small"
                    sx={{ width: { xs: 44, sm: 32 }, height: { xs: 44, sm: 32 } }}
                  >
                    <InfoOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </DetailFact>
          </FactList>
        </ProductPanel>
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
      </Stack>
    </SummaryGrid>
    <SummaryGrid>
      <ProductPanel title={t("product:detail.identity")}>
        <FactList>
          <DetailFact label={t("business:product_name")}>{product.name}</DetailFact>
          <DetailFact label={t("business:product_alias")}>{product.alias || valueNotSet}</DetailFact>
          <DetailFact label={t("business:product_invoice_code")}>{product.code || valueNotSet}</DetailFact>
          <DetailFact label={t("business:pos.barcode")}>{product.barcode || valueNotSet}</DetailFact>
          <DetailFact label={t("product:measurement_unit")}>{unit}</DetailFact>
          <DetailFact label={t("business:product_provider")}>{provider?.name || valueNotSet}</DetailFact>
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
    </SummaryGrid>
  </>;
}
