import { useState } from "react";
import { Alert, Button, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  referenceScenarios, type ReferenceMode, type ReferenceScenarioKind, type ReferenceView,
} from "../../../../../../shared/ecommerce/reference-channel";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import { demoStorageErrorKey } from "../../../../demo/demoQuerySync";
import useAuth from "../../../../hooks/useAuth";
import { BUSINESS_ROUTE } from "../../../business/constants/routes";
import { ReferenceStorefrontFrame } from "../../../business/infrastructure/DemoStorefrontFrame";
import {
  referenceLeaseMs, useReferenceSettings, useReferenceStorefront, useSaveReferenceScenario, useScenarioStorefront,
} from "./infrastructure/useServices";
import type { ReferenceScope } from "./infrastructure/useServices";
import { Panel, ReferenceModal, SettingsTitle } from "./styles";

const root = "business:ecommerce_settings.";
const action = { minHeight: 44, width: { xs: "100%", sm: "fit-content" } };
const errorActions = (busy: boolean) => ({ color: "inherit" as const, variant: "outlined" as const, disabled: busy });

function ReferencePreview({
  mode, scope, revision, allowed, authorityUntil, scenario, onClose,
}: {
  mode: ReferenceMode;
  scope: ReferenceScope;
  revision: string | null;
  allowed: boolean;
  authorityUntil: number;
  scenario: ReferenceScenarioKind;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const privateView = useReferenceStorefront(scope, allowed && mode === "private" ? revision : null);
  const local = useScenarioStorefront(scope, allowed && mode === "scenario" && scenario !== "maintenance");
  const view: ReferenceView = mode === "private"
    ? { mode, storefront: allowed && revision && privateView.isSuccess ? privateView.data : null }
    : { mode, scenario, storefront: allowed && scenario !== "maintenance" && local.isSuccess ? local.data : null };
  const active = mode === "private" ? privateView : local;
  const title = t(root + (mode === "private" ? "private_title" : "scenario_preview"));
  const localError = demoStorageErrorKey(local.error);

  return <ReferenceModal open title={title} size="xl" onClose={onClose}>
    {active.isFetching && <LinearProgress aria-label={t(root + "loading")} />}
    {!allowed && <Alert severity="warning">{t(root + "preview_access_ended")}</Alert>}
    {allowed && active.isError && <Alert severity="error" action={<Button {...errorActions(active.isFetching)}
      onClick={() => { void active.refetch(); }}>{t("core:retry")}</Button>}>
      {mode === "private" ? getHttpErrorMessage(privateView.error) : localError && t(localError)}
    </Alert>}
    <ReferenceStorefrontFrame title={title} view={view} authorityUntil={allowed ? authorityUntil : 0} />
  </ReferenceModal>;
}

export default function EcommerceSettings() {
  const { t } = useTranslation();
  const { user, sessionVersion, isSessionActive } = useAuth();
  const scope = { actorId: user?.id, sessionVersion };
  const [preview, setPreview] = useState<ReferenceMode>();
  const [draft, setDraft] = useState<ReferenceScenarioKind | null>(null);
  const settings = useReferenceSettings(scope, preview !== undefined);
  const save = useSaveReferenceScenario(scope);
  const data = settings.data;
  const reference = data?.reference;
  const selected = draft ?? data?.scenario.kind ?? null;
  const busy = settings.isFetching || save.saving || !isSessionActive;
  const available = settings.isSuccess && isSessionActive;
  const currentScenario = data?.scenario.kind;
  const options = referenceScenarios.map(kind => ({ value: kind, label: t(root + "scenarios." + kind) }));

  return (
    <Stack spacing={3}>
      <SettingsTitle as="h1">{t(root + "title")}</SettingsTitle>
      {settings.isError && <Alert severity="error" action={<Button {...errorActions(busy)}
        onClick={() => { void settings.refetch(); }}>{t("core:retry")}</Button>}>
        {getHttpErrorMessage(settings.error)}
      </Alert>}
      {settings.isFetching && data && <LinearProgress aria-label={t(root + "loading")} />}
      {settings.isLoading && <Skeleton loading name="ecommerce-reference-settings">
        <Panel variant="outlined" sx={{ height: 164 }} />
      </Skeleton>}
      {data && (
        <>
          <Panel variant="outlined" aria-labelledby="reference-store-heading" role="region">
            <Stack spacing={2}>
              <Typography component="h2" variant="h6" id="reference-store-heading">{t(root + "private_title")}</Typography>
              {reference ? <>
                <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                  <Chip label={t(root + "states." + reference.state)} color={reference.state === "published" ? "success" : "default"} />
                  <Chip variant="outlined" label={t("business:ecommerce.reference_purchases_disabled")} />
                </Stack>
                <Typography color="text.secondary">{t(root + "private_help")}</Typography>
                <Stack direction={{ xs: "column", sm: "row" }} useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                  <Button variant="contained" sx={action} disabled={busy || !available}
                    onClick={() => setPreview("private")}>{t(root + "open_private")}</Button>
                  <Button variant="outlined" component={Link} sx={action} disabled={busy || !available}
                    to={BUSINESS_ROUTE + "/" + reference.businessId + "?section=ecommerce"}>{t(root + "open_market")}</Button>
                </Stack>
              </> : <Typography color="text.secondary">{t(root + "private_unavailable")}</Typography>}
            </Stack>
          </Panel>
          <Panel variant="outlined" aria-labelledby="reference-scenario-heading" role="region">
            <Stack spacing={2}>
              <Typography component="h2" variant="h6" id="reference-scenario-heading">{t(root + "scenario_title")}</Typography>
              <Typography color="text.secondary">{t(root + "scenario_help")}</Typography>
              <Stack sx={{ maxWidth: { sm: 420 } }}>
                <SelectSingleInput label={t(root + "scenario_label")} options={options}
                  disabled={busy || !available} clearable={false} searchable={false} value={selected}
                  onChange={value => { setDraft(referenceScenarios.find(kind => kind === value) ?? null); }} />
              </Stack>
              <Stack direction={{ xs: "column", sm: "row" }} useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                <Button variant="contained" sx={action}
                  disabled={busy || !available || !selected || selected === currentScenario}
                  onClick={() => { if (selected) save.save(selected, data.scenario.version, () => setDraft(null)); }}>
                  {t(root + "save_scenario")}
                </Button>
                <Button variant="outlined" sx={action} disabled={busy || !available || selected !== currentScenario}
                  onClick={() => setPreview("scenario")}>{t(root + "scenario_preview")}</Button>
              </Stack>
            </Stack>
          </Panel>
        </>
      )}
      {preview && currentScenario && <ReferencePreview mode={preview} scope={scope} revision={reference?.revision ?? null}
        allowed={available && (preview === "scenario" || Boolean(reference))}
        authorityUntil={settings.dataUpdatedAt + referenceLeaseMs} scenario={currentScenario} onClose={() => setPreview(undefined)} />}
    </Stack>
  );
}
