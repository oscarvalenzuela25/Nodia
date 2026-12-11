import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { formatCatalogMoney, productStructuredData, variantLabel } from "../../storefront/catalog-display";
import { productPath, storefrontPaths } from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import { CatalogDescription, CatalogHeading, CatalogLink, CatalogSection } from "../CatalogPage/styles";
import { OfferSummary, ProductCopy, ProductDetails, ProductGallery, ProductImage, VariantLinks } from "./styles";

type ProductView = Extract<StorefrontView, { page: "product" }>;

export default function ProductPage() {
  const view = useOutletContext<ProductView>();
  const { t } = useTranslation("ecommerce");
  const { product, host, locale, displayName } = view;
  const selected = product.variants.find(variant => variant.variantId === view.selectedVariant);
  const canonical = "https://" + host + productPath(product.slug);
  const title = (product.seo.title || product.title) + " | " + displayName;
  const description = product.seo.description || product.summary;
  const price = selected?.price;
  const selectedLabel = selected ? variantLabel(product, selected) : "";
  const availability = selected?.availability;
  const recordedAvailability = availability && availability !== "unknown";

  return (
    <CatalogSection>
      <title>{title}</title>
      <link rel="canonical" href={canonical} />
      {description && <meta name="description" content={description} />}
      {host.endsWith(".test") && <meta name="robots" content="noindex" />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productStructuredData(product, canonical, host) }} />
      <div><CatalogLink href={storefrontPaths.products}>{t("viewProducts")}</CatalogLink></div>
      <ProductDetails>
        <ProductCopy>
          <CatalogHeading>{product.title}</CatalogHeading>
          {product.summary && <CatalogDescription>{product.summary}</CatalogDescription>}
          {(price || recordedAvailability) && (
            <OfferSummary>
              {price && <strong>{formatCatalogMoney(price, locale)}</strong>}
              {recordedAvailability && <span>{t("catalog.availability." + availability)}</span>}
            </OfferSummary>
          )}
          {product.variants.length > 1 ? (
            <nav aria-label={t("catalog.variants")}>
              <VariantLinks>
                {product.variants.map(variant => (
                  <li key={variant.variantId}>
                    <a href={productPath(product.slug, variant.variantId)} aria-current={variant.variantId === view.selectedVariant || undefined}>
                      {variantLabel(product, variant)}
                    </a>
                  </li>
                ))}
              </VariantLinks>
            </nav>
          ) : selectedLabel && <p>{selectedLabel}</p>}
          {product.description && <CatalogDescription>{product.description}</CatalogDescription>}
        </ProductCopy>
        {product.images.length > 0 && (
          <ProductGallery>
            {product.images.map((image, position) => (
              <li key={image.path}>
                <ProductImage src={image.path} alt={image.altText} width={image.width} height={image.height}
                  loading={position === 0 ? "eager" : "lazy"} fetchPriority={position === 0 ? "high" : undefined}
                  decoding="async" />
              </li>
            ))}
          </ProductGallery>
        )}
      </ProductDetails>
    </CatalogSection>
  );
}
