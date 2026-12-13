import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { StorefrontMetadata } from "../../storefront/StorefrontMetadata";
import { formatCatalogMoney, productStructuredData, variantLabel } from "../../storefront/catalog-display";
import { isPlainLinkClick, returnToCatalog } from "../../storefront/catalog-return";
import { productPath, storefrontPaths } from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import { CatalogDescription, CatalogHeading, CatalogLink, CatalogSection } from "../CatalogPage/styles";
import {
  AddItem, OfferSummary, ProductCopy, ProductDetails, ProductGallery, ProductIdentity, ProductImage,
  Thumbnail, ThumbnailLink, Thumbnails, VariantLinks,
} from "./styles";

type ProductView = Extract<StorefrontView, { page: "product" }>;

export default function ProductPage() {
  const view = useOutletContext<ProductView>();
  const { t } = useTranslation("ecommerce");
  const { product, host, locale, displayName } = view;
  const [selectedImagePath, setSelectedImagePath] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);
  async function add(variantId: string) {
    if (adding) return;
    setAdding(true);
    setFailed(false);
    try {
      const { addItem } = await import("../../commerce/add-item.client");
      await addItem(variantId);
      window.location.assign("/carrito");
    } catch {
      setAdding(false);
      setFailed(true);
    }
  }
  const selected = product.variants.find(variant => variant.variantId === view.selectedVariant);
  const basePath = productPath(product.slug);
  const canonical = "https://" + host + basePath;
  const title = (product.seo.title || product.title) + " | " + displayName;
  const description = product.seo.description || product.summary;
  const price = selected?.price;
  const selectedLabel = selected ? variantLabel(product, selected) : "";
  const attributes = [...(product.attributes ?? []), ...(selected?.attributes ?? [])];
  const availability = selected?.availability;
  const recordedAvailability = availability && availability !== "unknown";
  const primaryImage = product.images[0];
  const image = product.images.find(candidate => candidate.path === selectedImagePath) ?? primaryImage;

  return (
    <CatalogSection>
      <StorefrontMetadata host={host} path={basePath} title={title} description={description} image={primaryImage} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productStructuredData(product, canonical, host) }} />
      <div>
        <CatalogLink href={storefrontPaths.products} onClick={event => returnToCatalog(event, view.storeId, product.slug)}>
          <span aria-hidden="true">←</span> {t("catalog.back")}
        </CatalogLink>
      </div>
      <ProductDetails>
        <ProductIdentity>
          <CatalogHeading>{product.title}</CatalogHeading>
          {product.summary && <CatalogDescription>{product.summary}</CatalogDescription>}
        </ProductIdentity>
        <ProductGallery aria-label={t("catalog.gallery")}>
          <ProductImage image={image} priority="lcp" />
          {product.images.length > 1 && (
            <Thumbnails>
              {product.images.map((candidate, position) => (
                <li key={candidate.path}>
                  <ThumbnailLink
                    href={candidate.path}
                    aria-label={t("catalog.viewImage", { position: position + 1, description: candidate.altText })}
                    aria-current={candidate.path === image?.path || undefined}
                    onClick={event => {
                      if (!isPlainLinkClick(event)) return;
                      event.preventDefault();
                      setSelectedImagePath(candidate.path);
                    }}
                  >
                    <Thumbnail image={candidate} decorative fallback="" />
                  </ThumbnailLink>
                </li>
              ))}
            </Thumbnails>
          )}
        </ProductGallery>
        <ProductCopy>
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
          {view.lab && selected && price && (availability === "in_stock" || availability === "unknown") && (
            <div>
              <p>{t("labHint")}</p>
              <AddItem type="button" disabled={adding} onClick={() => void add(selected.variantId)}>
                {t(adding ? "adding" : "addItem")}
              </AddItem>
              {failed && <p role="alert">{t("addError")} <CatalogLink href="/carrito">{t("cart")}</CatalogLink></p>}
            </div>
          )}
          {attributes.length > 0 && (
            <dl>
              {attributes.map(({ key, label, value }) => <div key={key}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>)}
            </dl>
          )}
          {product.description && product.description !== product.summary && (
            <CatalogDescription>{product.description}</CatalogDescription>
          )}
        </ProductCopy>
      </ProductDetails>
    </CatalogSection>
  );
}
