import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import type { ListingScope } from "./infrastructure/editorialServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useListingProductImages } from "./infrastructure/useEditorialServices";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, CategoryCard } from "./styles";

export function ListingMediaSourcePicker({ scope, disabled, pending, message, uncertain, onPick, onRetry, onClose }: {
  scope: ListingScope;
  disabled: boolean;
  pending: boolean;
  message?: string;
  uncertain: boolean;
  onPick: (imageId: string) => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const [cursors, setCursors] = useState<string[]>([]);
  const images = useListingProductImages(scope, cursors.at(-1), true);
  const denied = isEcommerceAccessError(images.error);
  const blocked = disabled || pending || images.isFetching || denied;
  const next = images.data?.nextCursor;

  return (
    <BaseModal open title={t("business:ecommerce.media_reuse_product")} onClose={onClose}
      showCloseButton={!pending} disableEscapeKeyDown={pending}>
      <Stack spacing={1.5}>
        <StoreReadFeedback error={images.error} loading={images.isLoading} fetching={images.isFetching} retry={images.refetch} />
        <StoreWriteFeedback message={message} uncertain={uncertain} />
        {uncertain && <CardActions>
          <Button variant="contained" disabled={blocked} loading={pending} onClick={onRetry}>
            {t("business:ecommerce.recover_save")}
          </Button>
        </CardActions>}
        {!denied && images.data && <>
          {!images.data.items.length && <Alert severity="info">{t("business:ecommerce.media_no_product_images")}</Alert>}
          {images.data.items.map(image => (
            <CategoryCard key={image.imageId} variant="outlined">
              <Stack spacing={0.5} sx={{ minWidth: 0, alignItems: "flex-start" }}>
                <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{image.productName}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {t("business:ecommerce.media_dimensions", { width: image.width, height: image.height })}
                </Typography>
                {image.isCover && <Chip label={t("business:ecommerce.media_cover")} size="small" variant="outlined" />}
              </Stack>
              <CardActions>
                <Button variant="outlined" disabled={blocked || uncertain} onClick={() => onPick(image.imageId)}>
                  {t("business:ecommerce.media_use_image")}
                </Button>
              </CardActions>
            </CategoryCard>
          ))}
          {(cursors.length > 0 || next) && <CardActions>
            <Button variant="outlined" disabled={blocked || uncertain || !cursors.length}
              onClick={() => setCursors(previous => previous.slice(0, -1))}>
              {t("business:ecommerce.previous")}
            </Button>
            <Button variant="outlined" disabled={blocked || uncertain || !next}
              onClick={() => { if (next) setCursors(previous => [...previous, next]); }}>
              {t("business:ecommerce.next")}
            </Button>
          </CardActions>}
        </>}
      </Stack>
    </BaseModal>
  );
}
