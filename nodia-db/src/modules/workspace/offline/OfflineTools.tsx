import { Alert, Button } from "@mui/material";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { prepareTools } from "./tools";

export default function OfflineTools({ showFailure }: { showFailure: boolean }) {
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

  if (!showFailure || status !== "failed") return null;

  return (
    <Alert severity="warning" action={
      <Button color="inherit" sx={{ minHeight: 44 }} onClick={() => setStatus("preparing")}>{t("retry")}</Button>
    }>
      {t("offline.failed")}
    </Alert>
  );
}
