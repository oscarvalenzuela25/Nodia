import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CatalogImage } from "../storefront/catalog-contract";
import { Frame, Photo } from "./styles";

export type StorefrontImageSource = Pick<CatalogImage, "path" | "altText"> & Partial<Pick<CatalogImage, "width" | "height">>;

type EmbeddedImageSource = Omit<StorefrontImageSource, "path"> & { blob: Blob };

interface StorefrontImageProps {
  image?: StorefrontImageSource | EmbeddedImageSource | null;
  className?: string;
  priority?: "lcp" | "visible" | "deferred";
  decorative?: boolean;
  fallback?: ReactNode;
}

export function StorefrontImage({ image, className, priority = "deferred", decorative, fallback }: StorefrontImageProps) {
  const { t } = useTranslation("ecommerce");
  const [failedSource, setFailedSource] = useState<string | Blob>();
  const source = image && ("path" in image ? image.path : image.blob);

  const attachSource = useCallback((node: HTMLImageElement | null) => {
    if (!node || !source) return;
    if (typeof source === "string") {
      if (node.complete && !node.naturalWidth) setFailedSource(source);
      return;
    }

    const objectUrl = URL.createObjectURL(source);
    node.src = objectUrl;
    return () => {
      node.removeAttribute("src");
      URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  if (!image || !source || failedSource === source) {
    if (fallback === null) return null;
    return <Frame className={className}>{fallback ?? <span>{t("imageUnavailable")}</span>}</Frame>;
  }

  return (
    <Frame className={className}>
      <Photo
        ref={attachSource}
        src={typeof source === "string" ? source : undefined}
        alt={decorative ? "" : image.altText}
        width={image.width}
        height={image.height}
        loading={priority === "deferred" ? "lazy" : "eager"}
        fetchPriority={priority === "lcp" ? "high" : undefined}
        decoding="async"
        onError={() => setFailedSource(source)}
      />
    </Frame>
  );
}
