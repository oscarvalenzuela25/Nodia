import OfflinePinOutlined from "@mui/icons-material/OfflinePinOutlined";
import { Button, Stack, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { prepareTools } from "./tools";

export default function OfflineTools() {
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
