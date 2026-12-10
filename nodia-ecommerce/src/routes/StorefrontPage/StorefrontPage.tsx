import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { storefrontPaths } from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import { Content, Copy, Heading, ProductLink } from "./styles";

export default function StorefrontPage() {
  const storefront = useOutletContext<StorefrontView>();
  const { t } = useTranslation("ecommerce");
  const { displayName, host, page, section } = storefront;
  const title = section.title + " | " + displayName;
  const canonical = "https://" + host + storefrontPaths[page];

  return (
    <Content>
      <title>{title}</title>
      <link rel="canonical" href={canonical} />
      {section.text && <meta name="description" content={section.text} />}
      {host.endsWith(".test") && <meta name="robots" content="noindex" />}
      <Heading>{section.title}</Heading>
      {section.text && <Copy>{section.text}</Copy>}
      {page === "home" && <ProductLink href={storefrontPaths.products}>{t("viewProducts")}</ProductLink>}
      {page === "products" && <p>{t("emptyProducts")}</p>}
    </Content>
  );
}
