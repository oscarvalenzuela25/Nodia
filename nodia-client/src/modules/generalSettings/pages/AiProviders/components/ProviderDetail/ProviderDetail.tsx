import VpnKeyOutlinedIcon from "@mui/icons-material/VpnKeyOutlined";
import ApiKeyManager from "../ApiKeyManager";
import {
  getHttpErrorMessage,
  notifyHttpError,
} from "../../../../../../config/httpFeedback";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { ConfirmDialog } from "../../../../../../components/ConfirmDialog/ConfirmDialog";
import type { FC } from "react";
import { useState, useMemo, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Typography,
  Button,
  Tooltip,
  CircularProgress,
  Chip,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  ToggleButton,
  ToggleButtonGroup,
  alpha,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import DocumentScannerOutlinedIcon from "@mui/icons-material/DocumentScannerOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import AlertBanner from "../AlertBanner";
import SyncModelsModal from "./components/SyncModelsModal";
import AgenticLoginModal from "../AgenticLoginModal";
import CodexSessionPanel from "../CodexSessionPanel";
import ProviderActivitySwitch from "../ProviderActivitySwitch";
import {
  useAiProviders,
  useAiProvidersHealth,
  useSupportedAiProviders,
  useUpdateAiProvider,
  useSyncAiProviderModels,
  useGeminiEngines,
  useSelectableModels,
} from "../../infrastructure/useServices";
import type { SupportedModelDef } from "../../infrastructure/types";
import { compareGeminiAgenticEfforts, geminiAgenticEffortTranslation, providerModelCards, modelCardContains, modelCardEffort, openAiApiReasoningPreferences } from "../../infrastructure/modelCards";
import {
  getObservedSessionStatus,
} from "../../infrastructure/observations";
import { useCodexSessionObservation } from "../../infrastructure/useCodexSessionObservation";
import { useGeminiAgenticDisconnect } from "../../infrastructure/useGeminiAgenticDisconnect";
import { codexConnectionState, codexDetailStatus, codexModelObservationEnabled, selectCodexSession } from "../../infrastructure/codexSessionState";
import type { ProviderDetailProps } from "./types";
import {
  DetailContainer,
  TopHeaderPanel,
  TopNavigationRow,
  BreadcrumbBox,
  BackLinkButton,
  BreadcrumbDivider,
  StatusPill,
  StatusDot,
  StyledTabs,
  StyledTab,
  EmptyModesBox,
  AgenticStatusCard,
  DetailPanel,
  PanelHeader,
  PanelTitle,
  PanelSubtitle,
  ModelsGrid,
  ModelCardPaper,
  ModelCardHeader,
  ModelBadge,
  ModelMetricsGrid,
  MetricColumn,
  MetricTitle,
  MetricVal,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
} from "./styles";

const ProviderDetail: FC<ProviderDetailProps> = ({
  providerId,
  initialMode,
  onBack,
  onConfigure,
}) => {
  const { t, i18n } = useTranslation(["ai_providers", "core"]);
  const isMobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const codexLoginRef = useRef<{ manage: () => void } | null>(null);
  const codexLoginIntent = useRef<string | null>(null);
  const geminiConnectRef = useRef<HTMLButtonElement>(null);
  const handledDisconnectFocus = useRef(false);
  const [agenticLoginOpen, setAgenticLoginOpen] = useState(false);

  // Queries
  const {
    data: providersResponse,
    isLoading: isLoadingProviders,
    isError: providersError,
    isFetching: isFetchingProviders,
    refetch: refetchProviders,
  } = useAiProviders({
    all: true,
  });
  const {
    data: healthResponse,
    isLoading: isLoadingHealth,
    isError: healthError,
    isFetching: isFetchingHealth,
    refetch: refetchHealth,
  } = useAiProvidersHealth();
  const { data: supportedProviders = [] } = useSupportedAiProviders();
  const currentDbProvider = useMemo(
    () => (providersResponse?.data ?? []).find((p) => p.id === providerId),
    [providersResponse?.data, providerId],
  );
  const currentHealthProvider = useMemo(
    () => (healthResponse?.providers ?? []).find((p) => p.id === providerId),
    [healthResponse?.providers, providerId],
  );
  const providerActivity = currentDbProvider?.is_active ?? currentHealthProvider?.isActive;
  const providerActive = providerActivity === true;
  const isDefaultProvider = providerActive && currentDbProvider?.is_default === true;
  const providerKey =
    currentDbProvider?.catalog?.key ??
    currentDbProvider?.key ??
    currentHealthProvider?.key ??
    "";
  const {
    data: geminiEnginesData,
    isError: enginesError,
    isFetching: isFetchingEngines,
  } = useGeminiEngines({
    enabled: providerActive && providerKey.toLowerCase() === "gemini",
  });
  const geminiDisconnect = useGeminiAgenticDisconnect(async () =>
    (await refetchHealth({ throwOnError: true })).data,
  );
  const geminiObservationUnknown = providerKey === "gemini" && (
    enginesError || geminiDisconnect.awaitingObservation || geminiDisconnect.needsCheck
  );

  const useAgentic = Boolean(
    currentDbProvider?.use_agentic !== undefined
      ? currentDbProvider.use_agentic
      : currentHealthProvider?.use_agentic !== undefined
        ? currentHealthProvider.use_agentic
        : currentDbProvider?.default_mode === "agentic",
  );

  const currentProviderAlerts = useMemo(
    () => (healthResponse?.alerts ?? []).filter(
      alert => alert.provider.toLowerCase() === providerKey.toLowerCase(),
    ),
    [healthResponse?.alerts, providerKey],
  );

  const useApiKey = currentDbProvider?.use_api_key === true;
  type ModeTabKey = "api_key" | "agentic";

  interface ModeTabItem {
    key: ModeTabKey;
    label: string;
    icon: React.ReactElement;
  }

  const availableTabs = useMemo(() => {
    const tabs: ModeTabItem[] = [];
    if (useApiKey)
      tabs.push({
        key: "api_key",
        label: t("ai_providers:connection.api"),
        icon: <VpnKeyOutlinedIcon fontSize="small" />,
      });
    if (useAgentic) {
      tabs.push({
        key: "agentic",
        label: t(
          "ai_providers:detail.tab_agentic",
          "Agentic",
        ),
        icon: <PsychologyOutlinedIcon fontSize="small" />,
      });
    }
    return tabs;
  }, [useApiKey, useAgentic, t]);

  const [selectedTab, setSelectedTab] = useState<ModeTabKey | null>(
    initialMode ?? null,
  );

  const activeTab = useMemo<ModeTabKey | "">(() => {
    if (selectedTab && availableTabs.some((tab) => tab.key === selectedTab)) {
      return selectedTab;
    }
    const defaultMode = currentDbProvider?.default_mode as
      ModeTabKey | undefined;
    if (defaultMode && availableTabs.some((tab) => tab.key === defaultMode)) {
      return defaultMode;
    }
    return availableTabs[0]?.key || "";
  }, [selectedTab, availableTabs, currentDbProvider?.default_mode]);

  const codexObservation = useCodexSessionObservation(
    providerId,
    providerActive && providerKey === "openai" && activeTab === "agentic" && Boolean(currentDbProvider),
  );
  const codexSession = selectCodexSession(codexObservation.data, currentHealthProvider?.codexSession);
  // The visible Codex panel owns live session feedback. Cached aggregate-health
  // alerts cannot turn its unknown/busy or verified auth into "disconnected".
  const visibleProviderAlerts = !providerActive ? [] : providerKey === "openai" && activeTab === "agentic"
    ? currentProviderAlerts.filter(alert => alert.providerId !== providerId || ![
      "service_status_unknown", "agentic_session_required", "agentic_adapter_unavailable",
    ].includes(alert.reason ?? ""))
    : currentProviderAlerts;

  const supportedDef = useMemo(() => {
    return supportedProviders.find(
      (sp) => sp.key.toLowerCase() === providerKey.toLowerCase(),
    );
  }, [supportedProviders, providerKey]);

  const providerName =
    currentDbProvider?.name ||
    currentHealthProvider?.name ||
    supportedDef?.name ||
    providerKey.charAt(0).toUpperCase() + providerKey.slice(1);

  // Mode-scoped fields (each mode has its own models and configuration)
  const providerFields = currentDbProvider?.fields;
  const modeFields = useMemo(() => {
    if (!activeTab || !providerFields) return {};
    const scoped = Boolean(
      providerFields.agentic ||
      providerFields.api_key,
    );
    return (
      (providerFields[activeTab] as Record<string, unknown>) ||
      (scoped ? {} : providerFields)
    );
  }, [providerFields, activeTab]);

  const {
    data: modelObservations,
    isError: modelsError,
    isLoading: modelsLoading,
    isFetching: modelsFetching,
    refetch: refetchModels,
  } = useSelectableModels(
    { provider_id: currentDbProvider?.id, mode: activeTab || undefined },
    { enabled: providerActive && Boolean(currentDbProvider?.id && activeTab) && (
      activeTab !== "agentic" || (
        !geminiObservationUnknown &&
        (providerKey !== "openai" || codexModelObservationEnabled(codexSession, codexObservation))
      )
    ) },
  );
  const availableModels: SupportedModelDef[] = useMemo(() => {
    const hasScoped = Boolean(
      providerFields?.agentic ||
      providerFields?.api_key,
    );
    const saved = Array.isArray(modeFields.available_models)
      ? modeFields.available_models
      : !hasScoped && Array.isArray(providerFields?.available_models)
        ? providerFields.available_models
        : [];
    const observation = modelObservations?.find(
      (entry) =>
        entry.providerId === currentDbProvider?.id &&
        entry.mode === activeTab &&
        entry.models_source === "provider",
    );
    return (saved as SupportedModelDef[]).map((model) => {
      const live = observation?.models.find((entry) => entry.id === model.id);
      return {
        id: model.id,
        name: model.name,
        displayName: model.displayName,
        description: live?.description ?? "",
        contextWindow: live?.contextWindow ?? undefined,
        capabilities: live?.capabilities ?? [],
        isRecommended: live?.isRecommended === true,
        inputModalities: live?.inputModalities,
        supportedReasoningEfforts: live?.supportedReasoningEfforts,
      };
    });
  }, [
    modeFields,
    providerFields,
    modelObservations,
    currentDbProvider?.id,
    activeTab,
  ]);

  // Active Model strictly scoped to active mode
  const activeDbModel = useMemo(() => {
    if (
      typeof modeFields?.selected_model === "string" &&
      modeFields.selected_model
    ) {
      return modeFields.selected_model;
    }
    const hasAnyModeScoped =
      Boolean(providerFields?.agentic) ||
      Boolean(providerFields?.api_key);
    if (
      !hasAnyModeScoped &&
      typeof providerFields?.selected_model === "string"
    ) {
      return providerFields.selected_model;
    }
    return "";
  }, [modeFields, providerFields]);

  const [tabModelOverride, setTabModelOverride] = useState<{
    tab: string;
    model: string | null;
  }>({
    tab: activeTab,
    model: null,
  });

  const localSelectedModel =
    tabModelOverride.tab === activeTab ? tabModelOverride.model : null;
  const setLocalSelectedModel = (model: string | null) => {
    setTabModelOverride({ tab: activeTab, model });
  };
  const selectedModel = localSelectedModel ?? activeDbModel;

  // Informative OCR focus model scoped to active mode
  const ocrFocusedModelId =
    (modeFields?.ocr_focus_model as string) ||
    (modeFields?.ocr_model as string) ||
    "";
  const [variantChoices, setVariantChoices] = useState<Record<string, string>>({});
  const cardScope = `${providerId}:${activeTab}`;
  const modelCards = useMemo(() => providerModelCards(
    availableModels, providerKey === "gemini" && activeTab === "agentic",
    { selectedModel, ocrModel: ocrFocusedModelId, thinkingLevel: modeFields.thinking_level,
      thinkingLevels: modeFields.thinking_levels as Record<string, unknown> | undefined },
  ).map(card => {
    // An unselected family's last human choice is presentation state. It never
    // changes the selected model or OCR pointer just to collapse catalog rows.
    const choice = !modelCardContains(card, selectedModel)
      ? card.variants.find(variant => variant.model.id === variantChoices[`${cardScope}:${card.key}`]) : undefined;
    return choice ? { ...card, model: choice.model } : card;
  }), [availableModels, providerKey, activeTab, selectedModel, ocrFocusedModelId,
    modeFields.thinking_level, modeFields.thinking_levels, cardScope, variantChoices]);
  const openAiApi = providerKey === "openai" && activeTab === "api_key";

  // Mutations
  const updateProviderMutation = useUpdateAiProvider();
  const syncModelsMutation = useSyncAiProviderModels();

  const isInitialLoading =
    !currentDbProvider && (isLoadingProviders || isLoadingHealth);
  const isSoftLoading =
    (isFetchingHealth || isFetchingProviders) && !isInitialLoading;
  const isBusy =
    isInitialLoading ||
    isFetchingHealth ||
    isFetchingProviders ||
    isFetchingEngines ||
    modelsLoading ||
    modelsFetching ||
    geminiDisconnect.isWorking ||
    codexObservation.isFetching ||
    updateProviderMutation.isPending ||
    syncModelsMutation.isPending;

  useEffect(() => {
    if (!geminiDisconnect.completed) handledDisconnectFocus.current = false;
    if (geminiDisconnect.completed && !isBusy && !handledDisconnectFocus.current && geminiConnectRef.current) {
      handledDisconnectFocus.current = true;
      geminiConnectRef.current.focus();
    }
  }, [geminiDisconnect.completed, isBusy]);

  useEffect(() => {
    if (codexLoginIntent.current !== providerId) {
      codexLoginIntent.current = null;
      return;
    }
    if (!isBusy && providerKey === "openai" && activeTab === "agentic" && codexLoginRef.current) {
      codexLoginIntent.current = null;
      codexLoginRef.current.manage();
    }
  }, [activeTab, providerId, providerKey, isBusy]);

  // Modals
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  // Actions
  const handleModelSelect = async (modelId: string) => {
    if (!currentDbProvider?.id || updateProviderMutation.isPending) return;
    setLocalSelectedModel(modelId);

    const modeKey = activeTab || currentDbProvider.default_mode || null;
    if (
      modeKey !== "agentic" &&
      modeKey !== "api_key"
    )
      return;
    const currentModeData =
      (currentDbProvider.fields?.[modeKey] as Record<string, unknown>) || {};
    const isDefaultMode = (currentDbProvider.default_mode || null) === modeKey;

    try {
      await updateProviderMutation.mutateAsync({
        id: currentDbProvider.id,
        data: {
          fields: {
            ...currentDbProvider.fields,
            [modeKey]: {
              ...currentModeData,
              selected_model: modelId,
            },
            ...(isDefaultMode ? { selected_model: modelId } : {}),
          },
        },
      });
      sileo.success({
        title: t(
          "ai_providers:detail.params_saved",
          "Modelo activo actualizado correctamente",
        ),
      });
      refetchProviders();
      refetchHealth();
    } catch (error) {
      setLocalSelectedModel(null);
      sileo.error({
        title: t("core:server_error_toast"),
        description: getHttpErrorMessage(error),
      });
    }
  };

  const handleOpenSyncModal = () => {
    if (!canSyncModels) return;
    setIsSyncModalOpen(true);
  };

  const handleToggleOcrFocus = async (modelId: string) => {
    if (!currentDbProvider?.id || updateProviderMutation.isPending) return;
    const newFocus = ocrFocusedModelId === modelId ? null : modelId;
    const modeKey = activeTab || currentDbProvider.default_mode || null;
    if (
      modeKey !== "agentic" &&
      modeKey !== "api_key"
    )
      return;
    const currentModeData =
      (currentDbProvider.fields?.[modeKey] as Record<string, unknown>) || {};
    const isDefaultMode = (currentDbProvider.default_mode || null) === modeKey;

    try {
      await updateProviderMutation.mutateAsync({
        id: currentDbProvider.id,
        data: {
          fields: {
            ...currentDbProvider.fields,
            [modeKey]: {
              ...currentModeData,
              ocr_focus_model: newFocus,
              ocr_model: newFocus,
            },
            ...(isDefaultMode
              ? { ocr_focus_model: newFocus, ocr_model: newFocus }
              : {}),
          },
        },
      });
      sileo.success({
        title: t(
          "ai_providers:detail.ocr_focus_saved",
          "Preferencia de foco OCR actualizada",
        ),
      });
      refetchProviders();
    } catch (error) {
      sileo.error({
        title: t("core:server_error_toast"),
        description: getHttpErrorMessage(error),
      });
    }
  };

  const handleSetModelThinkingLevel = async (
    modelId: string,
    level: string | null,
    selectVariant = false,
  ) => {
    if (
      !currentDbProvider?.id ||
      updateProviderMutation.isPending ||
      level === ""
    )
      return;
    const modeKey = activeTab || currentDbProvider.default_mode || null;
    if (
      modeKey !== "agentic" &&
      modeKey !== "api_key"
    )
      return;
    const currentModeData =
      (currentDbProvider.fields?.[modeKey] as Record<string, unknown>) || {};
    const currentLevels =
      (currentModeData.thinking_levels as Record<string, string>) || {};
    const isDefaultMode = (currentDbProvider.default_mode || null) === modeKey;

    try {
      await updateProviderMutation.mutateAsync({
        id: currentDbProvider.id,
        data: {
          fields: {
            ...currentDbProvider.fields,
            [modeKey]: {
              ...currentModeData,
              ...(selectVariant ? { selected_model: modelId } : {}),
              ...(modelId
                ? {
                    thinking_levels: {
                      ...currentLevels,
                      [modelId]: level,
                    },
                  }
                : {}),
              ...(!modelId || modelId === selectedModel || selectVariant
                ? { thinking_level: level }
                : {}),
            },
            ...(isDefaultMode && (modelId === selectedModel || selectVariant)
              ? { thinking_level: level, ...(selectVariant ? { selected_model: modelId } : {}) }
              : {}),
          },
        },
      });
      sileo.success({
        title: t(
          "ai_providers:detail.thinking_level_saved",
          "Nivel de razonamiento actualizado correctamente",
        ),
      });
      if (selectVariant) setLocalSelectedModel(modelId);
      refetchProviders();
      return true;
    } catch (error) {
      sileo.error({
        title: t("core:server_error_toast"),
        description: getHttpErrorMessage(error),
      });
      return false;
    }
  };

  const handleToggleModeDefault = async (mode: ModeTabKey) => {
    if (currentDbProvider?.id) {
      try {
        await updateProviderMutation.mutateAsync({
          id: currentDbProvider.id,
          data: { default_mode: mode },
        });
        sileo.success({
          title: t(
            "ai_providers:default_mode_saved",
            "Modo predeterminado actualizado",
          ),
        });
      } catch (err: unknown) {
        const error = err as { response?: { data?: { message?: string } } };
        sileo.error({
          title: t("core:server_error_toast"),
          description: error?.response?.data?.message,
        });
      }
    }
  };

  const handleVerify = async () => {
    try {
      if (providerActive && providerKey === "openai" && activeTab === "agentic") {
        // The session panel owns this query's error toast; never duplicate it.
        const observed = await codexObservation.refetch();
        if (observed.isError) return;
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

  const defaultChannel = currentDbProvider?.default_mode ?? currentHealthProvider?.mode;
  const statusType = activeTab === "agentic" && providerKey === "openai"
    ? codexDetailStatus(codexSession)
    : activeTab === "agentic" && geminiObservationUnknown
      ? "unverified"
    : activeTab !== defaultChannel && activeTab === "agentic"
      ? getObservedSessionStatus(geminiEnginesData?.agentic)
      : currentHealthProvider?.status || "unconfigured";
  const statusLabel =
    statusType === "healthy"
      ? t("ai_providers:detail.status_healthy", "Disponible")
      : statusType === "expired"
        ? t("ai_providers:detail.status_expired", "Requiere Iniciar Sesión")
        : statusType === "degraded"
          ? t("ai_providers:detail.status_degraded", "Degradado")
          : statusType === "unverified"
            ? t("ai_providers:detail.status_unverified")
            : t("ai_providers:detail.status_unconfigured", "Sin Configurar");

  const isAgenticSessionActive =
    providerKey === "openai"
      ? codexConnectionState(codexSession) === "connected"
      : !geminiObservationUnknown && geminiEnginesData?.agentic?.available === true &&
        geminiEnginesData.agentic.authenticated === true;
  const isAgenticStatusKnown =
    providerKey === "openai"
      ? ["connected", "disconnected"].includes(codexConnectionState(codexSession))
      : !geminiObservationUnknown && typeof geminiEnginesData?.agentic?.available === "boolean" &&
        typeof geminiEnginesData.agentic.authenticated === "boolean";
  const agenticStatusLabel = t(
    !isAgenticStatusKnown
      ? "ai_providers:detail.agentic_status_unknown_badge"
      : isAgenticSessionActive
        ? "ai_providers:detail.agentic_status_active_badge"
        : "ai_providers:detail.agentic_status_inactive_badge",
  );
  const isModeOperational =
    activeTab === "agentic"
        ? isAgenticSessionActive
        : activeTab === "api_key" &&
          (currentDbProvider?.api_keys?.some(
            (key) => key.is_active && key.is_selected,
          ) ??
            false);

  const canSyncModels =
    providerActive && Boolean(currentDbProvider?.id) && isModeOperational && !isBusy;

  const syncDisabledReason = useMemo(() => {
    if (!providerActive) return t("ai_providers:activity.sync_disabled");
    if (isModeOperational) return "";
    if (activeTab === "api_key") return t("ai_providers:api_keys.required");
    if (activeTab === "agentic") {
      return t(
        !isAgenticStatusKnown
          ? "ai_providers:detail.agentic_desc_unknown"
          : "ai_providers:detail.agentic_desc_inactive",
      );
    }
    return t(
      "ai_providers:detail.sync_disabled_generic",
      "El proveedor no se encuentra operativo para sincronizar modelos. Verifique el estado de conexión.",
    );
  }, [
    providerActive,
    isModeOperational,
    activeTab,
    isAgenticStatusKnown,
    t,
  ]);

  return (
    <DetailContainer>
      <QueryErrorAlert
        isError={providersError || healthError || enginesError || modelsError}
        isFetching={isBusy}
        onRetry={() =>
          Promise.all([refetchProviders(), refetchHealth(), refetchModels()])
        }
      />
      {/* UNIFIED TOP HEADER PANEL */}
      <TopHeaderPanel elevation={0}>
        <TopNavigationRow>
          <BreadcrumbBox>
            <BackLinkButton
              startIcon={<ArrowBackOutlinedIcon />}
              onClick={onBack}
            >
              {t(
                "ai_providers:detail.back_to_providers",
                "Volver a Proveedores",
              )}
            </BackLinkButton>
            <BreadcrumbDivider>|</BreadcrumbDivider>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t("ai_providers:detail.provider")}:
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, overflowWrap: "anywhere" }}>
              {providerActive && activeTab !== "api_key" && <StatusDot
                color={
                  statusType === "healthy"
                    ? "#10b981"
                    : statusType === "expired"
                      ? "#f59e0b"
                      : "#64748b"
                }
              />}
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {providerName}
              </Typography>
              {providerActivity !== undefined && (
                <ProviderActivitySwitch
                  providerName={providerName}
                  active={providerActive}
                  disabled={isBusy}
                  onChange={(active) => updateProviderMutation.mutateAsync({ id: providerId, data: { is_active: active } })}
                />
              )}
              {isDefaultProvider && (
                <Chip
                  size="small"
                  label={t(
                    "ai_providers:detail.default_badge",
                    "Predeterminado",
                  )}
                  color="primary"
                  variant="filled"
                  sx={{
                    height: 20,
                    fontSize: "0.6875rem",
                    fontWeight: 700,
                    borderRadius: 1,
                  }}
                />
              )}
            </Box>
            {providerActive && activeTab === "agentic" && (
              <StatusPill statusType={statusType}>{statusLabel}</StatusPill>
            )}
          </BreadcrumbBox>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            {Boolean((providersResponse?.data?.length ?? 0) > 1) && (
              <SwitchWrapper
                sx={{ py: 0.5, px: 1.5, minWidth: { xs: 0, sm: 240 } }}
              >
                <StyledFormControlLabel
                  control={
                    <StyledSwitch
                      checked={isDefaultProvider}
                      onChange={async (e) => {
                        if (isBusy || !providerActive) return;
                        if (isDefaultProvider) {
                          sileo.info({
                            title: t("ai_providers:already_default_notice"),
                          });
                          return;
                        }
                        if (e.target.checked && currentDbProvider?.id) {
                          try {
                            await updateProviderMutation.mutateAsync({
                              id: currentDbProvider.id,
                              data: { is_default: true },
                            });
                            sileo.success({
                              title: t(
                                "ai_providers:default_provider_saved",
                                "Proveedor predeterminado actualizado",
                              ),
                            });
                          } catch (error) {
                            notifyHttpError(error);
                          }
                        }
                      }}
                      disabled={isBusy || !providerActive}
                      data-testid="detail-default-provider-switch"
                    />
                  }
                  label={t(
                    "ai_providers:set_default_provider",
                    "Proveedor Predeterminado",
                  )}
                  labelPlacement="start"
                />
              </SwitchWrapper>
            )}

            <Button
              variant="contained"
              size="small"
              startIcon={
                isFetchingHealth ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <SyncOutlinedIcon fontSize="small" />
                )
              }
              onClick={handleVerify}
              disabled={isBusy}
              sx={{ textTransform: "none", fontWeight: 600, borderRadius: 2 }}
            >
              {t("ai_providers:detail.verify_state", "Verificar estado")}
            </Button>
            {currentHealthProvider && onConfigure && (
              <Button
                variant="contained"
                size="small"
                color="primary"
                startIcon={<SettingsOutlinedIcon fontSize="small" />}
                onClick={() => onConfigure(currentHealthProvider)}
                disabled={isBusy}
                sx={{ textTransform: "none", fontWeight: 600, borderRadius: 2 }}
              >
                {t("ai_providers:detail.configure_provider", "Configurar")}
              </Button>
            )}
          </Box>
        </TopNavigationRow>

        {availableTabs.length > 0 && (
          <StyledTabs
            value={activeTab ? activeTab : false}
            onChange={(_, newValue: ModeTabKey) => setSelectedTab(newValue)}
            orientation={isMobile ? "vertical" : "horizontal"}
            variant="scrollable"
            scrollButtons="auto"
          >
            {availableTabs.map((tab) => {
              const isModeDefault =
                tab.key ===
                (currentDbProvider?.default_mode || availableTabs[0]?.key);
              return (
                <StyledTab
                  key={tab.key}
                  value={tab.key}
                  disabled={isBusy}
                  label={
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <span>{tab.label}</span>
                      {isModeDefault && (
                        <Chip
                          size="small"
                          label={t(
                            "ai_providers:detail.default_badge",
                            "Predeterminado",
                          )}
                          color="primary"
                          variant="filled"
                          sx={{
                            height: 18,
                            fontSize: "0.625rem",
                            fontWeight: 700,
                            borderRadius: 1,
                          }}
                        />
                      )}
                    </Box>
                  }
                  icon={tab.icon}
                  iconPosition="start"
                />
              );
            })}
          </StyledTabs>
        )}
      </TopHeaderPanel>

      {visibleProviderAlerts.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <AlertBanner
            alerts={visibleProviderAlerts}
            disabled={isBusy}
            onAuthenticateAgentic={
              providerKey === "openai"
                ? () => {
                    if (activeTab === "agentic") codexLoginRef.current?.manage();
                    else {
                      codexLoginIntent.current = providerId;
                      setSelectedTab("agentic");
                    }
                  }
                : providerKey === "gemini" && !geminiDisconnect.needsCheck
                  ? () => setAgenticLoginOpen(true)
                  : undefined
            }
            onCheckStatus={handleVerify}
              onConfigure={() => {
              if (onConfigure && currentHealthProvider) {
                onConfigure(currentHealthProvider);
              }
            }}
            onManageQuotas={() => {
              sileo.info({
                title: t("ai_providers:connection.quotas_title"),
                description: t("ai_providers:connection.quotas_description"),
              });
            }}
          />
        </Box>
      )}

      {isSoftLoading && <LinearProgress sx={{ height: 2, borderRadius: 1 }} />}

      {availableTabs.length === 0 ? (
        <DetailPanel>
          <EmptyModesBox>
            <InfoOutlinedIcon
              sx={{ fontSize: 48, color: "text.secondary", opacity: 0.7 }}
            />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {t(
                "ai_providers:detail.no_active_modes_title",
                "Sin modos de conexión activados",
              )}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: 520 }}
            >
              {t(
                "ai_providers:detail.no_active_modes_desc",
                "Active un modo Agentic o API key para gestionar los modelos y la sesión de esta conexión.",
              )}
            </Typography>
            {currentHealthProvider && onConfigure && (
              <Button
                variant="contained"
                color="primary"
                startIcon={<SettingsOutlinedIcon fontSize="small" />}
                onClick={() => onConfigure(currentHealthProvider)}
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: 2,
                  mt: 1,
                }}
              >
                {t(
                  "ai_providers:detail.configure_modes_button",
                  "Configurar Modos de Conexión",
                )}
              </Button>
            )}
          </EmptyModesBox>
        </DetailPanel>
      ) : (
        <>
          {/* PANEL 1: PRODUCTION MODELS & AI PIPELINES */}
          <DetailPanel>
            <PanelHeader
              sx={{ flexDirection: "column", alignItems: "stretch", gap: 1.5 }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  gap: 2,
                  flexWrap: "wrap",
                }}
              >
                <PanelTitle>
                  {t("ai_providers:detail.models_title", "Modelos")} (
                  {providerName})
                </PanelTitle>
                {availableTabs.length > 1 && activeTab && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={currentDbProvider?.default_mode === activeTab}
                        onChange={(e) => {
                          if (e.target.checked) {
                            handleToggleModeDefault(activeTab);
                          }
                        }}
                        disabled={
                          isBusy ||
                          currentDbProvider?.default_mode === activeTab
                        }
                        data-testid="default-mode-checkbox"
                        size="small"
                        color="primary"
                        sx={{
                          p: 0.5,
                          "&.Mui-disabled": {
                            color:
                              currentDbProvider?.default_mode === activeTab
                                ? "primary.main"
                                : undefined,
                            opacity:
                              currentDbProvider?.default_mode === activeTab
                                ? 0.9
                                : 0.4,
                          },
                        }}
                      />
                    }
                    label={t(
                      "ai_providers:detail.default_mode_title",
                      "Modo Predeterminado",
                    )}
                    sx={{
                      m: 0,
                      userSelect: "none",
                      "& .MuiFormControlLabel-label": {
                        fontSize: "0.875rem",
                        fontWeight: 600,
                        color:
                          currentDbProvider?.default_mode === activeTab
                            ? "text.primary"
                            : "text.secondary",
                      },
                    }}
                  />
                )}
              </Box>

              <Box
                sx={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  width: "100%",
                  gap: 2,
                  flexWrap: "wrap",
                }}
              >
                <PanelSubtitle sx={{ maxWidth: 760 }}>
                  {t(
                    "ai_providers:detail.models_subtitle",
                    "Configuración y asignación de arquitecturas de modelos generativos según carga de trabajo, costo operativo y contexto multimodal.",
                  )}
                </PanelSubtitle>
                <Box
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 1,
                    flexShrink: 0,
                    width: { xs: "100%", sm: "auto" },
                    "& > span:last-child": {
                      width: { xs: "100%", sm: "auto" },
                    },
                  }}
                >
                  {!isModeOperational && (
                    <Tooltip title={syncDisabledReason} arrow placement="top">
                      <Box
                        component="span"
                        data-testid="sync-models-disabled-info-icon"
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          color: "warning.main",
                          cursor: "help",
                        }}
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 20 }} />
                      </Box>
                    </Tooltip>
                  )}
                  <Tooltip title={!isModeOperational ? syncDisabledReason : ""}>
                    <span>
                      <Button
                        variant="contained"
                        color="primary"
                        size="small"
                        startIcon={<SyncOutlinedIcon fontSize="small" />}
                        onClick={handleOpenSyncModal}
                        disabled={!canSyncModels}
                        sx={{
                          borderRadius: 2,
                          textTransform: "none",
                          fontWeight: 600,
                        }}
                      >
                        {t(
                          "ai_providers:detail.sync_models_button",
                          "Actualizar modelos",
                        )}
                      </Button>
                    </span>
                  </Tooltip>
                </Box>
              </Box>
            </PanelHeader>

            {/* MODELS GRID */}
            <Skeleton loading={isInitialLoading}>
              {availableModels.length === 0 ? (
                <Box
                  sx={(theme) => ({
                    p: { xs: 2, sm: 4 },
                    textAlign: "center",
                    borderRadius: 3,
                    border: `1px dashed ${theme.palette.divider}`,
                    backgroundColor:
                      theme.palette.mode === "dark"
                        ? alpha("#ffffff", 0.02)
                        : alpha("#000000", 0.01),
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 1.5,
                    my: 2,
                  })}
                >
                  <PsychologyOutlinedIcon
                    sx={{ fontSize: 44, color: "text.secondary", opacity: 0.7 }}
                  />
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {t(
                      "ai_providers:detail.empty_models_title",
                      "Sin modelos asignados",
                    )}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ maxWidth: 480 }}
                  >
                    {t(
                      "ai_providers:detail.empty_models_desc",
                      "Este proveedor aún no tiene modelos cargados. Haz clic en 'Actualizar modelos' para consultar y sincronizar los modelos disponibles directamente desde la API del proveedor.",
                    )}
                  </Typography>
                  {!isModeOperational && (
                    <Alert
                      severity="warning"
                      icon={<InfoOutlinedIcon />}
                      data-testid="sync-models-unoperational-alert"
                      sx={{
                        maxWidth: 520,
                        borderRadius: 2,
                        textAlign: "left",
                        mt: 1,
                      }}
                    >
                      {syncDisabledReason}
                    </Alert>
                  )}
                  <Box
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 1,
                      mt: 1,
                    }}
                  >
                    {!isModeOperational && (
                      <Tooltip title={syncDisabledReason} arrow placement="top">
                        <Box
                          component="span"
                          data-testid="sync-models-empty-disabled-info-icon"
                          sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            color: "warning.main",
                            cursor: "help",
                          }}
                        >
                          <InfoOutlinedIcon sx={{ fontSize: 20 }} />
                        </Box>
                      </Tooltip>
                    )}
                    <Tooltip
                      title={!isModeOperational ? syncDisabledReason : ""}
                    >
                      <span>
                        <Button
                          variant="contained"
                          size="small"
                          startIcon={<SyncOutlinedIcon fontSize="small" />}
                          onClick={handleOpenSyncModal}
                          disabled={!canSyncModels}
                          sx={{
                            borderRadius: 2,
                            textTransform: "none",
                            fontWeight: 600,
                          }}
                        >
                          {t(
                            "ai_providers:detail.sync_models_button",
                            "Actualizar modelos",
                          )}
                        </Button>
                      </span>
                    </Tooltip>
                  </Box>
                </Box>
              ) : (
                <ModelsGrid>
                  {modelCards.map((card) => {
                    const model = card.model;
                    const isSelected = modelCardContains(card, selectedModel);
                    const codexModel =
                      providerKey === "openai" &&
                      activeTab === "agentic";
                    const levels =
                      (modeFields.thinking_levels as Record<string, unknown>) ??
                      {};
                    const savedThinkingLevel = card.variants.length
                      ? card.preferenceConflicts.some(conflict => conflict.modelId === model.id)
                        ? null : card.variants.find(variant => variant.model.id === model.id)?.effort
                      : codexModel && Object.hasOwn(levels, model.id)
                        ? levels[model.id]
                        : (levels[model.id] ??
                          (isSelected ? modeFields.thinking_level : undefined));
                    const isOcrFocused = modelCardContains(card, ocrFocusedModelId);
                    const badgeAbbr = model.id.toLowerCase().includes("ocr")
                      ? "OCR"
                      : model.id.toLowerCase().includes("pro")
                        ? "PRO"
                        : model.id.toLowerCase().includes("flash")
                          ? "FL"
                          : model.id
                              .replace(/[^a-zA-Z0-9]/g, "")
                              .slice(0, 3)
                              .toUpperCase();

                    const contextText =
                      typeof model.contextWindow === "number" &&
                      model.contextWindow > 0
                        ? t("ai_providers:detail.context_tokens", {
                            tokens: model.contextWindow.toLocaleString(
                              i18n.language,
                            ),
                          })
                        : null;
                    const capabilities = model.capabilities ?? [];

                    return (
                      <ModelCardPaper key={card.key} selected={isSelected}>
                        <ModelCardHeader>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: 1.5,
                            }}
                          >
                            <ModelBadge>{badgeAbbr}</ModelBadge>
                            <Box>
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 1,
                                  minWidth: 0,
                                }}
                              >
                                <Typography
                                  variant="subtitle2"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {card.label}
                                </Typography>
                                <StatusDot
                                  color={isSelected ? "#10b981" : "#64748b"}
                                />
                              </Box>
                              <Typography
                                variant="caption"
                                sx={{
                                  fontFamily: "monospace",
                                  color: "text.secondary",
                                  display: "block",
                                }}
                              >
                                {model.id}
                              </Typography>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {t(
                                  "ai_providers:detail.saved_model_configuration",
                                )}
                              </Typography>
                            </Box>
                          </Box>

                          <FormControlLabel
                            control={
                              <StyledSwitch
                                checked={isSelected}
                                onChange={() => handleModelSelect(model.id)}
                                disabled={isBusy}
                                size="small"
                              />
                            }
                            label={t(
                              "ai_providers:detail.default_badge",
                              "Predeterminado",
                            )}
                            labelPlacement="start"
                            sx={{
                              m: 0,
                              gap: 0.75,
                              userSelect: "none",
                              flexShrink: 0,
                              "& .MuiFormControlLabel-label": {
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                color: isSelected
                                  ? "text.primary"
                                  : "text.secondary",
                              },
                            }}
                          />
                        </ModelCardHeader>

                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ lineHeight: 1.5, fontSize: "0.8125rem" }}
                        >
                          {model.description}
                        </Typography>

                        {(contextText || capabilities.length > 0) && (
                          <ModelMetricsGrid>
                            {contextText && (
                              <MetricColumn>
                                <MetricTitle>
                                  {t("ai_providers:detail.context_window")}
                                </MetricTitle>
                                <MetricVal>{contextText}</MetricVal>
                              </MetricColumn>
                            )}
                            {capabilities.length > 0 && (
                              <MetricColumn>
                                <MetricTitle>
                                  {t("ai_providers:detail.capacity_multimodal")}
                                </MetricTitle>
                                <MetricVal>{capabilities.join(", ")}</MetricVal>
                              </MetricColumn>
                            )}
                          </ModelMetricsGrid>
                        )}

                        {/* INFORMATIVE OCR FOCUS SWITCH */}
                        <Box
                          sx={(theme) => ({
                            display: "flex",
                            justifyContent: "space-between",
                            flexDirection: { xs: "column", sm: "row" },
                            alignItems: { xs: "stretch", sm: "center" },
                            gap: 1,
                            pt: 1.5,
                            borderTop: `1px dashed ${theme.palette.divider}`,
                          })}
                        >
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 0.75,
                            }}
                          >
                            <DocumentScannerOutlinedIcon
                              sx={{
                                fontSize: 18,
                                color: isOcrFocused
                                  ? "info.main"
                                  : "text.secondary",
                              }}
                            />
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 600,
                                color: isOcrFocused
                                  ? "info.main"
                                  : "text.secondary",
                              }}
                            >
                              {t(
                                "ai_providers:detail.ocr_focus_tag",
                                "Foco OCR (Informativo)",
                              )}
                            </Typography>
                            <Tooltip
                              title={t(
                                "ai_providers:detail.ocr_focus_desc",
                                "Marca este modelo como recomendado para tareas de OCR. Nota: La inferencia se ejecutará con el modelo seleccionado actualmente.",
                              )}
                            >
                              <InfoOutlinedIcon
                                sx={{
                                  fontSize: 15,
                                  color: "text.disabled",
                                  cursor: "pointer",
                                }}
                              />
                            </Tooltip>
                          </Box>

                          <FormControlLabel
                            control={
                              <StyledSwitch
                                checked={isOcrFocused}
                                onChange={() => handleToggleOcrFocus(isOcrFocused ? ocrFocusedModelId : model.id)}
                                disabled={isBusy}
                                size="small"
                              />
                            }
                            label={t(
                              "ai_providers:detail.default_badge",
                              "Predeterminado",
                            )}
                            labelPlacement="start"
                            sx={{
                              m: 0,
                              gap: 0.75,
                              userSelect: "none",
                              flexShrink: 0,
                              "& .MuiFormControlLabel-label": {
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                color: isOcrFocused
                                  ? "text.primary"
                                  : "text.secondary",
                              },
                            }}
                          />
                        </Box>

                        {isOcrFocused && card.variants.length > 0 && ocrFocusedModelId !== model.id && (
                          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                            {t("ai_providers:detail.ocr_focus_variant", { model: ocrFocusedModelId })}
                          </Typography>
                        )}

                        {card.preferenceConflicts.map(conflict => (
                          <Alert key={conflict.modelId} severity="warning">
                            {t("ai_providers:detail.variant_preference_conflict", {
                              model: conflict.modelId,
                              effort: typeof conflict.savedPreference === "string" ? conflict.savedPreference
                                : t("ai_providers:detail.invalid_saved_preference"),
                            })}
                          </Alert>
                        ))}

                        {/* API and Agentic reasoning preference per model */}
                        {(activeTab === "agentic" ||
                          activeTab === "api_key") && (
                          <Box
                            sx={(theme) => ({
                              display: "flex",
                              justifyContent: "space-between",
                              flexDirection: "column",
                              alignItems: "stretch",
                              gap: 1,
                              pt: 1.5,
                              mt: 1.5,
                              borderTop: `1px dashed ${theme.palette.divider}`,
                            })}
                          >
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 0.75,
                                minWidth: 0,
                                flexWrap: "wrap",
                              }}
                            >
                              <PsychologyOutlinedIcon
                                sx={{
                                  fontSize: 18,
                                  color: "primary.main",
                                }}
                              />
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 600,
                                  color: "text.primary",
                                }}
                              >
                                {t(
                                  "ai_providers:detail.reasoning_level_label",
                                  "Razonamiento",
                                )}
                              </Typography>
                              <Tooltip
                                title={t(
                                  providerKey === "openai" &&
                                    activeTab === "agentic"
                                    ? "ai_providers:codex.reasoning_desc"
                                    : "ai_providers:detail.reasoning_level_desc",
                                )}
                              >
                                <InfoOutlinedIcon
                                  sx={{
                                    fontSize: 15,
                                    color: "text.disabled",
                                    cursor: "pointer",
                                  }}
                                />
                              </Tooltip>
                            </Box>

                            <ToggleButtonGroup
                              size="small"
                              exclusive
                              aria-label={t("ai_providers:detail.reasoning_model_label", { model: card.label })}
                              value={savedThinkingLevel ?? null}
                              onChange={async (_, val) => {
                                if (typeof val !== "string") return;
                                if (card.variants.length) {
                                  const variant = modelCardEffort(card, val);
                                  if (variant && await handleSetModelThinkingLevel(variant.model.id, val, isSelected)) {
                                    setVariantChoices(current => ({ ...current, [`${cardScope}:${card.key}`]: variant.model.id }));
                                  }
                                } else {
                                  await handleSetModelThinkingLevel(model.id, val);
                                }
                              }}
                              disabled={isBusy}
                              sx={{
                                minHeight: 44,
                                width: "100%",
                                flexWrap: "wrap",
                                gap: 0.5,
                                "& .MuiToggleButtonGroup-grouped": {
                                  margin: 0, border: "1px solid", borderColor: "divider", borderRadius: 1,
                                },
                                "& > span": { display: "inline-flex", flex: "1 0 auto" },
                                "& .MuiToggleButton-root": {
                                  flex: "1 0 auto",
                                  minWidth: 44,
                                  minHeight: 44,
                                  whiteSpace: "nowrap",
                                  px: 1,
                                  py: 0.25,
                                  fontSize: "0.6875rem",
                                  fontWeight: 600,
                                  textTransform: "capitalize",
                                  lineHeight: 1.2,
                                },
                              }}
                            >
                              {(card.variants.length
                                ? card.variants.map(variant => variant.effort).sort(compareGeminiAgenticEfforts)
                                : providerKey === "openai" &&
                              activeTab === "agentic"
                                ? (model.supportedReasoningEfforts ?? [])
                                : openAiApi ? openAiApiReasoningPreferences : ["low", "medium", "high"]
                              ).map((level) => (
                                <ToggleButton
                                  key={level}
                                  value={level}
                                  data-testid={`thinking-level-${level}-${model.id}`}
                                >
                                  {t(card.variants.length ? geminiAgenticEffortTranslation(level) : `ai_providers:detail.level_${level}`, {
                                    defaultValue: level,
                                  })}
                                </ToggleButton>
                              ))}
                              {openAiApi && (
                                <Tooltip title={t("ai_providers:detail.api_effort_unsupported")}>
                                  <Box component="span" tabIndex={0}>
                                    <ToggleButton value="ultra" disabled sx={{ width: "100%" }}>
                                      {t("ai_providers:detail.level_ultra")}
                                    </ToggleButton>
                                  </Box>
                                </Tooltip>
                              )}
                            </ToggleButtonGroup>
                          </Box>
                        )}
                        {codexModel &&
                          typeof savedThinkingLevel === "string" &&
                          !model.supportedReasoningEfforts?.includes(
                            savedThinkingLevel,
                          ) && (
                            <Alert
                              severity={
                                model.supportedReasoningEfforts
                                  ? "warning"
                                  : "info"
                              }
                              action={
                                <Button
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleSetModelThinkingLevel(model.id, null)
                                  }
                                >
                                  {t("ai_providers:codex.clear_effort")}
                                </Button>
                              }
                            >
                              {t(
                                model.supportedReasoningEfforts
                                  ? "ai_providers:codex.effort_unavailable"
                                  : "ai_providers:codex.effort_unverified",
                                { effort: savedThinkingLevel },
                              )}
                            </Alert>
                          )}
                      </ModelCardPaper>
                    );
                  })}
                </ModelsGrid>
              )}
            </Skeleton>

            {/* Mode-scoped reasoning preferences */}
            {(activeTab === "api_key" ||
              (activeTab === "agentic" &&
                providerKey !== "openai")) &&
              (providerKey !== "gemini" || availableModels.length > 0) && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  {t(
                    activeTab === "api_key"
                      ? "ai_providers:detail.api_reasoning_preference"
                      : "ai_providers:detail.agentic_reasoning_preference",
                  )}
                </Typography>
                {!availableModels.length && (
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    aria-label={t("ai_providers:detail.reasoning_level_label")}
                    value={modeFields.thinking_level ?? null}
                    disabled={isBusy}
                    onChange={(
                      _event,
                      level: string | null,
                    ) => {
                      if (level) void handleSetModelThinkingLevel("", level);
                    }}
                  >
                    {(openAiApi ? openAiApiReasoningPreferences : ["low", "medium", "high"]).map((level) => (
                      <ToggleButton key={level} value={level}>
                        {t(`ai_providers:detail.level_${level}`)}
                      </ToggleButton>
                    ))}
                    {openAiApi && (
                      <Tooltip title={t("ai_providers:detail.api_effort_unsupported")}>
                        <span tabIndex={0}>
                          <ToggleButton value="ultra" disabled>{t("ai_providers:detail.level_ultra")}</ToggleButton>
                        </span>
                      </Tooltip>
                    )}
                  </ToggleButtonGroup>
                )}
              </Box>
            )}

          </DetailPanel>

          {/* SUBPANEL: API KEY */}
          {activeTab === "api_key" && currentDbProvider && (
            <DetailPanel>
              <ApiKeyManager
                key={currentDbProvider.id}
                providerId={currentDbProvider.id}
                disabled={isBusy}
              />
            </DetailPanel>
          )}
          {providerActive && activeTab === "agentic" && providerKey !== "openai" && (
            <DetailPanel>
              <PanelHeader>
                <Box>
                  <PanelTitle>
                    <PsychologyOutlinedIcon color="primary" />
                    {t("ai_providers:detail.agentic_environment_title")}
                  </PanelTitle>
                  <PanelSubtitle>
                    {t("ai_providers:detail.agentic_environment_subtitle")}
                  </PanelSubtitle>
                </Box>
                {providerKey === "gemini" && (
                  <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", width: { xs: "100%", sm: "auto" } }}>
                    <Button
                      ref={geminiConnectRef}
                      variant="contained"
                      disabled={isBusy || geminiDisconnect.needsCheck}
                      onClick={() => setAgenticLoginOpen(true)}
                      sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                    >
                      {t("ai_providers:agentic_login.manage")}
                    </Button>
                    {(isAgenticSessionActive || geminiDisconnect.needsCheck) && (
                      <Button
                        variant={geminiDisconnect.needsCheck ? "outlined" : "contained"}
                        color={geminiDisconnect.needsCheck ? "primary" : "error"}
                        disabled={isBusy}
                        onClick={geminiDisconnect.show}
                        sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                      >
                        {t(geminiDisconnect.needsCheck
                          ? "ai_providers:agentic_login.disconnect_check"
                          : "ai_providers:agentic_login.disconnect")}
                      </Button>
                    )}
                  </Box>
                )}
              </PanelHeader>

              <AgenticStatusCard elevation={0}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <StatusDot
                      color={isAgenticSessionActive ? "#10b981" : "#64748b"}
                    />
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {agenticStatusLabel}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {t("ai_providers:engine_selection.agentic_title")}
                      </Typography>
                    </Box>
                  </Box>

                  <Chip
                    size="small"
                    label={agenticStatusLabel}
                    color={isAgenticSessionActive ? "success" : "default"}
                    sx={{ fontWeight: 700, fontSize: "0.75rem" }}
                  />
                </Box>

                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.6 }}
                >
                  {t(
                    !isAgenticStatusKnown
                      ? "ai_providers:detail.agentic_desc_unknown"
                      : isAgenticSessionActive
                        ? "ai_providers:detail.agentic_desc_active"
                        : "ai_providers:detail.agentic_desc_inactive",
                  )}
                </Typography>

                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    mt: 0.5,
                  }}
                >
                  <ShieldOutlinedIcon
                    sx={{ fontSize: 16, color: "primary.main" }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {t("ai_providers:engine_selection.agentic_desc")}
                  </Typography>
                </Box>
              </AgenticStatusCard>
            </DetailPanel>
          )}
        </>
      )}

      {providerActive && providerKey === "openai" && activeTab === "agentic" && currentDbProvider && (
        <CodexSessionPanel
          ref={codexLoginRef}
          key={providerId}
          providerId={providerId}
          session={codexSession}
          disabled={isBusy}
        />
      )}
      {/* MODAL: SYNC MODELS */}
      {agenticLoginOpen && providerKey === "gemini" && (
        <AgenticLoginModal
          key={providerId}
          onClose={() => setAgenticLoginOpen(false)}
        />
      )}
      {providerKey === "gemini" && activeTab === "agentic" && geminiDisconnect.open && (
        <ConfirmDialog
          open={geminiDisconnect.open}
          onClose={geminiDisconnect.cancel}
          onConfirm={geminiDisconnect.confirm}
          title={t("ai_providers:agentic_login.disconnect")}
          message={t("ai_providers:agentic_login.disconnect_confirm")}
          isLoading={geminiDisconnect.isWorking}
          confirmDisabled={!isAgenticSessionActive || isBusy}
          additionalActions={geminiDisconnect.needsCheck && (
            <Button onClick={geminiDisconnect.check} disabled={geminiDisconnect.isWorking || isFetchingHealth}>
              {t("ai_providers:agentic_login.disconnect_check")}
            </Button>
          )}
        >
          {geminiDisconnect.error && <Alert severity="error" sx={{ mt: 2 }}>{geminiDisconnect.error}</Alert>}
          {geminiDisconnect.needsCheck && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {t("ai_providers:agentic_login.disconnect_check_help")}
            </Typography>
          )}
        </ConfirmDialog>
      )}
      {currentDbProvider && (
        <SyncModelsModal
          open={isSyncModalOpen}
          provider={currentDbProvider}
          mode={activeTab}
          isOperational={isModeOperational}
          onClose={() => setIsSyncModalOpen(false)}
          onSuccess={() => {
            refetchProviders();
            refetchHealth();
          }}
        />
      )}
    </DetailContainer>
  );
};

export default ProviderDetail;
