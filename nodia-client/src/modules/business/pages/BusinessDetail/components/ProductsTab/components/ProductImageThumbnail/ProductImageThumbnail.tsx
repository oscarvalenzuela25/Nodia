import { useState } from "react";
import { Tooltip } from "@mui/material";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { useTranslation } from "react-i18next";
import { useProductPhotoRef } from "../../../../../../infrastructure/useProductPhotoRef";
import { Image, ThumbnailButton } from "./styles";

interface Props {
  id?: string;
  name: string;
  image?: { url: string } | null;
  localPhoto?: Blob;
  disabled: boolean;
  onOpen: () => void;
}

export default function ProductImageThumbnail({ id, name, image, localPhoto, disabled, onOpen }: Props) {
  const { t } = useTranslation("business");
  const [failedSource, setFailedSource] = useState<string | Blob | null>(null);
  const source = localPhoto ?? image?.url;
  const showImage = Boolean(source && source !== failedSource);
  const localRef = useProductPhotoRef(localPhoto);

  return <Tooltip title={t("business:pos.image_preview_open")}>
    <span>
      <ThumbnailButton id={id} type="button" disabled={disabled} onClick={onOpen} aria-label={t("business:pos.image_preview_product", { name })}>
        {showImage ? <Image key={image?.url} ref={localRef} src={typeof source === "string" ? source : undefined} alt="" width={50} height={50}
          loading="lazy" decoding="async" onError={() => setFailedSource(source ?? null)} /> : <VisibilityOutlined fontSize="small" />}
      </ThumbnailButton>
    </span>
  </Tooltip>;
}
