import { useEffect, useRef } from "react";
import { Alert, Button, LinearProgress, Skeleton as MuiSkeleton, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import useHome from "./hooks/useHome";
import { SettingsCardsGridSkeleton } from "../../../../components/skeletons/SettingsCardSkeleton";
import { CatalogGroup, CatalogLink, HomeView } from "./HomeView";
import { Catalog, CatalogGroups, CatalogSection, SectionTitle } from "./styles";

function SessionCards() {
  const { t, catalog, hasError, errorMessage, isLoading, isFetching, refetchAuthContext,
    getGroupTitle, getModuleTitle, getModuleDesc, getModuleIcon } = useHome();
  const catalogRef = useRef<HTMLDivElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const container = catalogRef.current;
    const control = previousFocus.current;
    if (!container || !control || container.ownerDocument.activeElement !== container.ownerDocument.body) return;
    if (!control.isConnected) container.focus();
    else if (control === retryRef.current && !isFetching) control.focus();
  }, [catalog, hasError, isFetching]);

  return (
    <Catalog ref={catalogRef} role="region" aria-label={t("home:module_catalog")}
      aria-busy={isFetching} tabIndex={-1}
      onFocusCapture={event => { previousFocus.current = event.target; }}
      onBlurCapture={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) previousFocus.current = null;
      }}>
      {isFetching && !isLoading && (
        <LinearProgress aria-label={t("home:loading_modules")}
          sx={{ position: "absolute", insetInline: 0, insetBlockStart: 0, height: 2 }} />
      )}
      {hasError && (
        <Alert severity="error" data-testid="home-auth-error"
          sx={{ alignItems: "center", flexWrap: "wrap", "& .MuiAlert-action": { alignItems: "center" } }}
          action={
            <Button ref={retryRef} color="inherit" variant="outlined" loading={isFetching}
              sx={{ minHeight: 44 }} onClick={() => { void refetchAuthContext(); }}>
              {t("core:retry")}
            </Button>
          }>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{t("core:auth_context_error_title")}</Typography>
          <Typography variant="body2">{errorMessage || t("core:auth_context_error_message")}</Typography>
        </Alert>
      )}
      <Skeleton loading={isLoading} fallback={
        <CatalogSection aria-hidden="true">
          <MuiSkeleton variant="text" width={160} height={34} sx={{ mb: 1.5 }} />
          <SettingsCardsGridSkeleton count={8} />
        </CatalogSection>
      }>
        <CatalogGroups>
          {catalog.map(({ group, destinations }) => (
            <CatalogGroup key={group.module_group_key} title={getGroupTitle(group)}>
              {destinations.map(({ module, path }) => (
                <CatalogLink key={module.key} path={path} title={getModuleTitle(module)} detail={getModuleDesc(module)}
                  icon={getModuleIcon(module.key, module.icon)} iconTestId={`card-icon-${module.key}`} />
              ))}
            </CatalogGroup>
          ))}
          {!catalog.length && !hasError && !isLoading && (
            <CatalogSection>
              <SectionTitle>{t("home:no_modules_title")}</SectionTitle>
              <Typography variant="body2" color="text.secondary">{t("home:no_modules_desc")}</Typography>
            </CatalogSection>
          )}
        </CatalogGroups>
      </Skeleton>
    </Catalog>
  );
}

export default function Home() {
  return <HomeView><SessionCards /></HomeView>;
}
