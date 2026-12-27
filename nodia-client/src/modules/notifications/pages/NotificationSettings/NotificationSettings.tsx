import { Alert, Box, Button, Skeleton as MuiSkeleton, Stack, Typography } from "@mui/material";
import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import NotificationsOutlined from "@mui/icons-material/NotificationsOutlined";
import { Skeleton } from "boneyard-js/react";
import { useLayoutEffect, useRef, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import useAuthStore, { hasValidatedSession } from "../../../../store/authStore";
import { useCanAccessModule } from "../../../../store/generalSettings/useGeneralSettings";
import { CatalogTitle } from "../../../generalSettings/catalogStyles";
import { PageSubtitle } from "../../../generalSettings/styles";
import type { NotificationActor } from "../../infrastructure/services";
import { usePushDevice } from "./hooks/usePushDevice";
import { SectionActions, SectionContent, SectionHeading, SettingsLayout, SettingsSection, StatusLabel } from "./styles";

function DeviceSettings({ actor }: { actor: NotificationActor }) {
  const { t } = useTranslation();
  const { query, change, changing } = usePushDevice(actor);
  const device = query.data;
  const state = device?.state;
  const busy = query.isFetching || changing;
  const canActivate = state === "ready" || state === "reactivate";
  const canDeactivate = state === "active" || state === "pending" || device?.canDeactivate;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const focusedAction = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    const previous = focusedAction.current;
    if (busy || !previous) return;
    focusedAction.current = null;
    const { activeElement, body } = previous.ownerDocument;
    if (activeElement !== body && activeElement !== previous) return;

    const actions = actionsRef.current;
    const next = actions?.contains(previous) && !previous.disabled
      ? previous
      : actions?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    (next ?? headingRef.current)?.focus({ preventScroll: true });
  }, [busy, query.dataUpdatedAt, query.errorUpdatedAt]);

  function run(event: MouseEvent<HTMLButtonElement>, action: () => Promise<unknown>) {
    const button = event.currentTarget;
    focusedAction.current = button.ownerDocument.activeElement === button ? button : null;
    void action();
  }

  return (
    <SettingsSection aria-labelledby="notification-device" aria-busy={busy}>
      <SectionHeading id="notification-device" ref={headingRef} tabIndex={-1}>
        <NotificationsOutlined aria-hidden="true" />
        {t("notifications:device_title")}
      </SectionHeading>
      <SectionContent>
        <Stack spacing={1}>
          <Box role="status" aria-atomic="true">
            <Skeleton
              loading={query.isLoading}
              fallback={<Stack aria-hidden="true" sx={{ gap: 0.5 }}>
                <MuiSkeleton variant="text" width="45%" height={22} />
                <MuiSkeleton variant="text" width="80%" height={24} />
              </Stack>}
            >
              {state && <>
                <StatusLabel
                  variant="body2"
                  data-tone={state === "active" ? "success" : state === "pending" || state === "reactivate" ? "warning" : undefined}
                >
                  {t(`notifications:status_${state}`)}
                </StatusLabel>
                <Typography color="text.secondary">{t(`notifications:device_${state}`)}</Typography>
              </>}
            </Skeleton>
          </Box>
          {query.isError && <Alert severity="error">{t("notifications:device_error")}</Alert>}
        </Stack>
        <SectionActions ref={actionsRef}>
          {(canActivate || query.isLoading) && <Button
            variant="contained"
            disabled={busy || !canActivate || query.isError}
            onClick={(event) => run(event, () => change(true))}
          >{t(`notifications:${state === "reactivate" ? "reactivate" : "activate"}`)}</Button>}
          {canDeactivate && <Button
            variant="outlined"
            disabled={busy || query.isError}
            onClick={(event) => run(event, () => change(false))}
          >{t(`notifications:${state === "pending" ? "retry_revocation" : "deactivate"}`)}</Button>}
          {(query.isError || state === "denied" || state === "unavailable") && <Button
            variant={canDeactivate && !query.isError ? "text" : "outlined"}
            disabled={busy}
            onClick={(event) => run(event, () => query.refetch({ cancelRefetch: false }))}
          >{t(`notifications:${query.isError ? "retry" : "check_again"}`)}</Button>}
        </SectionActions>
      </SectionContent>
    </SettingsSection>
  );
}

export default function NotificationSettings() {
  const { t } = useTranslation();
  const userId = useAuthStore((state) => state.user?.id);
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const valid = useAuthStore(hasValidatedSession);
  const canAccessBusiness = useCanAccessModule("/business");
  return (
    <EditorialThemeProvider>
      <SettingsLayout aria-labelledby="notification-title">
        <Stack component="header" spacing={1}>
          <CatalogTitle id="notification-title">{t("notifications:title")}</CatalogTitle>
          <PageSubtitle>{t("notifications:subtitle")}</PageSubtitle>
        </Stack>
        {valid && userId && <DeviceSettings key={`${userId}:${sessionVersion}`} actor={{ userId, sessionVersion }} />}
        {canAccessBusiness && <SettingsSection aria-labelledby="notification-business">
          <SectionHeading id="notification-business">
            <BusinessOutlined aria-hidden="true" />
            {t("notifications:business_title")}
          </SectionHeading>
          <SectionContent>
            <Typography color="text.secondary">{t("notifications:business_settings_help")}</Typography>
            <SectionActions>
              <Button component={Link} to="/business" variant="text">{t("notifications:open_businesses")}</Button>
            </SectionActions>
          </SectionContent>
        </SettingsSection>}
      </SettingsLayout>
    </EditorialThemeProvider>
  );
}
