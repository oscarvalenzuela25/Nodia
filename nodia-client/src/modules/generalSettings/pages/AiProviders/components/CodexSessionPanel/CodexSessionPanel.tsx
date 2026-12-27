import { Skeleton } from "boneyard-js/react";
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { Alert, Box, Button, IconButton, LinearProgress, Skeleton as MuiSkeleton, Tooltip, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import BaseModal from "../../../../../../components/BaseModal";
import { ConfirmDialog } from "../../../../../../components/ConfirmDialog/ConfirmDialog";
import type { CodexSession } from "../../infrastructure/codexSession";
import { useCodexSession } from "./hooks/useCodexSession";
import { SessionActions, SessionCode, SessionContent, SessionObservation, SessionQuota } from "./styles";
import {
  DetailPanel,
  PanelHeader,
  PanelTitle,
  PanelSubtitle,
} from "../ProviderDetail/styles";

type Props = {
  ref?: Ref<{ manage: () => void }>;
  providerId: string;
  session?: CodexSession;
  disabled: boolean;
};

const CodexSessionPanel = ({ ref, providerId, session, disabled }: Props) => {
  const { editorial } = useTheme();
  const manageButton = useRef<HTMLButtonElement>(null);
  const managementTrigger = useRef<HTMLElement | null>(null);
  const {
    t,
    language,
    currentSession,
    connectionState,
    runtimeUnavailable,
    canConnect,
    startError,
    checkSession,
    sessionObservation,
    open,
    disconnect,
    setDisconnect,
    busy,
    current,
    status,
    job,
    active,
    effectiveId,
    connect,
    close,
    handleLogout,
    manage,
  } = useCodexSession(providerId, disabled, session);
  const managementOpen = open && job?.state !== "succeeded";
  const openManagement = (button?: HTMLElement) => {
    if (busy) return;
    const trigger = document.activeElement;
    managementTrigger.current = button ?? (trigger instanceof HTMLElement && trigger !== document.body
      ? trigger : manageButton.current);
    manage();
  };
  const restoreManagementFocus = useCallback(() => {
    const trigger = managementTrigger.current;
    if (!trigger?.isConnected || trigger.matches(":disabled")) return;
    const { activeElement, body } = trigger.ownerDocument;
    if (activeElement === body) trigger.focus();
    if (activeElement === body || activeElement === trigger) managementTrigger.current = null;
  }, []);
  useEffect(() => {
    if (managementOpen || busy) return;
    const frame = requestAnimationFrame(restoreManagementFocus);
    return () => cancelAnimationFrame(frame);
  }, [managementOpen, busy, restoreManagementFocus]);
  useImperativeHandle(ref, () => ({ manage: () => openManagement() }));
  const checkStatusLabel = t("ai_providers:codex.check_status");
  const dateFormat = editorial ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }) : null;
  const formatDate = (instant: string) => {
    const value = Date.parse(instant);
    return dateFormat && Number.isFinite(value) ? dateFormat.format(value) : instant;
  };
  const quotaUnknown = editorial && connectionState === "connected" &&
    !currentSession?.quotas?.some((bucket) => bucket.primary || bucket.secondary);
  const checkStatusAction = (
    <Tooltip title={checkStatusLabel}>
      <span>
        <IconButton
          aria-label={checkStatusLabel}
          disabled={busy}
          onClick={checkSession}
          color="inherit"
          sx={{ width: 44, height: 44 }}
        >
          <RefreshOutlinedIcon />
        </IconButton>
      </span>
    </Tooltip>
  );
  return (
    <DetailPanel>
      <PanelHeader>
        <Box>
          <PanelTitle variant={editorial ? "h6" : undefined}>{t("ai_providers:codex.title")}</PanelTitle>
          <PanelSubtitle>{t("ai_providers:codex.subtitle")}</PanelSubtitle>
        </Box>
        <Box
          sx={{
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            width: { xs: "100%", sm: "auto" },
          }}
        >
          <Button
            ref={manageButton}
            variant="contained"
            disabled={busy}
            onClick={(event) => openManagement(event.currentTarget)}
            sx={{ width: { xs: "100%", sm: "auto" } }}
          >
            {t("ai_providers:codex.manage")}
          </Button>
          {connectionState === "connected" && (
            <Button
              variant={editorial ? "outlined" : "contained"}
              color="error"
              disabled={busy}
              onClick={() => setDisconnect(true)}
              sx={{ width: { xs: "100%", sm: "auto" } }}
            >
              {t("ai_providers:codex.disconnect")}
            </Button>
          )}
        </Box>
      </PanelHeader>
      {!open && runtimeUnavailable && (
        <Alert severity="warning">{t("ai_providers:codex.runtime_unavailable")}</Alert>
      )}
      {!open && sessionObservation.isError && (
        <Alert severity="error" sx={{
          "& .MuiAlert-message": { flex: 1, minWidth: 0 },
          "& .MuiAlert-action": { alignSelf: "flex-start", pt: 0 },
        }} action={checkStatusAction}>
          {t("core:server_error_toast")}
        </Alert>
      )}
      {!open && sessionObservation.isFetching && !sessionObservation.isLoading && <LinearProgress />}
      <Skeleton loading={sessionObservation.isLoading} fallback={(
        <SessionObservation aria-hidden="true">
          <Box>
            <MuiSkeleton animation={false} variant="text" width="43%" height={26} />
            <MuiSkeleton animation={false} variant="text" width="62%" height={20} />
          </Box>
        </SessionObservation>
      )}>
        <SessionObservation>
          <Box>
            <Typography role="status" variant={editorial ? "subtitle1" : "body1"}>
              {t(
                connectionState === "connected"
                  ? "ai_providers:codex.connected"
                  : connectionState === "disconnected"
                    ? "ai_providers:codex.session_required"
                    : connectionState === "busy"
                      ? "ai_providers:codex.busy"
                      : "ai_providers:codex.unknown",
              )}
            </Typography>
            {currentSession?.checkedAt && (
              <Typography variant="body2" color="text.secondary" title={editorial ? currentSession.checkedAt : undefined}>
                {t("ai_providers:codex.checked_at", { date: formatDate(currentSession.checkedAt) })}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {currentSession?.lastInferenceAt
                ? t("ai_providers:codex.inference_observed", { date: formatDate(currentSession.lastInferenceAt) })
                : t(editorial ? "ai_providers:cards.codex_inference_unverified" : "ai_providers:codex.inference_unverified")}
            </Typography>
          </Box>
          {currentSession?.usageAllowed === false && (
            <Alert severity="warning">
              {t("ai_providers:codex.quota_exhausted")}
            </Alert>
          )}
          {quotaUnknown && <Typography variant="body2" color="text.secondary">
            {t("ai_providers:codex.quota_unknown")}
          </Typography>}
          {!quotaUnknown && currentSession?.quotas?.map((bucket) => (
            <SessionQuota key={bucket.id}>
              <Typography variant="subtitle2">
                {bucket.name ?? bucket.id}
              </Typography>
              {(["primary", "secondary"] as const).map((key) => {
                const w = bucket[key];
                if (!w || (!editorial && w.usedPercent === null)) return null;
                const window = w.windowDurationMins === null
                  ? t("ai_providers:codex.window_unknown")
                  : t("ai_providers:codex.minutes", { count: w.windowDurationMins });
                return (
                  <Typography key={key} variant="body2">
                    {w.usedPercent === null
                      ? t("ai_providers:codex.quota_window_unknown", { window })
                      : t("ai_providers:codex.quota_window", { window, percent: w.usedPercent })}
                  </Typography>
                );
              })}
            </SessionQuota>
          ))}
        </SessionObservation>
      </Skeleton>
      <BaseModal
        open={managementOpen}
        onClose={close}
        onExited={() => { requestAnimationFrame(restoreManagementFocus); }}
        showCloseButton={editorial || !busy}
        closeDisabled={busy}
        size="sm"
        title={t("ai_providers:codex.title")}
        actions={
          <SessionActions>
            <Button variant={editorial ? "outlined" : "text"} disabled={busy} onClick={close}>
              {t(
                active
                  ? "ai_providers:codex.cancel"
                  : "ai_providers:codex.close",
              )}
            </Button>
            <Button
              variant="contained"
              disabled={busy || active || !canConnect}
              onClick={connect}
            >
              {t("ai_providers:codex.connect")}
            </Button>
          </SessionActions>
        }
      >
        <SessionContent>
          {connectionState === "busy" && <Alert severity="info">{t("ai_providers:codex.busy")}</Alert>}
          {runtimeUnavailable && (
            <Alert severity="warning" sx={{
              "& .MuiAlert-message": { flex: 1, minWidth: 0 },
              "& .MuiAlert-action": { alignSelf: "flex-start", pt: 0 },
            }} action={checkStatusAction}>
              {t("ai_providers:codex.runtime_unavailable")}
            </Alert>
          )}
          {startError && <Alert severity="error">{startError}</Alert>}
          <Alert severity="info">
            {t("ai_providers:codex.shared_session")}
          </Alert>
          <Typography variant="body2">
            {t("ai_providers:codex.instructions")}
          </Typography>
          {busy && <LinearProgress aria-label={t("ai_providers:codex.title")} />}
          {job && (
            <Typography role="status">
              {t(`ai_providers:codex.states.${job.state}`)}
            </Typography>
          )}
          {job?.state === "waiting_authorization" && job.verificationUrl && (
            <>
              <Button
                component="a"
                href={job.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant={editorial ? "outlined" : "contained"}
                startIcon={editorial ? <OpenInNewOutlinedIcon /> : undefined}
                disabled={busy}
                sx={editorial ? { minHeight: 44 } : undefined}
              >
                {t("ai_providers:codex.open_login")}
              </Button>
              <SessionCode>{job.userCode}</SessionCode>
            </>
          )}
          {job?.state === "failed" && (
            <Alert severity="error">
              {t("ai_providers:codex.failure_description")}
            </Alert>
          )}
          {(current.isError ||
            status.isError ||
            sessionObservation.isError) && (
            <Alert
              severity="error"
              action={
                <Button
                  disabled={busy}
                  onClick={() =>
                    sessionObservation.isError
                      ? sessionObservation.refetch()
                      : effectiveId
                        ? status.refetch()
                        : current.refetch()
                  }
                >
                  {t("core:retry")}
                </Button>
              }
            >
              {t("core:server_error_toast")}
            </Alert>
          )}
        </SessionContent>
      </BaseModal>
      <ConfirmDialog
        open={disconnect}
        onClose={() => setDisconnect(false)}
        onConfirm={handleLogout}
        isLoading={busy}
        title={t("ai_providers:codex.disconnect")}
        message={t("ai_providers:codex.disconnect_confirm")}
      />
    </DetailPanel>
  );
};
export default CodexSessionPanel;
