import { type MouseEvent, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { Alert, Box, Button, Typography, useTheme } from "@mui/material";
import AddPhotoAlternateOutlined from "@mui/icons-material/AddPhotoAlternateOutlined";
import ArrowUpwardOutlined from "@mui/icons-material/ArrowUpwardOutlined";
import ArrowDownwardOutlined from "@mui/icons-material/ArrowDownwardOutlined";
import DeleteOutlineOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import StarBorderOutlined from "@mui/icons-material/StarBorderOutlined";
import { visuallyHidden } from "@mui/utils";
import { useTranslation } from "react-i18next";
import { ProductGallery } from "./ProductGallery";
import { type useProductGalleryDraft } from "./infrastructure/useProductGalleryDraft";
import { productGalleryLimit } from "./infrastructure/services";
import { GalleryDraftActions } from "./galleryStyles";
import { DraftActions } from "./styles";

type GalleryDraft = ReturnType<typeof useProductGalleryDraft>;
type ThumbnailFocus =
  | { kind: "move"; index: number; preventScroll: boolean }
  | { kind: "limit" };

export function ProductGalleryEditor({ gallery, productName, onRefresh, disabled, onRemove, focusRef }: {
  gallery: GalleryDraft;
  productName: string;
  onRefresh: () => Promise<boolean>;
  disabled: boolean;
  onRemove: (id: string, name: string) => void;
  focusRef: RefObject<HTMLDivElement | null>;
}) {
  const { t } = useTranslation("product");
  const { editorial } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const restoreThumbnail = useRef<ThumbnailFocus | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const full = gallery.images.length === productGalleryLimit;
  const selected = gallery.images[gallery.index];
  useLayoutEffect(() => {
    const target = restoreThumbnail.current;
    if (!target || (target.kind === "move" && target.index !== gallery.index)) return;
    restoreThumbnail.current = null;
    if (target.kind === "limit" && !full) return;
    focusRef.current?.querySelector<HTMLButtonElement>("[data-gallery-thumbnail][aria-pressed=true]")
      ?.focus({ preventScroll: target.kind === "move" && target.preventScroll });
  }, [focusRef, full, gallery.index, gallery.rejections]);

  const move = (to: number, origin: MouseEvent<HTMLButtonElement>, disabledAtDestination: boolean) => {
    if (editorial && disabledAtDestination && origin.currentTarget.ownerDocument.activeElement === origin.currentTarget) {
      // An arrow or cover command becomes disabled at the end of its range.
      restoreThumbnail.current = { kind: "move", index: to, preventScroll: origin.detail > 0 };
    }
    gallery.move(to);
    setAnnouncement(t("detail.gallery_moved", { number: to + 1 }));
  };
  const Actions = editorial ? GalleryDraftActions : DraftActions;

  return <Box ref={focusRef} sx={{ minWidth: 0 }}>
    <ProductGallery
      images={gallery.images} productName={productName} selectedId={gallery.selectedId}
      onSelect={gallery.setSelection} onRefresh={onRefresh} busy={disabled}
    >
      <input
        ref={inputRef} type="file" hidden multiple accept="image/jpeg,image/png,image/webp"
        aria-label={t("detail.gallery_add")} disabled={disabled || full}
        onChange={event => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!files.length) return;
          if (editorial && addButton.current === event.currentTarget.ownerDocument.activeElement) {
            restoreThumbnail.current = { kind: "limit" };
          }
          gallery.add(files);
        }}
      />
      <Actions>
        <Button ref={addButton} type="button" data-gallery-add variant="outlined" startIcon={<AddPhotoAlternateOutlined />}
          disabled={disabled || full} onClick={() => inputRef.current?.click()}
        >{t("detail.gallery_add")}</Button>
        {selected && <>
          <Button type="button" variant={editorial ? "text" : "outlined"} startIcon={<ArrowUpwardOutlined />} disabled={disabled || gallery.index === 0}
            onClick={event => move(gallery.index - 1, event, gallery.index === 1)}
          >{t("detail.gallery_move_up")}</Button>
          <Button type="button" variant={editorial ? "text" : "outlined"} startIcon={<ArrowDownwardOutlined />} disabled={disabled || gallery.index === gallery.images.length - 1}
            onClick={event => move(gallery.index + 1, event, gallery.index === gallery.images.length - 2)}
          >{t("detail.gallery_move_down")}</Button>
          <Button type="button" variant="outlined" startIcon={<StarBorderOutlined />} disabled={disabled || gallery.index === 0}
            onClick={event => move(0, event, true)}
          >{t("detail.gallery_make_cover")}</Button>
          <Button type="button" variant={editorial ? "text" : "outlined"} color="error" startIcon={<DeleteOutlineOutlined />} disabled={disabled}
            onClick={() => onRemove(selected.id, selected.name ?? t("detail.gallery_thumbnail", { number: gallery.index + 1 }))}
          >{t("detail.gallery_remove")}</Button>
        </>}
      </Actions>
      {full && <Typography variant="body2" color="text.secondary">{t("detail.gallery_full", { limit: productGalleryLimit })}</Typography>}
      {gallery.rejections.length > 0 && <Alert severity="warning" sx={editorial ? { overflowWrap: "anywhere" } : undefined}>
        <Box component="ul" sx={{ my: 0, pl: 2 }}>
          {gallery.rejections.map(({ file, reason }, index) => <li key={`${file.name}-${index}`}>
            {t(`detail.gallery_rejected_${reason}`, { name: file.name, limit: productGalleryLimit })}
          </li>)}
        </Box>
      </Alert>}
      <Box component="span" role="status" sx={visuallyHidden}>{announcement}</Box>
    </ProductGallery>
  </Box>;
}
