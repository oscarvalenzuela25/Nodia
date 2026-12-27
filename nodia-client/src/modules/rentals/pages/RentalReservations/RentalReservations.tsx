import { useContext, useEffect, useState } from "react";
import { useBlocker, useSearchParams } from "react-router";
import { Alert, Button, LinearProgress } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import useAuthStore from "../../../../store/authStore";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  rentalKeys,
  useRentalBusy,
  useRentalPendingCount,
  useRentalProperty,
} from "../../infrastructure/useServices";
import { idSchema } from "../../infrastructure/schemas";
import { DemoRentalError } from "../../infrastructure/demoRentalError";
import { RentalDemoContext } from "../../infrastructure/scope";
import { demoStorageErrorKey } from "../../../../demo/demoQuerySync";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import PropertyModal from "../../components/PropertyModal";
import RentalPropertySelect from "../../components/RentalPropertySelect";
import RentalWorkspace from "../../components/RentalWorkspace";
import type { RentalCalendarView } from "../../components/RentalCalendar";
import { CalendarLoading, CalendarPanel } from "../../components/RentalCalendar/styles";
import { PageHeader, PagePropertyTools, PageStack, PageTitle } from "./styles";

export default function RentalReservations() {
  const actor = useAuthStore(
    (state) => `${state.user?.id}:${state.sessionVersion}`,
  );
  return (
    <EditorialThemeProvider>
      <RentalPage key={actor} />
    </EditorialThemeProvider>
  );
}
function RentalPage() {
  const { t } = useTranslation();
  const demo = useContext(RentalDemoContext) !== null;
  const [params, setParams] = useSearchParams();
  const propertyParam = demo ? "demoProperty" : "property";
  const rawId = params.get(propertyParam);
  const propertyId = idSchema.safeParse(rawId).success ? rawId! : undefined;
  const property = useRentalProperty(propertyId);
  const busy = useRentalBusy();
  const pending = useRentalPendingCount();
  const accessRejected =
    property.isError &&
    (demo ? property.error instanceof DemoRentalError && property.error.key === "rental:not_found" :
      isAxiosError(property.error) && [401, 403, 404].includes(property.error.response?.status ?? 0));
  const [creating, setCreating] = useState(false);
  const [calendarView, setCalendarView] = useState<RentalCalendarView>();
  const client = useQueryClient();
  const actorId = useAuthStore((state) => state.user?.id);
  const blocker = useBlocker(pending > 0);
  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);
  useEffect(() => {
    if (blocker.state === "blocked" && !pending) blocker.proceed();
  }, [blocker, pending]);
  const select = (id: string | null) => {
    if (busy || pending) return;
    if (propertyId && !demo)
      void client.cancelQueries({
        queryKey: rentalKeys.scope(actorId, propertyId),
      });
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (id) next.set(propertyParam, id);
      else next.delete(propertyParam);
      next.delete("reservation");
      return next;
    });
  };
  return (
    <PageStack>
      <PageHeader>
        <PageTitle variant="h1">{t("rental:title")}</PageTitle>
        <PagePropertyTools>
          <RentalPropertySelect
            value={demo && accessRejected ? null : propertyId ?? null}
            label={property.data?.name}
            onChange={select}
            onCreate={() => setCreating(true)}
            disabled={busy || creating}
          />
        </PagePropertyTools>
      </PageHeader>
      {pending > 0 && (
        <Alert severity="warning">{t("rental:pending_navigation")}</Alert>
      )}
      {blocker.state === "blocked" && (
        <Alert
          severity="warning"
          action={
            <Button onClick={() => blocker.reset()}>{t("rental:close")}</Button>
          }
        >
          {t("rental:pending_navigation")}
        </Alert>
      )}
      {rawId && !propertyId && (
        <Alert severity="warning">{t("rental:invalid_input")}</Alert>
      )}
      {property.isError && (
        <Alert
          severity="error"
          action={
            <Button
              disabled={property.isFetching}
              onClick={() => void property.refetch()}
            >
              {t("rental:retry")}
            </Button>
          }
        >
          {t(
            accessRejected
              ? demo ? "rental:demo.property_missing" : "rental:property_inaccessible"
              : demo ? (demoStorageErrorKey(property.error) ?? "rental:load_error") : "rental:load_error",
          )}
        </Alert>
      )}
      {property.isFetching && !property.isLoading && <LinearProgress />}
      <Skeleton loading={property.isLoading} fallback={(
        <CalendarPanel aria-hidden="true">
          <CalendarLoading sx={{ minHeight: 160 }} />
        </CalendarPanel>
      )}>
        {property.data && (!accessRejected || pending > 0) ? (
          <RentalWorkspace
            key={property.data.id}
            property={property.data}
            accessible={!accessRejected && !creating}
            initialCalendarView={calendarView}
            onCalendarViewChange={setCalendarView}
          />
        ) : null}
      </Skeleton>
      {creating && (
        <PropertyModal
          open
          onClose={() => setCreating(false)}
          onSaved={(ack) => {
            setCreating(false);
            setParams((previous) => {
              const next = new URLSearchParams(previous);
              next.set(propertyParam, ack.resource_id);
              next.set("tab", "configuration");
              return next;
            });
          }}
        />
      )}
    </PageStack>
  );
}
