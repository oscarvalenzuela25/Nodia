import type { FC } from "react";
import { useTranslation } from "react-i18next";
import SyncOutlinedIcon from "@mui/icons-material/SyncOutlined";
import { Button } from "@mui/material";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import AltRouteOutlinedIcon from "@mui/icons-material/AltRouteOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import type { AiProviderAlert } from "../../infrastructure/types";
import {
  AlertsWrapper,
  BannerCard,
  BannerHeader,
  TitleContainer,
  BannerTitle,
  TimeBadge,
  BannerContent,
  MessageContainer,
  BannerMessage,
} from "./styles";

interface AlertBannerProps {
  alerts: AiProviderAlert[];
  disabled?: boolean;
  onAuthenticateAgentic?: (alert: AiProviderAlert) => void;
  onCheckStatus?: (alert: AiProviderAlert) => void;
  onManageQuotas?: (provider: string) => void;
  onConfigure?: (alert: AiProviderAlert) => void;
  canConfigure?: (alert: AiProviderAlert) => boolean;
}

const AlertBanner: FC<AlertBannerProps> = ({
  alerts,
  disabled = false,
  onAuthenticateAgentic,
  onCheckStatus,
  onManageQuotas,
  onConfigure,
  canConfigure,
}) => {
  const { t } = useTranslation("ai_providers");
  if (!alerts || alerts.length === 0) return null;

  return (
    <AlertsWrapper>
      {alerts.map((alert) => {
        const isIncident = alert.type === "incident";
        const title = alert.reason && alert.providerName
          ? t(`ai_providers:alerts.${alert.reason}_title`, { provider: alert.providerName }) : alert.title;
        const message = alert.reason === "agentic_session_required" && alert.provider === "openai"
          ? t("ai_providers:codex.session_required")
          : alert.reason ? t(`ai_providers:alerts.${alert.reason}_message`) : alert.message;
        const action = alert.actionType === "authenticate_agentic" && onAuthenticateAgentic ? () => onAuthenticateAgentic(alert)
          : alert.actionType === "check_status" && onCheckStatus ? () => onCheckStatus(alert)
              : alert.actionType === "configure" && onConfigure && (canConfigure?.(alert) ?? true) ? () => onConfigure(alert)
                : alert.actionType === "manage_quotas" && onManageQuotas ? () => onManageQuotas(alert.provider) : undefined;
        const actionLabel = alert.actionType === "authenticate_agentic" ? t(alert.provider === "openai" ? "ai_providers:codex.manage" : "ai_providers:agentic_login.manage")
          : alert.actionType === "check_status" ? t("ai_providers:alerts.check_status") : alert.actionLabel;
        const actionIcon = alert.actionType === "check_status" ? <SyncOutlinedIcon />
          : alert.actionType === "authenticate_agentic"
            ? <OpenInNewOutlinedIcon /> : <SettingsOutlinedIcon />;
        const tone = alert.severity === "error" ? "error"
          : alert.severity === "warning" ? "warning"
          : alert.type === "failover" ? "success" : "info";

        return (
          <BannerCard key={alert.id} tone={tone}>
            <BannerHeader>
              <TitleContainer>
                {isIncident ? (
                  <WarningAmberOutlinedIcon color={tone} sx={{ fontSize: 18 }} />
                ) : (
                  <AltRouteOutlinedIcon color={tone} sx={{ fontSize: 18 }} />
                )}
                <BannerTitle>{title}</BannerTitle>
              </TitleContainer>
              {alert.timeAgo && <TimeBadge>{alert.timeAgo}</TimeBadge>}
            </BannerHeader>

            <BannerContent>
              <MessageContainer>
                <BannerMessage>{message}</BannerMessage>
              </MessageContainer>

              {action && (
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  endIcon={actionIcon}
                  onClick={action}
                  disabled={disabled}
                  sx={{
                    width: { xs: "100%", sm: "auto" },
                    minHeight: 44,
                    fontWeight: 600,
                    textTransform: "none",
                    px: 2,
                  }}
                >
                  {actionLabel}
                </Button>
              )}
            </BannerContent>
          </BannerCard>
        );
      })}
    </AlertsWrapper>
  );
};

export default AlertBanner;
