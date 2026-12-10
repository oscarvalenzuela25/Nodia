import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import type { DomainRecord, DomainTransition } from "./adminSchemas";
import { transitionDomainCommand } from "./infrastructure/adminServices";
import { useStoreDetail, useStoreDomains, verificationPollingMs } from "./infrastructure/useAdminServices";
import { ecommerceKeys } from "./infrastructure/useServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { RegisterDomainDialog } from "./RegisterDomainDialog";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { CardActions, FieldGrid, SectionPanel } from "./styles";
import type { StoreScope } from "./types";

type DomainEdit = { kind: "new" } | { kind: "transition"; domain: DomainRecord; action: DomainTransition };

export function StoreDomainsView({ scope, busy }: { scope: StoreScope; busy: boolean }) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const [operation, setOperation] = useState<DomainEdit>();
  const [pollingUntil, setPollingUntil] = useState(() => Date.now() + verificationPollingMs);
  const store = useStoreDetail(scope);
  const domains = useStoreDomains(scope, pollingUntil);
  const denied = isEcommerceAccessError(store.error) || isEcommerceAccessError(domains.error);
  const loading = store.isLoading || domains.isLoading;
  const fetching = store.isFetching || domains.isFetching;
  const error = isEcommerceAccessError(store.error) ? store.error : domains.error ?? store.error;
  const canManage = store.data?.state !== "retired" && Boolean(store.data?.capabilities.includes("domain:manage"));
  const controlsDisabled = busy || fetching || Boolean(error) || !canManage;
  const close = () => setOperation(undefined);

  const refresh = () => {
    setPollingUntil(Date.now() + verificationPollingMs);
    void domains.refetch();
    if (store.isError) void store.refetch();
  };

  const saved = () => {
    close();
    setPollingUntil(Date.now() + verificationPollingMs);
    void client.invalidateQueries({ queryKey: ecommerceKeys.domains(scope), exact: true });
    void client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true });
  };

  return (
    <Stack spacing={2} aria-busy={fetching}>
      <StoreReadFeedback error={error} loading={loading} fetching={fetching} retry={refresh} />
      {!denied && domains.data && (
        <>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}
            sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}>
            <Typography variant="h6" component="h3">{t("business:ecommerce.domains")}</Typography>
            <CardActions>
              <Button variant="outlined" disabled={busy || fetching} onClick={refresh}>
                {t("business:ecommerce.refresh_domains")}
              </Button>
              {canManage && (
                <Button variant="contained" disabled={controlsDisabled} onClick={() => setOperation({ kind: "new" })}>
                  {t("business:ecommerce.add_domain")}
                </Button>
              )}
            </CardActions>
          </Stack>
          {!domains.data.length && <Alert severity="info">{t("business:ecommerce.domains_empty")}</Alert>}
          {domains.data.map(domain => (
            <DomainCard key={domain.id} domain={domain} controlsDisabled={controlsDisabled}
              canManage={canManage} onTransition={action => setOperation({ kind: "transition", domain, action })} />
          ))}
        </>
      )}
      {operation?.kind === "new" && <RegisterDomainDialog scope={scope} disabled={controlsDisabled} onSaved={saved} onClose={close} />}
      {operation?.kind === "transition" && (
        <StoreActionDialog scope={scope}
          title={t(`business:ecommerce.domain_actions.${operation.action}`)}
          message={t(`business:ecommerce.domain_action_messages.${operation.action}`, { hostname: operation.domain.hostname })}
          confirmText={t(`business:ecommerce.domain_actions.${operation.action}`)}
          successMessage={`business:ecommerce.domain_action_success.${operation.action}`}
          requireReason={operation.action === "revoke"} disabled={controlsDisabled}
          command={reason => transitionDomainCommand(scope, operation.domain, operation.action, reason)}
          onSaved={saved} onClose={close} />
      )}
    </Stack>
  );
}

function DomainCard({ domain, controlsDisabled, canManage, onTransition }: {
  domain: DomainRecord;
  controlsDisabled: boolean;
  canManage: boolean;
  onTransition: (action: DomainTransition) => void;
}) {
  const { t, i18n } = useTranslation("business");
  const format = new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    dateStyle: "medium", timeStyle: "short",
  });
  const challenge = domain.challenge;
  const awaitingDns = domain.state === "pending_verification";
  const canVerify = awaitingDns || domain.state === "verified" || domain.state === "pending_tls";
  const renderInstant = (key: string, value: string | null) =>
    value && <Typography variant="body2" color="text.secondary">
      {t(key, { date: format.format(new Date(value)) })}
    </Typography>;

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      sileo.success({ title: t("business:ecommerce.dns_copied") });
    } catch {
      sileo.error({ title: t("business:ecommerce.dns_copy_failed") });
    }
  };

  return (
    <SectionPanel role="article" variant="outlined">
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}
        sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
        <Typography component="h4" variant="subtitle1">{domain.hostname}</Typography>
        <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
          <Chip label={t(`business:ecommerce.domain_states.${domain.state}`)}
            variant="outlined" color={domain.state === "active" ? "success" : "default"} />
          {domain.isCanonical && <Chip label={t("business:ecommerce.primary_domain")} size="small" />}
        </Stack>
      </Stack>
      {domain.verificationPending && <Alert severity="info" role="status">{t("business:ecommerce.domain_check_pending")}</Alert>}
      {domain.lastErrorCode && !domain.verificationPending && (
        <Alert severity="warning">
          {t(`business:ecommerce.domain_check_errors.${domain.lastErrorCode}`,
            { defaultValue: t("business:ecommerce.domain_check_failed") })}
        </Alert>
      )}
      {challenge && (
        <Stack spacing={1.5}>
          <Typography variant="body2">{t("business:ecommerce.dns_instructions")}</Typography>
          <FieldGrid as="dl" style={{ margin: 0 }}>
            <DomainValue label={t("business:ecommerce.dns_record_type")} value={challenge.type} />
            <DomainValue label={t("business:ecommerce.dns_record_expires")}
              value={format.format(new Date(challenge.expiresAt))} />
            <DomainValue label={t("business:ecommerce.dns_record_name")} value={challenge.name} />
            <DomainValue label={t("business:ecommerce.dns_record_value")} value={challenge.value} />
          </FieldGrid>
          <CardActions>
            <Button variant="outlined" disabled={controlsDisabled} onClick={() => { void copy(challenge.name); }}>
              {t("business:ecommerce.copy_dns_name")}
            </Button>
            <Button variant="outlined" disabled={controlsDisabled} onClick={() => { void copy(challenge.value); }}>
              {t("business:ecommerce.copy_dns_value")}
            </Button>
          </CardActions>
        </Stack>
      )}
      {(domain.verifiedAt || domain.tlsCheckedAt || domain.revokedAt) && (
        <Stack spacing={0.5}>
          {renderInstant("business:ecommerce.dns_verified_at", domain.verifiedAt)}
          {renderInstant("business:ecommerce.tls_checked_at", domain.tlsCheckedAt)}
          {renderInstant("business:ecommerce.revoked_at", domain.revokedAt)}
        </Stack>
      )}
      {canManage && domain.state !== "revoked" && (
        <CardActions>
          {canVerify && (
            <Button variant="contained" disabled={controlsDisabled || domain.verificationPending}
              onClick={() => onTransition("verify")}>
              {t("business:ecommerce.domain_actions.verify")}
            </Button>
          )}
          {awaitingDns && (
            <Button variant="outlined" disabled={controlsDisabled || domain.verificationPending}
              onClick={() => onTransition("renew")}>
              {t("business:ecommerce.domain_actions.renew")}
            </Button>
          )}
          {domain.state === "active" && !domain.isCanonical && (
            <Button variant="contained" disabled={controlsDisabled} onClick={() => onTransition("canonical")}>
              {t("business:ecommerce.domain_actions.canonical")}
            </Button>
          )}
          <Button variant="outlined" color="error" disabled={controlsDisabled} onClick={() => onTransition("revoke")}>
            {t("business:ecommerce.domain_actions.revoke")}
          </Button>
        </CardActions>
      )}
    </SectionPanel>
  );
}

function DomainValue({ label, value }: { label: string; value: string }) {
  return <div>
    <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
    <Typography component="dd" sx={{ m: 0, userSelect: "text", overflowWrap: "anywhere" }}>{value}</Typography>
  </div>;
}
