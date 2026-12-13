import { useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import type { ReferenceMode, ReferenceScenarioKind, ReferenceStorefront, ReferenceView } from "../../../../shared/ecommerce/reference-channel";
import { StorefrontLanguage, StorefrontProviders } from "../../providers/StorefrontProviders";
import { connectReferenceStorefront } from "../../storefront/referenceViewer";
import { useEmbeddedStorefront } from "../../storefront/useEmbeddedStorefront";
import { ViewerCatalog } from "../CatalogPage/ViewerCatalog";
import { CatalogDescription, CatalogHeading, CatalogLink, CatalogSection } from "../CatalogPage/styles";

type ScenarioView = Extract<ReferenceView, { mode: "scenario" }>;
type PaymentScenario = Extract<ReferenceScenarioKind, "payment_error" | "payments_disabled">;

export default function ReferenceStorefrontPage() {
  const { clientOrigin, mode } = useOutletContext<{ clientOrigin: string; mode: ReferenceMode }>();
  const [view, setView] = useState<ReferenceView | null>(null);
  const embedded = useEmbeddedStorefront();
  const { t } = useTranslation("ecommerce");

  useEffect(() => connectReferenceStorefront(window, clientOrigin, mode, setView), [clientOrigin, mode]);

  if (!embedded) {
    return (
      <PreviewNotice title={t(mode === "private" ? "reference.privateTitle" : "reference.scenarioTitle")}
        description={t("reference.openFromSettings")}>
        <CatalogLink href={new URL("/ecommerce-settings", clientOrigin).href}>{t("reference.openSettings")}</CatalogLink>
      </PreviewNotice>
    );
  }

  if (mode === "private") {
    return <PrivateCatalog storefront={view?.mode === mode ? view.storefront : null} />;
  }

  if (view?.mode !== mode) {
    return <PreviewNotice title={t("reference.scenarioTitle")} description={t("reference.openFromSettings")} />;
  }

  return (
    <StorefrontLanguage locale={view.storefront?.locale ?? "es"}>
      <ScenarioPreview key={view.scenario + (view.storefront?.revision ?? "")} view={view} />
    </StorefrontLanguage>
  );
}

function PreviewNotice({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <CatalogSection>
      <title>{title}</title>
      <meta name="robots" content="noindex, nofollow" />
      <div>
        <CatalogHeading>{title}</CatalogHeading>
        {description && <CatalogDescription>{description}</CatalogDescription>}
      </div>
      {children}
    </CatalogSection>
  );
}

function PrivateCatalog({ storefront }: { storefront: ReferenceStorefront | null }) {
  const { t } = useTranslation("ecommerce");

  if (!storefront) {
    return (
      <PreviewNotice title={t("demo.maintenance")} description={t("reference.publishToPreview")}>
        <Alert severity="info">{t("reference.purchasesDisabled")}</Alert>
      </PreviewNotice>
    );
  }

  return (
    <StorefrontProviders locale={storefront.locale} colors={storefront.theme}>
      <ViewerCatalog key={storefront.revision} storefront={storefront}>
        <PrivateCatalogNotice hasMore={storefront.hasMore} />
      </ViewerCatalog>
    </StorefrontProviders>
  );
}

function PrivateCatalogNotice({ hasMore }: { hasMore: boolean }) {
  const { t } = useTranslation("ecommerce");
  return (
    <Stack spacing={1}>
      <Alert severity="info">{t("reference.purchasesDisabled")}</Alert>
      {hasMore && <Typography variant="body2">{t("reference.moreListings")}</Typography>}
    </Stack>
  );
}

function ScenarioPreview({ view }: { view: ScenarioView }) {
  const { t } = useTranslation("ecommerce");
  const [recovered, setRecovered] = useState(false);
  const scenario = recovered ? "normal" : view.scenario;

  if (scenario === "maintenance") {
    return (
      <PreviewNotice title={t("demo.maintenance")} description={t("reference.simulatedMaintenance")}>
        <Alert severity="info">{t("demo.purchasesDisabled")}</Alert>
      </PreviewNotice>
    );
  }

  if (scenario === "system_error") {
    return (
      <PreviewNotice title={t("reference.systemError")}>
        <Alert severity="error">{t("reference.systemErrorDescription")}</Alert>
        <Button variant="outlined" sx={{ minHeight: 44, justifySelf: { xs: "stretch", sm: "start" } }}
          onClick={() => { setRecovered(true); document.getElementById("contenido")?.focus(); }}>
          {t("retry")}
        </Button>
      </PreviewNotice>
    );
  }

  const payment = scenario === "payment_error" || scenario === "payments_disabled" ? <PaymentExample scenario={scenario} /> : null;
  const notices = <>
    <Alert severity="info">{t("demo.purchasesDisabled")}</Alert>
    {payment}
  </>;

  return view.storefront ? (
    <ViewerCatalog key={view.storefront.revision} storefront={view.storefront}>{notices}</ViewerCatalog>
  ) : (
    <PreviewNotice title={t("demo.maintenance")} description={t("demo.publishFromMarket")}>{notices}</PreviewNotice>
  );
}

function PaymentExample({ scenario }: { scenario: PaymentScenario }) {
  const { t } = useTranslation("ecommerce");
  const titleId = useId();
  const [sample, setSample] = useState("");
  const [attempts, setAttempts] = useState(0);
  const isError = scenario === "payment_error";
  const retry = isError && attempts > 0;
  const result = isError ? (attempts > 1 ? "reference.retryPaymentResult" : "reference.paymentErrorResult")
    : "reference.paymentsDisabledResult";

  return (
    <Stack component="section" aria-labelledby={titleId} spacing={2} sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Typography id={titleId} component="h2" variant="h6">{t(isError ? "reference.paymentError" : "reference.paymentsDisabled")}</Typography>
      <Typography>{t("reference.paymentSampleDescription")}</Typography>
      {isError && (
        <TextField label={t("reference.sampleReference")} value={sample} onChange={event => setSample(event.target.value)}
          slotProps={{ htmlInput: { autoComplete: "off", maxLength: 120 } }} sx={{ width: "100%", maxWidth: "24rem" }} />
      )}
      {attempts > 0 && <Alert key={attempts} severity={isError ? "error" : "info"}>{t(result)}</Alert>}
      <Button variant="outlined" sx={{ minHeight: 44, alignSelf: { xs: "stretch", sm: "start" } }}
        onClick={() => setAttempts(previous => previous + 1)}>
        {t(retry ? "reference.retryPayment" : "reference.simulatePayment")}
      </Button>
    </Stack>
  );
}
