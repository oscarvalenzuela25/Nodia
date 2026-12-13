import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { productDetailPath } from "../../../../constants/routes";
import { useInventory } from "./infrastructure/useInventoryServices";
import { inventoryStatuses, type InventoryItem, type InventoryStatus } from "./inventorySchemas";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { CardActions, CategoryCard } from "./styles";
import type { StoreScope } from "./types";

const quantities = ["recordedBalanceMillis", "heldMillis", "availableMillis"] as const;

function InventoryRow({ item, scope, formatter, disabled }: {
  item: InventoryItem; scope: StoreScope; formatter: Intl.NumberFormat; disabled: boolean;
}) {
  const { t } = useTranslation(["business", "product"]);
  return (
    <CategoryCard variant="outlined">
      <Stack spacing={1.5}>
        <Box>
          <Typography component="h4" variant="subtitle1">
            {item.name} {item.code && item.code !== item.name && <Typography component="span" variant="body2" color="text.secondary">{item.code}</Typography>}
          </Typography>
          <Typography variant="body2" color={item.isSellable ? "success.main" : "text.secondary"}>
            {item.reasonCode ? t(`business:ecommerce.inventory_reasons.${item.reasonCode}`) : t("business:ecommerce.inventory_ready")}
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary">
          {t("product:measurement_unit")} · {t(`product:units.${item.measurementUnit}`)}
        </Typography>
        <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          maxWidth: 520, columnGap: 1, alignItems: "end" }}>
          {quantities.map(field => {
            const value = item[field];
            return <Box key={field}>
              <Typography component="dt" variant="caption" color="text.secondary">
                {t(`business:ecommerce.inventory_amounts.${field}`)}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}>
                {value === null ? t("business:ecommerce.inventory_unknown")
                  : formatter.format(Number(value) / 1000)}
              </Typography>
            </Box>;
          })}
        </Box>
      </Stack>
      {scope.canOpenProduct && <CardActions>
        <Button component={Link} to={productDetailPath(scope.businessId, item.productId)} variant="outlined"
          disabled={disabled} aria-label={t("business:ecommerce.inventory_open_named", { name: item.name })}>
          {t("business:ecommerce.inventory_open")}
        </Button>
      </CardActions>}
    </CategoryCard>
  );
}

export function InventoryView({ scope, busy }: { scope: StoreScope; busy: boolean }) {
  const { t, i18n } = useTranslation("business");
  const [status, setStatus] = useState<InventoryStatus>("all");
  const [cursors, setCursors] = useState<string[]>([]);
  const query = useInventory(scope, status, cursors.at(-1));
  const page = query.isError ? undefined : query.data;
  const disabled = busy || query.isFetching;
  const formatter = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 3 });
  return (
    <Stack spacing={2} aria-busy={query.isFetching}>
      <Stack spacing={0.5}>
        <Typography component="h3" variant="h6">{t("business:ecommerce.inventory")}</Typography>
        <Typography variant="body2" color="text.secondary">{t("business:ecommerce.inventory_help")}</Typography>
      </Stack>
      <Stack spacing={2} direction={{ xs: "column", sm: "row" }} sx={{ alignItems: { sm: "center" } }}>
        <Box sx={{ flex: 1 }}>
          <SelectSingleInput label={t("business:ecommerce.inventory_filter")} searchable={false} clearable={false}
            value={status} options={inventoryStatuses.map(value => ({ value, label: t(`business:ecommerce.inventory_filters.${value}`) }))}
            disabled={disabled} onChange={value => {
              const selected = inventoryStatuses.find(option => option === value);
              if (selected && selected !== status) {
                setStatus(selected);
                setCursors([]);
              }
            }} />
        </Box>
        <CardActions>
          <Button variant="outlined" disabled={disabled} onClick={() => { void query.refetch(); }}>
            {t("business:ecommerce.inventory_refresh")}
          </Button>
        </CardActions>
      </Stack>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={disabled}
        retry={() => { void query.refetch(); }} />
      {page && <>
        <Typography variant="body2" color="text.secondary" role="status">
          {t("business:ecommerce.inventory_observed", { date: new Date(page.observedAt).toLocaleString(i18n.language) })}
        </Typography>
        {!page.items.length && <Alert severity="info">{t("business:ecommerce.inventory_empty")}</Alert>}
        {page.items.map(item => <InventoryRow key={item.productId} item={item} scope={scope}
          formatter={formatter} disabled={disabled} />)}
      </>}
      {(cursors.length > 0 || page?.nextCursor) && <CardActions>
        <Button variant="outlined" disabled={disabled || !cursors.length} onClick={() => setCursors(previous => previous.slice(0, -1))}>
          {t("business:ecommerce.previous")}
        </Button>
        <Button variant="outlined" disabled={disabled || !page?.nextCursor} onClick={() => {
          const next = page?.nextCursor;
          if (next) setCursors(previous => [...previous, next]);
        }}>
          {t("business:ecommerce.next")}
        </Button>
      </CardActions>}
    </Stack>
  );
}
