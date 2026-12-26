import { useId, useRef } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import { Box, Button, ButtonBase, Stack, Typography, useTheme } from "@mui/material";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import OpenInFullOutlined from "@mui/icons-material/OpenInFullOutlined";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import { ProductPanel } from "./ProductDetailPanels";
import { productGalleryLimit } from "./infrastructure/services";
import { type ProductCoverState, useProductCover } from "./infrastructure/useProductCover";
import { CoverFrame, GalleryThumbnails, GalleryThumbnail } from "./galleryStyles";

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
  retryFocusTarget?: () => HTMLElement | null;
};

function GalleryImageContent({ image, name, busy, state, retryFocusTarget, enlarged }: ImageProps & { enlarged?: boolean }) {
  const { t } = useTranslation(["business", "core", "product"]);
  const { editorial } = useTheme();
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
      {t(state.failed ? (editorial ? "business:pos.image_error" : "product:detail.cover_error") : "product:detail.no_cover")}
    </Typography>
    {state.failed && <Button type="button" disabled={busy} onClick={event => {
      const origin = event.currentTarget;
      const doc = origin.ownerDocument;
      const dialog = origin.closest<HTMLElement>('[role="dialog"]');
      const shouldRestore = editorial && doc.activeElement === origin;
      void state.onRetry().then(() => {
        if (!shouldRestore) return;
        requestAnimationFrame(() => {
          if (doc.activeElement !== doc.body) return;
          const target = origin.isConnected && !origin.disabled ? origin : retryFocusTarget?.() ?? dialog;
          target?.focus({ preventScroll: true });
        });
      });
    }}>{t("core:retry")}</Button>}
  </Stack>;
}

export function ProductGalleryDialog({ image, name, busy, onRefresh, onClose }: Omit<ImageProps, "state" | "retryFocusTarget"> & {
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
  onEnlarge?: (event: MouseEvent<HTMLButtonElement>) => void;
  busy: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslation("product");
  const { editorial, direction } = useTheme();
  const coverId = useId();
  const selectedThumbnail = useRef<HTMLButtonElement>(null);
  const coverFrame = useRef<HTMLDivElement>(null);
  const index = Math.max(0, images.findIndex(({ id }) => id === selectedId));
  const selected = images[index];
  const imageState = useProductCover(selected, onRefresh);
  const moveSelection = (event: KeyboardEvent<HTMLButtonElement>, position: number) => {
    if (!editorial || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const forward = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const back = direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    let next: number;
    if (event.key === forward) next = Math.min(images.length - 1, position + 1);
    else if (event.key === back) next = Math.max(0, position - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = images.length - 1;
    else return;
    event.preventDefault();
    if (next === position) return;
    const thumbnail = event.currentTarget.closest("ul")?.querySelectorAll<HTMLButtonElement>("[data-gallery-thumbnail]")[next];
    onSelect(images[next].id);
    thumbnail?.focus();
  };
  return <ProductPanel title={t("detail.gallery_title")}>
    <Typography color="text.secondary" variant="body2" sx={editorial ? { fontVariantNumeric: "tabular-nums" } : undefined}>
      {t("detail.gallery_count", { count: images.length, limit: productGalleryLimit })}
    </Typography>
    <CoverFrame ref={coverFrame} id={editorial ? coverId : undefined} tabIndex={editorial ? -1 : undefined}
      role={editorial ? "group" : undefined} aria-label={editorial ? t("detail.gallery_image_title") : undefined}>
      <GalleryImageContent
        image={selected} busy={busy} state={imageState}
        retryFocusTarget={() => selectedThumbnail.current && !selectedThumbnail.current.disabled
          ? selectedThumbnail.current : coverFrame.current}
        name={index === 0 ? t("detail.cover_alt", { name: productName }) : t("detail.image_alt", { name: productName, number: index + 1 })}
      />
    </CoverFrame>
    {images.length > 0 && <GalleryThumbnails aria-label={t("detail.gallery_thumbnails")}>
      {images.map((image, position) => {
        const label = t(position === 0 ? "detail.gallery_thumbnail_cover" : "detail.gallery_thumbnail", { number: position + 1 });
        return <GalleryThumbnail key={image.id}>
          <ButtonBase type="button"
            ref={position === index ? selectedThumbnail : undefined}
            aria-label={image.name ? `${label} · ${image.name}` : label} aria-pressed={position === index}
            aria-controls={editorial ? coverId : undefined}
            data-gallery-thumbnail={image.id}
            disabled={busy} onClick={() => onSelect(image.id)} onKeyDown={event => moveSelection(event, position)}
          >
            <img src={image.url} width={image.width} height={image.height} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            <Box component="span" data-gallery-number aria-hidden="true">{position + 1}</Box>
            {editorial && position === index && <Box component="span" data-gallery-current aria-hidden="true">
              <CheckOutlined />
            </Box>}
          </ButtonBase>
        </GalleryThumbnail>;
      })}
    </GalleryThumbnails>}
    {selected && !imageState.failed && onEnlarge && <Button type="button" variant="outlined" startIcon={<OpenInFullOutlined />}
      onClick={onEnlarge} disabled={busy} sx={{ justifySelf: { xs: "stretch", sm: "start" }, minHeight: 44 }}
    >
      {t("detail.enlarge_cover")}
    </Button>}
    {children}
  </ProductPanel>;
}
