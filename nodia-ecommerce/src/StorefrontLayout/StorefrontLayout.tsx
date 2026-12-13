import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { isRouteErrorResponse, useLocation } from "react-router";
import { storefrontPaths, storefrontSearchPath } from "../storefront/pages";
import type { StorefrontFrame } from "../storefront/pages";
import {
  Brand, BrandLogo, CartLink, Footer, FooterBrand, Header, Nav, NavLink, PageBody, SearchJump, Shell, SkipLink, StatusActions,
} from "./styles";

interface StorefrontLayoutProps {
  storefront?: StorefrontFrame & { page: string };
  children: ReactNode;
}

export function StorefrontLayout({ storefront, children }: StorefrontLayoutProps) {
  const { t } = useTranslation("ecommerce");

  return (
    <>
      <SkipLink href="#contenido">{t("skip")}</SkipLink>
      {storefront && (
        <Header>
          <Shell>
            <Brand href={storefrontPaths.home}>
              <BrandLogo image={storefront.theme.logo} priority="visible" decorative fallback={null} />
              <span>{storefront.displayName}</span>
            </Brand>
            {storefront.lab && <CartLink href="/carrito">{t("cart")}</CartLink>}
            <Nav aria-label={t("navigation")}>
              {storefront.pages.map((page) => (
                <NavLink
                  key={page}
                  href={storefrontPaths[page]}
                  aria-current={page === storefront.page ? "page" : undefined}
                >
                  {t("pages." + page)}
                </NavLink>
              ))}
              <SearchJump href={storefrontSearchPath} aria-current={storefront.page === "search" ? "page" : undefined}>
                {t("pages.search")}
              </SearchJump>
            </Nav>
          </Shell>
        </Header>
      )}
      <PageBody id="contenido" tabIndex={-1} data-storefront-revision={storefront?.revision}>
        {children}
      </PageBody>
      {storefront && (
        <Footer>
          <Shell>
            <FooterBrand href={storefrontPaths.home}>{storefront.displayName}</FooterBrand>
            <Nav aria-label={t("footerNavigation")}>
              {storefront.pages.map(page => (
                <NavLink key={page} href={storefrontPaths[page]}>{t("pages." + page)}</NavLink>
              ))}
            </Nav>
          </Shell>
        </Footer>
      )}
    </>
  );
}

export function StorefrontStatus({ error }: { error: unknown }) {
  const { t } = useTranslation("ecommerce");
  const { pathname, search } = useLocation();
  const status = isRouteErrorResponse(error) ? error.status : 500;
  const issue = status === 404 ? "notFound" : status === 400 ? "invalidRoute" : "unavailable";
  const heading = t(issue);
  const retryPath = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname + search : storefrontPaths.home;

  return (
    <section>
      <title>{heading}</title>
      <meta name="robots" content="noindex" />
      <h1>{heading}</h1>
      <p>{t(issue + "Description")}</p>
      <StatusActions>
        {status === 400 || status === 404 ? (
          <NavLink href={storefrontPaths.products}>{t("viewProducts")}</NavLink>
        ) : (
          <NavLink href={retryPath}>{t("retry")}</NavLink>
        )}
      </StatusActions>
    </section>
  );
}
