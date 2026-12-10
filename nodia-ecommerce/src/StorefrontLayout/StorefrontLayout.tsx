import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { isRouteErrorResponse, useLocation } from "react-router";
import { storefrontPaths } from "../storefront/pages";
import type { StorefrontPageKey, StorefrontView } from "../storefront/pages";
import { Brand, Header, Nav, NavLink, PageBody, Shell, SkipLink, StatusActions } from "./styles";

const pages: StorefrontPageKey[] = ["home", "products", "about"];

interface StorefrontLayoutProps {
  storefront?: StorefrontView;
  children: ReactNode;
}

export function StorefrontLayout({ storefront, children }: StorefrontLayoutProps) {
  const { t } = useTranslation("ecommerce");
  const visiblePages = storefront?.showAbout ? pages : pages.slice(0, 2);

  return (
    <>
      <SkipLink href="#contenido">{t("skip")}</SkipLink>
      {storefront && (
        <Header>
          <Shell>
            <Brand href={storefrontPaths.home}>{storefront.displayName}</Brand>
            <Nav aria-label={t("navigation")}>
              {visiblePages.map((page) => (
                <NavLink
                  key={page}
                  href={storefrontPaths[page]}
                  aria-current={page === storefront.page ? "page" : undefined}
                >
                  {t("pages." + page)}
                </NavLink>
              ))}
            </Nav>
          </Shell>
        </Header>
      )}
      <PageBody id="contenido" tabIndex={-1} data-storefront-revision={storefront?.revision}>
        {children}
      </PageBody>
    </>
  );
}

export function StorefrontStatus({ error }: { error: unknown }) {
  const { t } = useTranslation("ecommerce");
  const { pathname, search } = useLocation();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const heading = t(notFound ? "notFound" : "unavailable");

  return (
    <section>
      <title>{heading}</title>
      <meta name="robots" content="noindex" />
      <h1>{heading}</h1>
      <p>{t(notFound ? "notFoundDescription" : "unavailableDescription")}</p>
      <StatusActions>
        {notFound ? (
          <NavLink href={storefrontPaths.home}>{t("goHome")}</NavLink>
        ) : (
          <NavLink href={pathname + search}>{t("retry")}</NavLink>
        )}
      </StatusActions>
    </section>
  );
}
