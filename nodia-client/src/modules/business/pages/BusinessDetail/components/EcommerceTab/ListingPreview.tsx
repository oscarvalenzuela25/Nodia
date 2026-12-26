import { Alert, Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { ListingSkuInfo } from "./ListingSkuPicker";
import { ListingMediaPreview } from "./ListingMediaPreview";
import type { ListingScope } from "./infrastructure/editorialServices";
import type { MediaItem } from "./editorialSchemas";
import type { ListingDetail } from "./listingSchemas";
import { CardActions, FieldGrid } from "./styles";

export function ListingPreview({ scope, listing, images, onClose }: {
  scope: ListingScope;
  listing: ListingDetail;
  images: MediaItem[];
  onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const [position, setPosition] = useState(0);
  const current = images[position];
  const activeVariants = listing.variants.filter(variant => variant.isActive);
  const hasPublishableVariant = activeVariants.some(variant => variant.product.publicationEligible);
  return (
    <BaseModal open size="lg" title={t("business:ecommerce.editorial_preview")} onClose={onClose}
      actions={<Button onClick={onClose}>{t("core:close")}</Button>}>
      <Stack spacing={2}>
        <Alert severity="info">{t("business:ecommerce.editorial_preview_private", { version: listing.version })}</Alert>
        <FieldGrid>
          {current ? <Stack spacing={1}>
            <ListingMediaPreview key={current.mediaId} scope={scope} item={current} />
            {images.length > 1 && <CardActions>
              <Button variant="outlined" disabled={position === 0} onClick={() => setPosition(value => value - 1)}>
                {t("business:ecommerce.previous")}
              </Button>
              <Button variant="outlined" disabled={position === images.length - 1}
                onClick={() => setPosition(value => value + 1)}>
                {t("business:ecommerce.next")}
              </Button>
            </CardActions>}
          </Stack> : <Paper variant="outlined" sx={{ display: "grid", alignItems: "center", minHeight: 160, p: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
              {t("business:ecommerce.media_empty")}
            </Typography>
          </Paper>}
          <Stack spacing={1} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            <Typography variant="h5" component="h3">{listing.title}</Typography>
            <Typography variant="caption" color="text.secondary">/{listing.slug}</Typography>
            {listing.summary && <Typography variant="body2">{listing.summary}</Typography>}
            {listing.descriptionMarkdown && (
              <Box sx={{ "& :first-of-type": { mt: 0 }, "& pre": { whiteSpace: "pre-wrap" } }}>
                <ReactMarkdown skipHtml disallowedElements={["a", "img"]} unwrapDisallowed>
                  {listing.descriptionMarkdown}
                </ReactMarkdown>
              </Box>
            )}
          </Stack>
        </FieldGrid>
        {activeVariants.length > 0 && <Stack spacing={1}>
          <Typography variant="subtitle1" component="h4">{t("business:ecommerce.listing_variants")}</Typography>
          {activeVariants.map(variant => {
            const labels = listing.options.flatMap(option => {
              const optionValue = variant.values.find(value => value.optionId === option.id)?.valueId;
              const value = option.values.find(item => item.id === optionValue);
              return value ? [option.name + " · " + value.label] : [];
            });
            return (
              <Paper variant="outlined" sx={{ p: 1.5 }} key={variant.id}>
                <ListingSkuInfo sku={variant.product} variantId={variant.id} />
                <Stack direction="row" sx={{ flexWrap: "wrap", mt: labels.length ? 1 : 0, gap: 0.5 }}>
                  {labels.map(label => <Chip key={label} size="small" label={label} />)}
                </Stack>
              </Paper>
            );
          })}
        </Stack>}
        {!hasPublishableVariant && <Alert severity="warning">{t("business:ecommerce.publication_ineligible")}</Alert>}
      </Stack>
    </BaseModal>
  );
}
