import { getObservedSessionStatus } from "../../infrastructure/observations";
import { codexConnectionState } from "../../infrastructure/codexSessionState";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { Button, Typography, Box, Chip } from "@mui/material";
import { sileo } from "sileo";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import KeyOutlinedIcon from "@mui/icons-material/KeyOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import type { AiProviderHealthItem } from "../../infrastructure/types";
import { useGeminiEngines, useUpdateAiProvider } from "../../infrastructure/useServices";
import {
  CardContainer,
  CardHeader,
  ProviderInfo,
  IconBox,
  TitleBox,
  ProviderName,
  TagRow,
  SubtitleTag,
  StatusPill,
  ModeStatus,
  MetricsGrid,
  MetricBlock,
  MetricLabel,
  MetricValue,
  FeatureSection,
  CodeBadge,
  CardActionsRow,
  SecondaryActionsGroup,
  ModesPanelsRow,
  ModePanelCard,
  ModePanelHeader,
  ModePanelBody,
  SwitchWrapper,
  StyledFormControlLabel,
  StyledSwitch,
} from "./styles";

interface ProviderCardProps {
  provider: AiProviderHealthItem;
  codexObservationFailed?: boolean;
  totalProviders?: number;
  onViewModels?: (provider: AiProviderHealthItem) => void;
  onConfigure?: (provider: AiProviderHealthItem) => void;
  onGoToDetail?: (provider: AiProviderHealthItem) => void;
}

const ProviderCard: FC<ProviderCardProps> = ({
  provider,
  codexObservationFailed = false,
  totalProviders,
  onViewModels,
  onConfigure,
  onGoToDetail,
}) => {
  const { t, i18n } = useTranslation(["ai_providers", "core"]);

  const isGemini = provider.key.toLowerCase().includes("gemini");
  const isMistral = provider.key.toLowerCase().includes("mistral");

  const { data: geminiEnginesData } = useGeminiEngines({
    enabled: isGemini,
  });

  // Provider Icon
  const renderProviderIcon = () => {
    if (isGemini) {
      return <AutoAwesomeOutlinedIcon sx={{ fontSize: 28 }} />;
    }
    if (isMistral) {
      return <HubOutlinedIcon sx={{ fontSize: 28 }} />;
    }
    return <SmartToyOutlinedIcon sx={{ fontSize: 28 }} />;
  };

  const updateProviderMutation = useUpdateAiProvider();
  const isUpdatingDefault = updateProviderMutation.isPending;

  const handleToggleDefaultProvider = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (provider.is_default) {
      sileo.info({
        title: t(
          "ai_providers:already_default_notice",
          "Este proveedor ya es el predeterminado. Para cambiarlo, active otro proveedor."
        ),
      });
      return;
    }

    if (e.target.checked && provider.id) {
      try {
        await updateProviderMutation.mutateAsync({
          id: provider.id,
          data: { is_default: true },
        });
        sileo.success({
          title: t("ai_providers:default_provider_saved", "Proveedor predeterminado actualizado"),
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

  const hasAnyConfiguredChannel = Boolean(
    provider.use_api_key ||
    provider.use_agentic
  );
  const hasAgenticChannel = Boolean(
    (provider.use_agentic ?? (provider.mode === "agentic"))
  );
  const isActiveCodex = provider.key.toLowerCase() === "openai" && provider.isActive && hasAgenticChannel;
  const codexSession = codexObservationFailed ? undefined : provider.codexSession;
  const codexState = isActiveCodex ? codexConnectionState(codexSession) : null;
  const usageRestricted = codexState === "connected" && codexSession?.usageAllowed === false;
  const codexStatus = codexState === "disconnected" ? "expired"
    : codexState === "unavailable" || usageRestricted ? "degraded"
      : codexState === "connected" ? "healthy" : "unverified";
  const observedSession = getObservedSessionStatus(isGemini ? geminiEnginesData?.agentic : undefined);
  const defaultMode = provider.default_mode ?? provider.mode;
  const useSubscriptionStatus = provider.isActive && hasAgenticChannel && defaultMode === "api_key";
  const headerStatus = isActiveCodex ? codexStatus : useSubscriptionStatus ? observedSession : provider.status;
  const headerStatusLabel = isActiveCodex || useSubscriptionStatus
    ? t(`ai_providers:detail.status_${headerStatus}`) : provider.statusBadge;

  const codexService = isActiveCodex && defaultMode === "agentic";
  const runtimeKnown = codexSession?.available === true;
  const serviceStatus = codexService
    ? codexState === "unavailable" ? "degraded" : runtimeKnown ? "healthy" : "unverified"
    : provider.status;
  const serviceLabel = codexService
    ? t(codexState === "unavailable" ? "ai_providers:cards.codex_runtime_unavailable"
      : runtimeKnown ? "ai_providers:cards.codex_runtime_available"
        : "ai_providers:cards.codex_runtime_unverified")
    : provider.serviceState;
  const sessionCheckedAt = isActiveCodex ? provider.codexSession?.checkedAt : null;
  const lastCheck = codexService ? sessionCheckedAt : provider.lastCheck;
  const lastInference = provider.codexSession?.lastInferenceAt;
  const agenticActive = isActiveCodex ? codexState === "connected" : observedSession === "healthy";
  const sessionLabel = agenticActive ? "panel_agentic_active"
    : codexState === "busy" ? "panel_agentic_busy"
      : isActiveCodex && codexState !== "disconnected" ? "panel_agentic_unverified" : "panel_agentic_inactive";

  if (!provider.hasConnection || !hasAnyConfiguredChannel) {
    return (
      <CardContainer>
        <CardHeader>
          <ProviderInfo>
            <IconBox>{renderProviderIcon()}</IconBox>
            <TitleBox>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <ProviderName>{provider.name}</ProviderName>
                {provider.is_default && (
                  <Chip
                    size="small"
                    label={t("ai_providers:cards.default_badge", "Predeterminado")}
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
              <TagRow>
                <SubtitleTag>ID: {provider.key}</SubtitleTag>
              </TagRow>
            </TitleBox>
          </ProviderInfo>
          {hasAgenticChannel && <StatusPill statusType="unconfigured">
            {t("ai_providers:cards.status_unconfigured", "SIN CONFIGURAR")}
          </StatusPill>}
        </CardHeader>

        <Box sx={{ py: 3, textAlign: "center" }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t(
              "ai_providers:cards.unconfigured_desc",
              "Configure Agentic o API key para habilitar esta conexión."
            )}
          </Typography>
          {Boolean(totalProviders && totalProviders > 1) && (
            <Box sx={{ mb: 2, maxWidth: 360, mx: "auto" }}>
              <SwitchWrapper>
                <StyledFormControlLabel
                  control={
                    <StyledSwitch
                      checked={Boolean(provider.is_default)}
                      onChange={handleToggleDefaultProvider}
                      disabled={isUpdatingDefault}
                      data-testid={`default-provider-switch-${provider.key}`}
                    />
                  }
                  label={t("ai_providers:set_default_provider", "Proveedor Predeterminado")}
                  labelPlacement="start"
                />
              </SwitchWrapper>
            </Box>
          )}

          <Box sx={{ display: "flex", gap: 1.5, justifyContent: "center", flexWrap: "wrap" }}>
            <Button
              variant="contained"
              color="primary"
              startIcon={<SettingsOutlinedIcon />}
              onClick={() => onConfigure?.(provider)}
              sx={{ borderRadius: 2, textTransform: "none", fontWeight: 600 }}
            >
              {t("ai_providers:cards.configure_button", "Configurar Proveedor")}
            </Button>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<ArrowForwardOutlinedIcon />}
              onClick={() => onGoToDetail?.(provider)}
              sx={{ borderRadius: 2, textTransform: "none", fontWeight: 600 }}
            >
              {t("ai_providers:cards.go_to_detail", "Ir al detalle")}
            </Button>
          </Box>
        </Box>
      </CardContainer>
    );
  }

  return (
    <CardContainer>
      {/* HEADER */}
      <CardHeader>
        <ProviderInfo>
          <IconBox>{renderProviderIcon()}</IconBox>
          <TitleBox>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <ProviderName>{provider.name}</ProviderName>
              {provider.is_default && (
                <Chip
                  size="small"
                  label={t("ai_providers:cards.default_badge", "Predeterminado")}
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
            <TagRow>
              <SubtitleTag>
                {(() => {
                  const modes: string[] = [];
                  if (provider.use_agentic) modes.push(t("ai_providers:cards.channel_agentic", "Agentic"));
                  if (provider.use_api_key) modes.push(t("ai_providers:cards.channel_api_key", "API Key"));

                  if (modes.length === 1) {
                    return t("ai_providers:cards.configured_mode_single", { mode: modes[0] });
                  }
                  if (modes.length > 1) {
                    return t("ai_providers:cards.configured_modes", { modes: modes.join(" • ") });
                  }
                  return t("ai_providers:connection.no_modes");
                })()}
              </SubtitleTag>
            </TagRow>
          </TitleBox>
        </ProviderInfo>

        {hasAgenticChannel && <StatusPill statusType={headerStatus}>
          {headerStatusLabel}
        </StatusPill>}
      </CardHeader>

      {/* STATS METRICS GRID */}
      <MetricsGrid>
        {/* Service State */}
        <MetricBlock>
          <MetricLabel>{t("ai_providers:cards.service_state", "Estado de servicio")}</MetricLabel>
          <MetricValue>
            {serviceStatus === "healthy" ? (
              <CheckCircleOutlinedIcon color="success" sx={{ fontSize: 16 }} />
            ) : serviceStatus === "expired" || serviceStatus === "degraded" ? (
              <ErrorOutlineOutlinedIcon color="warning" sx={{ fontSize: 16 }} />
            ) : (
              <InfoOutlinedIcon color="action" sx={{ fontSize: 16 }} />
            )}
            {serviceLabel}
          </MetricValue>
        </MetricBlock>

        {/* Last Check */}
        <MetricBlock>
          <MetricLabel>{t("ai_providers:cards.last_check", "Última comprobación")}</MetricLabel>
          <MetricValue>{lastCheck && Number.isFinite(Date.parse(lastCheck))
            ? new Date(lastCheck).toLocaleString(i18n.language)
            : t("ai_providers:cards.check_unverified")}</MetricValue>
        </MetricBlock>
      </MetricsGrid>

      {/* MIDDLE FEATURE SECTION: MODE PANELS */}
      <FeatureSection>



        {/* MODES PANELS ROW */}
        {(() => {
          const hasScopedFields = Boolean(provider.fields?.agentic || provider.fields?.api_key);
          const agenticFields = (provider.fields?.agentic as Record<string, unknown>) || {};
          const agenticModel =
            (agenticFields.selected_model as string) ||
            (!hasScopedFields && provider.default_mode === "agentic" ? provider.selectedModel : undefined);



          return (
            <ModesPanelsRow>
              {/* MODO 1: AGENTIC */}
              {Boolean(provider.use_agentic) && (
                <ModePanelCard>
                  <ModePanelHeader>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <PsychologyOutlinedIcon sx={{ fontSize: 18, color: "primary.main" }} />
                      <Typography variant="caption" sx={{ fontWeight: 700, color: "text.primary" }}>
                        {t("ai_providers:cards.panel_agentic_title")}
                      </Typography>
                    </Box>
                    <ModeStatus tone={usageRestricted ? "warning"
                      : agenticActive ? "success"
                        : isActiveCodex && codexState !== "disconnected" ? "neutral" : "error"}>
                      {t(`ai_providers:cards.${sessionLabel}`)}
                    </ModeStatus>
                  </ModePanelHeader>
                  <ModePanelBody>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                      <Typography variant="caption" color="text.secondary">
                        {t("ai_providers:cards.model_label", "Modelo")}:
                      </Typography>
                      <CodeBadge sx={{ fontStyle: agenticModel ? "normal" : "italic", opacity: agenticModel ? 1 : 0.7 }}>
                        {agenticModel || t("ai_providers:status_not_configured", "Sin asignar")}
                      </CodeBadge>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {t("ai_providers:cards.panel_agentic_desc")}
                    </Typography>
                    {!codexService && sessionCheckedAt && Number.isFinite(Date.parse(sessionCheckedAt)) && (
                      <Typography variant="caption" color="text.secondary">
                        {t("ai_providers:codex.checked_at", {
                          date: new Date(sessionCheckedAt).toLocaleString(i18n.language),
                        })}
                      </Typography>
                    )}
                    {usageRestricted && (
                      <Typography variant="caption" color="text.secondary">
                        {t("ai_providers:cards.codex_usage_restricted")}
                      </Typography>
                    )}
                    {isActiveCodex && (
                      <Typography variant="caption" color="text.secondary">
                        {lastInference && Number.isFinite(Date.parse(lastInference))
                          ? t("ai_providers:cards.codex_last_inference", {
                              date: new Date(lastInference).toLocaleString(i18n.language),
                            })
                          : t("ai_providers:cards.codex_inference_unverified")}
                      </Typography>
                    )}
                  </ModePanelBody>
                </ModePanelCard>
              )}

              {/* MODO 3: API KEY */}
              {Boolean(provider.use_api_key) && (() => {
                const apiFields = (provider.fields?.api_key as Record<string, unknown>) || {};
                const apiModel =
                  (apiFields.selected_model as string) ||
                  (!hasScopedFields && provider.default_mode === "api_key" ? provider.selectedModel : undefined) ||
                  (provider.selectedModel && provider.use_api_key && !provider.use_agentic
                    ? provider.selectedModel
                    : undefined);

                const apiOcrModel =
                  (apiFields.ocr_focus_model as string) ||
                  (apiFields.ocr_model as string) ||
                  provider.assignedModels?.ocr ||
                  "";

                const thinkingLevels = (apiFields.thinking_levels as Record<string, string>) || {};
                const apiThinkingLevel =
                  (apiModel && thinkingLevels[apiModel]) ||
                  (apiFields.thinking_level as string) ||
                  "";

                const isRotationEnabled = provider.auto_rotate_api_keys !== false;
                const registeredKeysCount = provider.apiKeysCount ?? 0;
                const selectedKey = provider.selectedApiKey;
                const isConfigured = Boolean(apiModel && selectedKey);

                return (
                  <ModePanelCard>
                    <ModePanelHeader>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <KeyOutlinedIcon sx={{ fontSize: 18, color: "primary.main" }} />
                        <Typography variant="caption" sx={{ fontWeight: 700, color: "text.primary" }}>
                          {t("ai_providers:cards.panel_api_key_title", "Conexión API (API Key)")}
                        </Typography>
                      </Box>
                      <ModeStatus tone={isConfigured ? "neutral" : "warning"}>
                        {isConfigured
                          ? t("ai_providers:cards.panel_api_configured", "Configurada")
                          : t("ai_providers:cards.panel_api_incomplete", "Incompleta")}
                      </ModeStatus>
                    </ModePanelHeader>
                    <ModePanelBody>
                      <Box
                        sx={{
                          display: "grid",
                          gridTemplateColumns: { xs: "1fr", sm: "repeat(auto-fit, minmax(200px, 1fr))" },
                          gap: 1.5,
                        }}
                      >
                        {/* Column 1: Models and Reasoning */}
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="caption" color="text.secondary">
                              {t("ai_providers:cards.model_label", "Modelo")}:
                            </Typography>
                            {apiModel ? (
                              <CodeBadge>{apiModel}</CodeBadge>
                            ) : (
                              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                                <CodeBadge sx={{ fontStyle: "italic", opacity: 0.7 }}>
                                  {t("ai_providers:status_not_configured", "Sin asignar")}
                                </CodeBadge>
                                <Button
                                  size="small"
                                  variant="text"
                                  onClick={() => (onViewModels ? onViewModels(provider) : onGoToDetail?.(provider))}
                                  sx={{ p: 0, minWidth: "auto", fontSize: "0.75rem", textTransform: "none", fontWeight: 600 }}
                                >
                                  {t("ai_providers:cards.configure_model", "Configurar modelo")}
                                </Button>
                              </Box>
                            )}
                          </Box>

                          {Boolean(apiOcrModel) && (
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                              <Typography variant="caption" color="text.secondary">
                                {t("ai_providers:cards.ocr_model_label", "Modelo OCR")}:
                              </Typography>
                              <CodeBadge>{apiOcrModel}</CodeBadge>
                            </Box>
                          )}

                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="caption" color="text.secondary">
                              {t("ai_providers:cards.reasoning_level_label", "Razonamiento")}:
                            </Typography>
                            {apiThinkingLevel ? (
                              <CodeBadge sx={{ textTransform: "capitalize" }}>{apiThinkingLevel}</CodeBadge>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                {t("ai_providers:cards.reasoning_not_set", "Por defecto del modelo")}
                              </Typography>
                            )}
                          </Box>
                        </Box>

                        {/* Column 2: Keys and Rotation */}
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="caption" color="text.secondary">
                              {t("ai_providers:cards.selected_key_label", "Clave")}:
                            </Typography>
                            {selectedKey ? (
                              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                  {selectedKey.label}
                                </Typography>
                                <CodeBadge>{selectedKey.display_hint}</CodeBadge>
                              </Box>
                            ) : (
                              <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                                <Typography variant="caption" sx={{ color: "warning.main", fontStyle: "italic" }}>
                                  {t("ai_providers:cards.no_key_selected", "Sin clave seleccionada")}
                                </Typography>
                                <Button
                                  size="small"
                                  variant="text"
                                  onClick={() => onGoToDetail?.(provider)}
                                  sx={{ p: 0, minWidth: "auto", fontSize: "0.75rem", textTransform: "none", fontWeight: 600 }}
                                >
                                  {t("ai_providers:cards.configure_key", "Configurar clave")}
                                </Button>
                              </Box>
                            )}
                          </Box>

                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="caption" color="text.secondary">
                              {t("ai_providers:cards.registered_keys_label", "Claves registradas")}:
                            </Typography>
                            <Typography variant="caption" sx={{ fontWeight: 600 }}>
                              {registeredKeysCount}{" "}
                              {registeredKeysCount === 1
                                ? t("ai_providers:cards.key_singular", "clave")
                                : t("ai_providers:cards.key_plural", "claves")}
                            </Typography>
                          </Box>

                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="caption" color="text.secondary">
                              {t("ai_providers:cards.rotation_label", "Rotación automática")}:
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 600,
                                color: isRotationEnabled ? "success.main" : "text.secondary",
                              }}
                            >
                              {isRotationEnabled
                                ? t("ai_providers:cards.rotation_enabled", "Habilitada")
                                : t("ai_providers:cards.rotation_disabled", "Deshabilitada")}
                            </Typography>
                          </Box>
                        </Box>
                      </Box>
                    </ModePanelBody>
                  </ModePanelCard>
                );
              })()}

              {/* SIN MODOS ACTIVOS */}
              {!provider.use_agentic &&
                !provider.use_api_key && (
                  <ModePanelCard sx={{ gridColumn: "1 / -1" }}>
                    <ModePanelHeader>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <InfoOutlinedIcon sx={{ fontSize: 18, color: "warning.main" }} />
                        <Typography variant="caption" sx={{ fontWeight: 700, color: "text.primary" }}>
                          {t("ai_providers:cards.panel_no_modes_title", "Sin modos activos")}
                        </Typography>
                      </Box>
                    </ModePanelHeader>
                    <ModePanelBody>
                      <Typography variant="caption" color="text.secondary">
                        {t(
                          "ai_providers:cards.panel_no_modes_desc",
                          "No se tiene información. No hay modos de conexión activos configurados."
                        )}
                      </Typography>
                    </ModePanelBody>
                  </ModePanelCard>
                )}
            </ModesPanelsRow>
          );
        })()}
      </FeatureSection>

      {/* DEFAULT PROVIDER SWITCH (IF MORE THAN 1 PROVIDER) */}
      {Boolean(totalProviders && totalProviders > 1) && (
        <SwitchWrapper>
          <StyledFormControlLabel
            control={
              <StyledSwitch
                checked={Boolean(provider.is_default)}
                onChange={handleToggleDefaultProvider}
                disabled={isUpdatingDefault}
                data-testid={`default-provider-switch-${provider.key}`}
              />
            }
            label={t("ai_providers:set_default_provider", "Proveedor Predeterminado")}
            labelPlacement="start"
          />
        </SwitchWrapper>
      )}

      {/* FOOTER ACTIONS */}
      <CardActionsRow>
        <SecondaryActionsGroup>
          <Button
            size="small"
            variant="contained"
            color="primary"
            startIcon={<ArrowForwardOutlinedIcon />}
            onClick={() => onGoToDetail?.(provider)}
            sx={{ borderRadius: 1.5, textTransform: "none", fontWeight: 600 }}
          >
            {t("ai_providers:cards.go_to_detail", "Ir al detalle")}
          </Button>

          <Button
            size="small"
            variant="outlined"
            startIcon={<SettingsOutlinedIcon />}
            onClick={() => onConfigure?.(provider)}
            sx={{ borderRadius: 1.5, textTransform: "none" }}
          >
            {t("ai_providers:cards.configure_button", "Configurar")}
          </Button>

          <Button
            size="small"
            variant="outlined"
            onClick={() => (onViewModels ? onViewModels(provider) : onGoToDetail?.(provider))}
            sx={{ borderRadius: 1.5, textTransform: "none" }}
          >
            {t("ai_providers:cards.models_button", "Modelos")}
          </Button>
        </SecondaryActionsGroup>

        {/* Primary CTA buttons */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>



        </Box>
      </CardActionsRow>
    </CardContainer>
  );
};

export default ProviderCard;
