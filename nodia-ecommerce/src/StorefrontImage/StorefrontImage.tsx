import { useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CatalogImage } from "../storefront/catalog-contract";
import { Frame, Photo } from "./styles";

interface StorefrontImageProps {
  image?: CatalogImage | null;
  className?: string;
  priority?: "lcp" | "visible" | "deferred";
  decorative?: boolean;
  fallback?: ReactNode;
}

export function StorefrontImage({ image, className, priority = "deferred", decorative, fallback }: StorefrontImageProps) {
  const { t } = useTranslation("ecommerce");
  const [failedPath, setFailedPath] = useState<string>();

  if (!image || failedPath === image.path) {
    if (fallback === null) return null;
    return <Frame className={className}>{fallback ?? <span>{t("imageUnavailable")}</span>}</Frame>;
  }

  const onError = () => setFailedPath(image.path);

  return (
    <Frame className={className}>
      <Photo
        ref={(node) => {
          if (node?.complete && !node.naturalWidth) onError();
        }}
        src={image.path}
        alt={decorative ? "" : image.altText}
        width={image.width}
        height={image.height}
        loading={priority === "deferred" ? "lazy" : "eager"}
        fetchPriority={priority === "lcp" ? "high" : undefined}
        decoding="async"
        onError={onError}
      />
    </Frame>
  );
}
