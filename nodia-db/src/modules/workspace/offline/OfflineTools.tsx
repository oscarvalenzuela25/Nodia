import CloudOffOutlined from "@mui/icons-material/CloudOffOutlined";
import OfflinePinOutlined from "@mui/icons-material/OfflinePinOutlined";
import RefreshOutlined from "@mui/icons-material/RefreshOutlined";
import { Button, CircularProgress, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { prepareTools } from "./tools";

export default function OfflineTools({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation("workspace");
  const [status, setStatus] = useState<"preparing" | "ready" | "failed" | "unsupported">(() =>
    window.isSecureContext && "serviceWorker" in navigator && "caches" in window ? "preparing" : "unsupported");

  useEffect(() => {
    if (status !== "preparing") return;
    let active = true;
    void prepareTools().then(
      () => { if (active) setStatus("ready"); },
      () => { if (active) setStatus("failed"); },
    );
    return () => { active = false; };
  }, [status]);

  if (compact) {
    const label = t(`offline.${status}`);
    const Icon = status === "ready" ? OfflinePinOutlined : CloudOffOutlined;
    return (
      <Tooltip title={label}>
        {status === "failed" ? (
          <IconButton aria-label={t("retry")} onClick={() => setStatus("preparing")}><RefreshOutlined /></IconButton>
        ) : (
          <Stack role="status" aria-label={label} sx={{ color: "text.secondary", alignItems: "center", justifyContent: "center", width: 24, height: 24 }}>
            {status === "preparing" ? <CircularProgress size={16} aria-hidden /> : <Icon fontSize="small" aria-hidden />}
          </Stack>
        )}
      </Tooltip>
    );
  }

  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>
      <Typography component="span" variant="body2" color="text.secondary" role="status"
        sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        {status === "ready" && <OfflinePinOutlined fontSize="small" aria-hidden />}
        {t(`offline.${status}`)}
      </Typography>
      {status === "failed" && (
        <Button sx={{ minHeight: 44 }} onClick={() => setStatus("preparing")}>{t("retry")}</Button>
      )}
    </Stack>
  );
}
