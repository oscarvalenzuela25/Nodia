import type { ReactNode } from "react";
import { Box, Button, ButtonBase, Stack, Typography } from "@mui/material";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import OpenInFullOutlined from "@mui/icons-material/OpenInFullOutlined";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import { ProductPanel } from "./ProductDetailPanels";
import { productGalleryLimit } from "./infrastructure/services";
import { type ProductCoverState, useProductCover } from "./infrastructure/useProductCover";
import { CoverFrame, GalleryThumbnails, GalleryThumbnail } from "./styles";

export type GalleryImage = {
  id: string;
  url: string;
  name?: string;
  width?: number;
  height?: number;
};

type ImageProps = {
  image?: GalleryImage;
  name: string;
  busy: boolean;
  state: ProductCoverState;
};

function GalleryImageContent({ image, name, busy, state, enlarged }: ImageProps & { enlarged?: boolean }) {
  const { t } = useTranslation(["core", "product"]);
  if (image && !state.failed) {
    return <Box
      component="img" key={state.imageKey} src={image.url}
      alt={name} referrerPolicy="no-referrer" width={image.width} height={image.height}
      onError={state.onImageError}
      sx={enlarged ? { display: "block", width: "100%", height: "auto", maxHeight: "65dvh", objectFit: "contain" } : undefined}
    />;
  }
  return <Stack spacing={1} sx={{ p: 2, alignItems: "center", textAlign: "center" }} role={state.failed ? "status" : undefined}>
    <ImageOutlined color="disabled" sx={{ fontSize: 38 }} />
    <Typography variant="body2" color="text.secondary">
      {t(state.failed ? "product:detail.cover_error" : "product:detail.no_cover")}
    </Typography>
    {state.failed && <Button disabled={busy} onClick={() => void state.onRetry()}>{t("core:retry")}</Button>}
  </Stack>;
}

export function ProductGalleryDialog({ image, name, busy, onRefresh, onClose }: Omit<ImageProps, "state"> & {
  onRefresh: () => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useTranslation("product");
  const imageState = useProductCover(image, onRefresh);
  return <BaseModal open onClose={onClose} title={t("detail.gallery_image_title")} size="md">
    <GalleryImageContent image={image} name={name} busy={busy} state={imageState} enlarged />
  </BaseModal>;
}

export function ProductGallery({ images, productName, selectedId, onSelect, onRefresh, onEnlarge, busy, children }: {
  images: readonly GalleryImage[];
  productName: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRefresh: () => Promise<boolean>;
  onEnlarge?: () => void;
  busy: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslation("product");
  const index = Math.max(0, images.findIndex(({ id }) => id === selectedId));
  const selected = images[index];
  const imageState = useProductCover(selected, onRefresh);
  return <ProductPanel title={t("detail.gallery_title")}>
    <Typography color="text.secondary" variant="body2">
      {t("detail.gallery_count", { count: images.length, limit: productGalleryLimit })}
    </Typography>
    <CoverFrame>
      <GalleryImageContent
        image={selected} busy={busy} state={imageState}
        name={index === 0 ? t("detail.cover_alt", { name: productName }) : t("detail.image_alt", { name: productName, number: index + 1 })}
      />
    </CoverFrame>
    {images.length > 0 && <GalleryThumbnails aria-label={t("detail.gallery_thumbnails")}>
      {images.map((image, position) => {
        const label = t(position === 0 ? "detail.gallery_thumbnail_cover" : "detail.gallery_thumbnail", { number: position + 1 });
        return <GalleryThumbnail key={image.id}>
          <ButtonBase
            aria-label={image.name ? `${label} · ${image.name}` : label} aria-pressed={position === index}
            disabled={busy} onClick={() => onSelect(image.id)}
            sx={{ display: "block", width: "100%", borderRadius: 1, overflow: "hidden" }}
          >
            <img src={image.url} width={image.width} height={image.height} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            <Box component="span" aria-hidden="true">{position + 1}</Box>
          </ButtonBase>
        </GalleryThumbnail>;
      })}
    </GalleryThumbnails>}
    {selected && !imageState.failed && onEnlarge && <Button variant="outlined" startIcon={<OpenInFullOutlined />}
      onClick={onEnlarge} disabled={busy} sx={{ justifySelf: { xs: "stretch", sm: "start" }, minHeight: 44 }}
    >
      {t("detail.enlarge_cover")}
    </Button>}
    {children}
  </ProductPanel>;
}
