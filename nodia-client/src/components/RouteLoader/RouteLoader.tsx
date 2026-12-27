import type { FC } from "react";
import { useTranslation } from "react-i18next";
import CircularProgress from "@mui/material/CircularProgress";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import type { RouteLoaderProps } from "./types";
import {
  AccessIndicator,
  AccessPanel,
  LoaderContainer,
  FullscreenBox,
  LoaderMessage,
} from "./styles";

const RouteLoader: FC<RouteLoaderProps> = ({
  variant = "page",
  appearance = "default",
  messageKey,
  defaultMessage,
}) => {
  const { t } = useTranslation(["core"]);
  const displayMessage = messageKey
    ? t(messageKey)
    : defaultMessage || t("core:loading_route");

  if (appearance === "access") {
    return (
      <AccessPanel role="status" aria-label={displayMessage} data-access-loader>
        <AccessIndicator aria-hidden="true">
          <CircularProgress size={36} thickness={2.5} disableShrink enableTrackSlot />
          <LockOutlinedIcon sx={{ fontSize: 17 }} />
        </AccessIndicator>
        <LoaderMessage sx={{ color: "text.primary" }}>{displayMessage}</LoaderMessage>
      </AccessPanel>
    );
  }

  return (
    <LoaderContainer
      variant={variant}
      role="status"
      aria-live="polite"
      aria-label={displayMessage}
    >
      <FullscreenBox variant={variant}>
        <CircularProgress size={44} thickness={4} color="primary" aria-label={displayMessage} />
        <LoaderMessage>{displayMessage}</LoaderMessage>
      </FullscreenBox>
    </LoaderContainer>
  );
};

export default RouteLoader;
