import { useDeferredValue, useEffect, useRef, type PropsWithChildren, type ReactNode } from "react";
import { Alert, Box, Button, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { restoreSession } from "../config/api";
import { useSignOut } from "../modules/auth/infrastructure/useServices";
import RouteLoader from "../components/RouteLoader";
import useSessionLifecycle from "./hooks/useSessionLifecycle";
import useRetainedSessionView from "./hooks/useRetainedSessionView";
import EditorialThemeProvider from "./EditorialThemeProvider";
import { clientEditorialTypography } from "../theme/editorialTypography";

type Props = PropsWithChildren<{
  recoveryNotice?: ReactNode;
  editorialRecovery?: boolean;
  deferAdmission?: boolean;
}>;

export default function AuthSessionProvider({ children, recoveryNotice, editorialRecovery = false, deferAdmission = false }: Props) {
  useSessionLifecycle();
  const { sessionStatus, isDemo, isSessionActive, isSessionValid, canMount, actorScope } = useRetainedSessionView();
  const { t } = useTranslation("auth");
  const signOut = useSignOut();

  // Keep the first render of Home out of the synchronous session-store update.
  // Access still requires the current actor, including when the deferred value lags.
  const deferredActor = useDeferredValue(canMount ? actorScope : null);
  const admitted = canMount && (!deferAdmission || deferredActor === actorScope);
  const needsRecovery = !isDemo && (!isSessionValid || !actorScope || !admitted);
  const showOutlet = isDemo || admitted;
  const outlet = useRef<HTMLDivElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const previousRecoveryFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const previous = previousRecoveryFocus.current;
    if (!previous || previous.isConnected || previous.ownerDocument.activeElement !== previous.ownerDocument.body) return;
    if (needsRecovery && (sessionStatus === "restoring" || (deferAdmission && !retry.current))) return;
    const target = needsRecovery ? retry.current
      : outlet.current?.querySelector<HTMLElement>("[data-page-content], [data-public-content]");
    previousRecoveryFocus.current = null;
    target?.focus();
  }, [deferAdmission, needsRecovery, sessionStatus]);

  return <>
    {needsRecovery && (
      <EditorialThemeProvider enabled={editorialRecovery}>
        <Box sx={{ ...(editorialRecovery && clientEditorialTypography), maxWidth: 480, mx: "auto", p: 3, mt: 8 }}
          onFocusCapture={(event) => { previousRecoveryFocus.current = event.target; }}
          onBlurCapture={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) previousRecoveryFocus.current = null;
          }}>
          {!showOutlet && recoveryNotice}
          {sessionStatus !== "unavailable" ? (
            <RouteLoader appearance="access" messageKey="auth:session_restoring" />
          ) : (
            <Stack spacing={2}>
              <Alert severity="error">{t("auth:session_unavailable")}</Alert>
              <Button ref={retry} variant="contained" disabled={signOut.isPending}
                onClick={() => {
                  void restoreSession()
                    .then(() => { sileo.success({ title: t("auth:session_restored") }); })
                    .catch(() => undefined);
                }}>
                {t("auth:session_retry")}
              </Button>
              <Button loading={signOut.isPending} onClick={() => signOut.mutate()}>
                {t("auth:logout")}
              </Button>
            </Stack>
          )}
        </Box>
      </EditorialThemeProvider>
    )}
    {showOutlet && <Box ref={outlet} key={actorScope ?? "public"} inert={!isDemo && !isSessionActive} sx={{ display: "contents" }}>{children}</Box>}
  </>;
}
