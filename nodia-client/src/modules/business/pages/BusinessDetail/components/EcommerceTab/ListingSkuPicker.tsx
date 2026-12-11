import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import { formatClp } from "../../../../infrastructure/salesPolicies";
import { CatalogReasons } from "./CatalogReasons";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { useSkuCandidates } from "./infrastructure/useListingServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { maxCatalogSearch } from "./listingSchemas";
import type { SkuCandidate } from "./listingSchemas";
import { CardActions, CategoryCard } from "./styles";
import type { StoreScope } from "./types";

export function ListingSkuInfo({ sku, variantId }: { sku: SkuCandidate; variantId?: string }) {
  const { t, i18n } = useTranslation(["business", "product"]);
  const amount = sku.price && formatClp(sku.price.amountMinor, i18n.language);
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <Typography variant="subtitle2">{sku.name}</Typography>
      <Typography variant="body2" color="text.secondary">
        {sku.code || t("business:ecommerce.sku_reference", { id: sku.id })}
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
        <Typography variant="body2">
          {amount ? t("product:price_per_unit", { price: amount, unit: t(`product:units_price.${sku.measurementUnit}`) })
            : t("business:ecommerce.listing_price_unavailable")}
        </Typography>
        {sku.priceSource === "offer" && sku.price && <Chip size="small" label={t("business:ecommerce.listing_offer_price")} />}
      </Stack>
      {sku.linkedVariantId && sku.linkedVariantId !== variantId &&
        <Typography variant="body2" color="text.secondary">{t("business:ecommerce.sku_linked_elsewhere")}</Typography>}
      <CatalogReasons codes={sku.reasonCodes} />
    </Stack>
  );
}

export function ListingSkuPicker({ scope, currentVariantId, paused, onClose, onSelect }: {
  scope: StoreScope;
  currentVariantId?: string;
  paused: boolean;
  onClose: () => void;
  onSelect: (sku: SkuCandidate) => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const [search, setSearch] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const candidates = useSkuCandidates(scope, search.trim(), cursors.at(-1), !paused);
  const denied = isEcommerceAccessError(candidates.error);
  const disabled = paused || denied || candidates.isFetching;
  const items = denied ? undefined : candidates.data?.items;
  return (
    <BaseModal open title={t("business:ecommerce.listing_choose_sku")} onClose={onClose}
      actions={<Button onClick={onClose}>{t("core:cancel")}</Button>}>
      <Stack spacing={1.5} aria-busy={candidates.isFetching}>
        <InputSearch value={search} autoFocus disabled={disabled} ariaLabel={t("business:ecommerce.search_skus")}
          placeholder={t("business:ecommerce.search_skus")} onChange={value => {
            setSearch(Array.from(value).slice(0, maxCatalogSearch).join(""));
            setCursors([]);
          }} />
        <StoreReadFeedback error={candidates.error} loading={candidates.isLoading}
          fetching={candidates.isFetching} retry={candidates.refetch} />
        {items?.length === 0 && <Alert severity="info">{t("business:ecommerce.no_sku_candidates")}</Alert>}
        {items?.map(item => (
          <CategoryCard key={item.id} variant="outlined">
            <ListingSkuInfo sku={item} variantId={currentVariantId} />
            <Button variant="outlined" disabled={disabled} onClick={() => onSelect(item)}
              aria-label={t("business:ecommerce.named_action", {
                action: t("business:ecommerce.listing_link_sku"),
                name: t("business:ecommerce.sku_picker_label", {
                  name: item.name, reference: item.code || t("business:ecommerce.sku_reference", { id: item.id }),
                }),
              })}>
              {t("business:ecommerce.listing_link_sku")}
            </Button>
          </CategoryCard>
        ))}
        {!denied && (cursors.length > 0 || candidates.data?.nextCursor) && (
          <CardActions sx={{ justifyContent: "flex-end" }}>
            <Button variant="outlined" disabled={disabled || !cursors.length}
              onClick={() => setCursors(previous => previous.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
            <Button variant="outlined" disabled={disabled || !candidates.data?.nextCursor} onClick={() => {
              const next = candidates.data?.nextCursor;
              if (next) setCursors(previous => [...previous, next]);
            }}>{t("business:ecommerce.next")}</Button>
          </CardActions>
        )}
      </Stack>
    </BaseModal>
  );
}
