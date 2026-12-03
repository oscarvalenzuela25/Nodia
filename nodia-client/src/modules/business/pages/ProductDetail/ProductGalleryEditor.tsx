import { type RefObject, useRef, useState } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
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
import { DraftActions } from "./styles";

type GalleryDraft = ReturnType<typeof useProductGalleryDraft>;

export function ProductGalleryEditor({ gallery, productName, onRefresh, disabled, onRemove, focusRef }: {
  gallery: GalleryDraft;
  productName: string;
  onRefresh: () => Promise<boolean>;
  disabled: boolean;
  onRemove: (id: string, name: string) => void;
  focusRef: RefObject<HTMLDivElement | null>;
}) {
  const { t } = useTranslation("product");
  const inputRef = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const full = gallery.images.length === productGalleryLimit;
  const selected = gallery.images[gallery.index];
  const move = (to: number) => {
    gallery.move(to);
    setAnnouncement(t("detail.gallery_moved", { number: to + 1 }));
  };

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
          if (files.length) gallery.add(files);
        }}
      />
      <DraftActions>
        <Button data-gallery-add variant="outlined" startIcon={<AddPhotoAlternateOutlined />}
          disabled={disabled || full} onClick={() => inputRef.current?.click()}
        >{t("detail.gallery_add")}</Button>
        {selected && <>
          <Button variant="outlined" startIcon={<ArrowUpwardOutlined />} disabled={disabled || gallery.index === 0}
            onClick={() => move(gallery.index - 1)}
          >{t("detail.gallery_move_up")}</Button>
          <Button variant="outlined" startIcon={<ArrowDownwardOutlined />} disabled={disabled || gallery.index === gallery.images.length - 1}
            onClick={() => move(gallery.index + 1)}
          >{t("detail.gallery_move_down")}</Button>
          <Button variant="outlined" startIcon={<StarBorderOutlined />} disabled={disabled || gallery.index === 0}
            onClick={() => move(0)}
          >{t("detail.gallery_make_cover")}</Button>
          <Button variant="outlined" color="error" startIcon={<DeleteOutlineOutlined />} disabled={disabled}
            onClick={() => onRemove(selected.id, selected.name ?? t("detail.gallery_thumbnail", { number: gallery.index + 1 }))}
          >{t("detail.gallery_remove")}</Button>
        </>}
      </DraftActions>
      {full && <Typography variant="body2" color="text.secondary">{t("detail.gallery_full", { limit: productGalleryLimit })}</Typography>}
      {gallery.rejections.length > 0 && <Alert severity="warning">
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
