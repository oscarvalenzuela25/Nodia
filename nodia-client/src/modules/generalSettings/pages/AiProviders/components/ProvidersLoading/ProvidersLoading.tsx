import { Box, Typography, useTheme, alpha } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { LoadingPanel } from "./styles";

const loadingBones = {
  name: "ai-providers-loading",
  viewportWidth: 600,
  width: 600,
  height: 216,
  bones: [
    { x: 0, y: 8, w: 42, h: 24, r: 0 },
    { x: 0, y: 48, w: 70, h: 14, r: 0 },
    { x: 0, y: 88, w: 34, h: 15, r: 0 },
    { x: 0, y: 116, w: 61, h: 15, r: 0 },
    { x: 0, y: 156, w: 49, h: 15, r: 0 },
    { x: 0, y: 184, w: 32, h: 15, r: 0 },
  ],
};

const ProvidersLoading = () => {
  const { t } = useTranslation("ai_providers");
  const theme = useTheme();
  const color = alpha(theme.palette.text.primary, 0.1);
  return (
    <LoadingPanel aria-busy="true" aria-label={t("ai_providers:loading.title")}>
      <Typography role="status" sx={{ fontWeight: 600 }}>
        {t("ai_providers:loading.title")}
      </Typography>
      <Skeleton loading initialBones={loadingBones} color={color} darkColor={color}>
        <Box aria-hidden="true" sx={{ minHeight: 216 }} />
      </Skeleton>
    </LoadingPanel>
  );
};

export default ProvidersLoading;
