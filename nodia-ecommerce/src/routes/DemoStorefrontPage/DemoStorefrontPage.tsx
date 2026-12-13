import Alert from "@mui/material/Alert";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import type { DemoStorefront } from "../../../../shared/ecommerce/demo-channel";
import { StorefrontLanguage } from "../../providers/StorefrontProviders";
import { connectDemoStorefront } from "../../storefront/demoViewer";
import { useEmbeddedStorefront } from "../../storefront/useEmbeddedStorefront";
import { CatalogDescription, CatalogHeading, CatalogLink, CatalogSection } from "../CatalogPage/styles";
import { ViewerCatalog } from "../CatalogPage/ViewerCatalog";

export default function DemoStorefrontPage() {
  const { clientOrigin } = useOutletContext<{ clientOrigin: string }>();
  const [storefront, setStorefront] = useState<DemoStorefront | null>(null);
  const embedded = useEmbeddedStorefront();

  useEffect(() => connectDemoStorefront(window, clientOrigin, next => {
    setStorefront(previous => previous?.revision === next?.revision ? previous : next);
  }), [clientOrigin]);

  return storefront ? (
    <StorefrontLanguage locale={storefront.locale}>
      <ViewerCatalog key={storefront.revision} storefront={storefront}>
        <DemoPurchasesNotice />
      </ViewerCatalog>
    </StorefrontLanguage>
  ) : (
    <DemoMaintenance marketUrl={embedded ? undefined : new URL("/demo/market", clientOrigin).href} />
  );
}

function DemoMaintenance({ marketUrl }: { marketUrl?: string }) {
  const { t } = useTranslation("ecommerce");
  return (
    <CatalogSection>
      <title>{t("demo.maintenance")}</title>
      <meta name="robots" content="noindex, nofollow" />
      <div>
        <CatalogHeading>{t("demo.maintenance")}</CatalogHeading>
        <CatalogDescription>{t(marketUrl ? "demo.openFromMarket" : "demo.publishFromMarket")}</CatalogDescription>
        {marketUrl && <CatalogLink href={marketUrl}>{t("demo.openMarket")}</CatalogLink>}
      </div>
      <DemoPurchasesNotice />
    </CatalogSection>
  );
}

function DemoPurchasesNotice() {
  const { t } = useTranslation("ecommerce");
  return <Alert severity="info">{t("demo.purchasesDisabled")}</Alert>;
}
