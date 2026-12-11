import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import { StorefrontMetadata } from "../../storefront/StorefrontMetadata";
import { catalogPath, storefrontPaths } from "../../storefront/pages";
import type { StorefrontView } from "../../storefront/pages";
import {
  Categories, CategoryGrid, CategoryLink, ContactDetails, Content, Copy, FaqList, Heading, Hero,
  HeroContainer, HeroCopy, HeroImage, ProductLink,
} from "./styles";

type HomeView = Extract<StorefrontView, { page: "home" }>;
type ContentView = Extract<StorefrontView, { page: "about" | "contact" | "faq" }>;

export default function StorefrontPage() {
  const storefront = useOutletContext<HomeView | ContentView>();
  return storefront.page === "home" ? <StartPage storefront={storefront} /> : <ContentPage storefront={storefront} />;
}

function StartPage({ storefront }: { storefront: HomeView }) {
  const { t } = useTranslation("ecommerce");
  const { displayName, host, section, categories } = storefront;

  return (
    <>
      <StorefrontMetadata host={host} path={storefrontPaths.home} title={section.title + " | " + displayName}
        description={section.text} image={section.hero} />
      <HeroContainer>
        <Hero>
          <HeroCopy>
            <Heading>{section.title}</Heading>
            {section.text && <Copy>{section.text}</Copy>}
            <ProductLink href={storefrontPaths.products}>{t("viewProducts")} <span aria-hidden="true">→</span></ProductLink>
          </HeroCopy>
          <HeroImage image={section.hero} priority="lcp" fallback={null} />
        </Hero>
      </HeroContainer>
      {categories.length > 0 && (
        <Categories aria-labelledby="storefront-categories">
          <h2 id="storefront-categories">{t("catalog.categories")}</h2>
          <CategoryGrid>
            {categories.map(category => (
              <li key={category.id}>
                <CategoryLink href={catalogPath(1, category.slug)}>
                  {category.title}
                  <span aria-hidden="true">→</span>
                </CategoryLink>
              </li>
            ))}
          </CategoryGrid>
        </Categories>
      )}
    </>
  );
}

function ContentPage({ storefront }: { storefront: ContentView }) {
  const { t } = useTranslation("ecommerce");
  const { displayName, host, page, section } = storefront;
  const description = "text" in section ? section.text : undefined;

  return (
    <Content>
      <StorefrontMetadata host={host} path={storefrontPaths[page]} title={section.title + " | " + displayName}
        description={description} />
      <Heading>{section.title}</Heading>
      {description && <Copy>{description}</Copy>}
      {storefront.page === "contact" && (
        <ContactDetails>
          {storefront.section.email && <div>
            <dt>{t("contact.email")}</dt>
            <dd><a href={"mailto:" + encodeURIComponent(storefront.section.email).replace(/%40/g, "@")}>{storefront.section.email}</a></dd>
          </div>}
          {storefront.section.phone && <div>
            <dt>{t("contact.phone")}</dt>
            <dd><a href={"tel:" + storefront.section.phone.replace(/[^+0-9]/g, "")}>{storefront.section.phone}</a></dd>
          </div>}
          {storefront.section.address && <div>
            <dt>{t("contact.address")}</dt>
            <dd><address>{storefront.section.address}</address></dd>
          </div>}
          {storefront.section.hours && <div>
            <dt>{t("contact.hours")}</dt>
            <dd>{storefront.section.hours}</dd>
          </div>}
        </ContactDetails>
      )}
      {storefront.page === "faq" && (
        <FaqList>
          {storefront.section.items.map(({ question, answer }, position) => (
            <details key={position}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </FaqList>
      )}
    </Content>
  );
}
