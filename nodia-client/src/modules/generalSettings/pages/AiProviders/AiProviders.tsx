import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import { notifyHttpError } from "../../../../config/httpFeedback";
import type { FC } from "react";
import { useState, useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Button, Box, LinearProgress, Typography } from "@mui/material";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import AddCircleOutlineOutlinedIcon from "@mui/icons-material/AddCircleOutlineOutlined";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { sileo } from "sileo";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  useAiProviders,
  useAiProvidersHealth,
} from "./infrastructure/useServices";
import type { AiProviderAlert, AiProviderHealthItem } from "./infrastructure/types";
import useAuthStore, { hasValidatedSession } from "../../../../store/authStore";
import { codexConnectionState, selectCodexSession } from "./infrastructure/codexSessionState";
import { codexSessionObservationOptions } from "./infrastructure/useCodexSessionObservation";
import AlertBanner from "./components/AlertBanner";
import ProviderCard from "./components/ProviderCard";
import ProviderDetail from "./components/ProviderDetail";
import ProvidersLoading from "./components/ProvidersLoading";
import AddProviderModal from "./components/AddProviderModal";
import ConfigureProviderModal from "./components/ConfigureProviderModal";
import AgenticLoginModal from "./components/AgenticLoginModal";
import {
  PageContainer,
  HeaderPanel,
  HeaderTitleBox,
  PageTitleContainer,
  PageTitle,
  PageSubtitle,
  HeaderActionsBox,
  HeaderButtonsRow,
  CardsGrid,
} from "./styles";

const isActiveCodex = (provider: AiProviderHealthItem) =>
  provider.key.toLowerCase() === "openai" && provider.isActive &&
  (provider.use_agentic ?? provider.mode === "agentic");

const AiProvidersPage: FC = () => {
  const { t } = useTranslation(["ai_providers", "core"]);
  const queryClient = useQueryClient();
  const validated = useAuthStore(hasValidatedSession);
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedView = searchParams.get("provider") || "overview";
  const previousView = useRef(selectedView);
  const layerTrigger = useRef<HTMLElement | null>(null);
  const requestedMode = searchParams.get("mode");
  const initialMode =
    requestedMode === "api_key" ||
    requestedMode === "agentic"
      ? requestedMode
      : undefined;
  const setSelectedView = (view: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("mode");
      if (view === "overview") next.delete("provider");
      else next.set("provider", view);
      return next;
    });
  };
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [configureProvider, setConfigureProvider] =
    useState<AiProviderHealthItem | null>(null);
  const [isAgenticLoginModalOpen, setIsAgenticLoginModalOpen] = useState(false);

  useEffect(() => {
    const previous = previousView.current;
    previousView.current = selectedView;
    if (previous === selectedView) return;
    const frame = window.requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      if (selectedView === "overview") {
        const trigger = document.getElementById(`ai-provider-open-${previous}`);
        (trigger?.isConnected && !trigger.matches(":disabled") ? trigger : document.getElementById("ai-providers-title"))?.focus();
      } else {
        document.getElementById("ai-provider-detail-title")?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedView]);

  const rememberLayerTrigger = () => {
    const active = document.activeElement;
    layerTrigger.current = active instanceof HTMLElement ? active : null;
  };
  const restoreLayerTrigger = () => {
    const trigger = layerTrigger.current;
    layerTrigger.current = null;
    window.requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      if (trigger?.isConnected && !trigger.matches(":disabled")) trigger.focus();
      else (document.getElementById("ai-provider-detail-title") ?? document.getElementById("ai-providers-title"))?.focus();
    });
  };

  const openConfigure = (provider: AiProviderHealthItem) => {
    rememberLayerTrigger();
    setConfigureProvider(provider);
  };

  // Queries
  const {
    data: providersResponse,
    isLoading: isLoadingProviders,
    isError: providersError,
    isFetching: isFetchingProviders,
    refetch: refetchProviders,
  } = useAiProviders({ all: true });

  const {
    data: healthResponse,
    isLoading: isLoadingHealth,
    isError: healthError,
    isFetching: isFetchingHealth,
    refetch: refetchHealth,
  } = useAiProvidersHealth();

  const isInitialLoading =
    (!providersResponse && (isLoadingProviders || isFetchingProviders)) ||
    (!healthResponse && (isLoadingHealth || isFetchingHealth));
  const isSoftLoading =
    (isFetchingHealth || isFetchingProviders) && !isInitialLoading;
  const isBusy =
    isInitialLoading ||
    isFetchingHealth ||
    isFetchingProviders;
  const totalProviders = providersResponse?.data?.length ?? healthResponse?.providers?.length;

  // View options for SelectSingleInput
  const viewOptions = useMemo(() => {
    const options = [
      {
        value: "overview",
        label: t(
          "ai_providers:view_all_providers",
          "General (Todos los proveedores)",
        ),
      },
    ];

    const dbProviders = providersResponse?.data || [];
    for (const p of dbProviders) {
      const providerKey = p.catalog?.key || p.key || "";
      if (!providerKey) continue;

      const displayName =
        p.name ||
        (providerKey === "gemini"
          ? "Google Gemini"
          : providerKey === "mistral"
            ? "Mistral AI"
            : providerKey === "openai"
              ? "OpenAI"
              : providerKey.charAt(0).toUpperCase() + providerKey.slice(1));

      options.push({
        value: p.id,
        label: `${displayName} (${providerKey})${
          !p.is_active ? ` · ${t("ai_providers:activity.inactive")}`
          : p.is_default ? ` · ${t("ai_providers:default_badge")}` : ""
        }`,
      });
    }

    return options;
  }, [providersResponse?.data, t]);

  // Filtered providers for cards
  const displayProviders = useMemo(() => {
    const list = healthResponse?.providers || [];
    const dbProviders = new Map((providersResponse?.data ?? []).map((provider) => [provider.id, provider]));
    const merged = list.map((item) => {
      const dbMatch = dbProviders.get(item.id);
      const isActive = dbMatch?.is_active ?? item.isActive;
      return {
        ...item,
        isActive,
        is_default: isActive && (dbMatch?.is_default ?? item.is_default) === true,
      };
    });
    if (selectedView === "overview") return merged;
    return merged.filter((p) => p.id === selectedView);
  }, [healthResponse?.providers, providersResponse?.data, selectedView]);

  const codexProviders = validated && selectedView === "overview"
    ? displayProviders.filter(isActiveCodex)
    : [];
  // Passive observers share the exact observation from the topbar or a manual
  // check. Listing connections must not start a native session read per card.
  const codexQueries = useQueries({
    queries: codexProviders.map(({ id }) => ({
      ...codexSessionObservationOptions(id, sessionVersion),
      enabled: false,
    })),
  });
  const checkingCodex = codexQueries.some((query) => query.isFetching);
  const codexById = new Map(codexProviders.map((provider, index) => [
    provider.id,
    {
      session: selectCodexSession(codexQueries[index]?.data, provider.codexSession),
      failed: healthError || codexQueries[index]?.isError === true,
    },
  ]));
  const activeAlerts = (healthResponse?.alerts ?? []).flatMap((alert) => {
    if (alert.providerId && displayProviders.some((provider) => provider.id === alert.providerId && !provider.isActive)) return [];
    const observation = alert.provider === "openai" && alert.providerId
      ? codexById.get(alert.providerId) : undefined;
    if (!observation || !alert.reason) return [alert];
    const state = codexConnectionState(observation.failed ? undefined : observation.session);
    if (state === "connected") return [];
    const reason = state === "disconnected" ? "agentic_session_required"
      : state === "unavailable" ? "agentic_adapter_unavailable" : "service_status_unknown";
    return [{
      ...alert,
      reason,
      actionType: state === "disconnected" ? "authenticate_agentic" : "check_status",
    } satisfies AiProviderAlert];
  });
  const connectionForAlert = (alert: AiProviderAlert) => {
    if (alert.providerId) return displayProviders.find((provider) => provider.id === alert.providerId);
    const matches = displayProviders.filter((provider) => provider.key.toLowerCase() === alert.provider.toLowerCase());
    return matches.length === 1 ? matches[0] : undefined;
  };

  const handleVerifyAll = async (alert?: AiProviderAlert) => {
    if (isBusy || checkingCodex) return;
    try {
      const connectionId = alert?.providerId;
      if (connectionId && codexById.has(connectionId)) {
        await queryClient.fetchQuery({
          ...codexSessionObservationOptions(connectionId, sessionVersion),
          staleTime: 0,
        });
      }
      await refetchHealth({ throwOnError: true });
      sileo.success({
        title: t(
          "ai_providers:notifications.verify_success",
          "Estado de proveedores de IA actualizado",
        ),
      });
    } catch (error) {
      notifyHttpError(error);
    }
  };

  return (
    <PageContainer>
      <QueryErrorAlert
        isError={providersError || healthError}
        isFetching={isBusy}
        onRetry={() => Promise.all([refetchProviders(), refetchHealth()])}
      />
      <HeaderPanel
        sx={{
          ...(selectedView !== "overview" && !isInitialLoading && {
            display: { xs: "none", sm: "grid" },
          }),
        }}
      >
        <HeaderTitleBox>
          <PageTitleContainer>
            <PageTitle id="ai-providers-title" tabIndex={-1}>
              {t("ai_providers:title", "Proveedores de IA")}
            </PageTitle>
            <SmartToyOutlinedIcon color="primary" />
          </PageTitleContainer>
          <PageSubtitle>
            {t(
              "ai_providers:subtitle",
              "Configuración de conexiones y modelos de Agentic y API key.",
            )}
          </PageSubtitle>
        </HeaderTitleBox>

        <HeaderActionsBox>
          <Box sx={{ width: "100%" }}>
            <SelectSingleInput
              options={viewOptions}
              value={viewOptions.some((option) => option.value === selectedView) ? selectedView : null}
              onChange={(val) => setSelectedView(val || "overview")}
              label={t("ai_providers:connection.title_selector")}
              hideLabel
              placeholder={t(
                "ai_providers:view_selector_placeholder",
                "Filtrar por proveedor...",
              )}
              clearable={false}
              disabled={isBusy}
              dataTestId="provider-view-select"
            />
          </Box>

          <HeaderButtonsRow>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<SyncOutlinedIcon />}
              onClick={() => void handleVerifyAll()}
              disabled={isBusy || checkingCodex}
              aria-busy={isFetchingHealth || checkingCodex}
            >
              {t("ai_providers:verify_all", "Verificar todos")}
            </Button>

            <Button
              variant="contained"
              color="primary"
              startIcon={<AddCircleOutlineOutlinedIcon />}
              onClick={() => { rememberLayerTrigger(); setIsAddModalOpen(true); }}
              disabled={isBusy}
            >
              {t("ai_providers:add_provider", "Añadir Proveedor")}
            </Button>
          </HeaderButtonsRow>
        </HeaderActionsBox>
      </HeaderPanel>

      {isInitialLoading ? (
        <ProvidersLoading />
      ) : selectedView !== "overview" ? (
        <ProviderDetail
          key={`${selectedView}:${initialMode ?? "default"}`}
          providerId={selectedView}
          initialMode={initialMode}
          onBack={() => setSelectedView("overview")}
          onConfigure={openConfigure}
        />
      ) : (
        <>
          {/* ALERT BANNERS */}
          <AlertBanner
            alerts={activeAlerts}
            disabled={isBusy || checkingCodex}
            onAuthenticateAgentic={(alert) => {
              if (alert.provider === "openai" && alert.providerId)
                setSelectedView(alert.providerId);
              else if (alert.provider === "gemini") {
                rememberLayerTrigger();
                setIsAgenticLoginModalOpen(true);
              }
            }}
            onCheckStatus={handleVerifyAll}
            canConfigure={(alert) => Boolean(connectionForAlert(alert))}
            onConfigure={(alert) => {
              const provider = connectionForAlert(alert);
              if (provider) openConfigure(provider);
            }}
            onManageQuotas={() => {
              sileo.info({
                title: t("ai_providers:connection.quotas_title"),
                description: t("ai_providers:connection.quotas_description"),
              });
            }}
          />

          {/* CARDS GRID */}
          <Box sx={{ position: "relative" }}>
            {isSoftLoading && (
              <LinearProgress
                sx={{
                  position: "absolute",
                  top: -8,
                  left: 0,
                  right: 0,
                  height: 2,
                  borderRadius: 1,
                }}
              />
            )}
            <CardsGrid>
              {displayProviders.length === 0 &&
                !providersError &&
                !healthError && (
                  <Typography color="text.secondary">
                    {t("ai_providers:connection.empty")}
                  </Typography>
                )}
              {displayProviders.map((prov) => (
                <ProviderCard
                  key={prov.id}
                  provider={codexById.has(prov.id)
                    ? { ...prov, codexSession: codexById.get(prov.id)?.session }
                    : prov}
                  codexObservationFailed={codexById.get(prov.id)?.failed}
                  disabled={isBusy}
                  totalProviders={totalProviders}
                  onGoToDetail={(p) => setSelectedView(p.id)}
                  onConfigure={openConfigure}
                  onViewModels={(p) => setSelectedView(p.id)}
                />
              ))}
            </CardsGrid>
          </Box>
        </>
      )}

      {/* MODALS */}
      <AddProviderModal
        totalProviders={totalProviders}
        open={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); restoreLayerTrigger(); }}
      />

      <ConfigureProviderModal
        open={Boolean(configureProvider)}
        provider={configureProvider}
        totalProviders={totalProviders}
        onClose={() => { setConfigureProvider(null); restoreLayerTrigger(); }}
      />

      {isAgenticLoginModalOpen && (
      <AgenticLoginModal onClose={() => { setIsAgenticLoginModalOpen(false); restoreLayerTrigger(); }} />
      )}
    </PageContainer>
  );
};

const AiProviders: FC = () => <EditorialThemeProvider><AiProvidersPage /></EditorialThemeProvider>;

export default AiProviders;
