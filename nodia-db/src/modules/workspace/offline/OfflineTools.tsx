import Button from "@mui/material/Button";
import { styled } from "@mui/material/styles";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialAlert from "../../../components/EditorialAlert";
import { restoreDialogFocus } from "../../../components/WorkspaceDialog/restoreDialogFocus";
import { prepareTools } from "./tools";

type Status = "preparing" | "ready" | "failed" | "retrying" | "recovered" | "unsupported";

const Announcement = styled("span")({
  position: "absolute",
  inlineSize: 1,
  blockSize: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

const OfflineNotice = styled(EditorialAlert)(({ theme }) => ({
  alignItems: "center",
  "& .MuiAlert-icon, & .MuiAlert-action": { paddingBlock: 0 },
  "& .MuiAlert-action": {
    alignItems: "center",
    marginInlineEnd: 0,
    paddingInlineStart: theme.spacing(1),
  },
  "& .MuiAlert-message": { paddingBlock: theme.spacing(0.75) },
}));

const RetryButton = styled(Button)(({ theme }) => ({
  minBlockSize: 44,
  borderRadius: "0.15rem",
  borderColor: theme.palette.divider,
  "&[aria-disabled=true]": {
    color: theme.palette.text.secondary,
    cursor: "wait",
    "&:hover": { backgroundColor: "transparent" },
  },
}));

export default function OfflineTools({ showFailure }: { showFailure: boolean }) {
  const { t } = useTranslation("workspace");
  const messageId = useId();
  const retryButton = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<Status>(() =>
    window.isSecureContext && "serviceWorker" in navigator && "caches" in window ? "preparing" : "unsupported");

  useEffect(() => {
    if (status !== "preparing" && status !== "retrying") return;
    let active = true;
    void prepareTools().then(
      () => {
        if (!active) return;
        const button = retryButton.current;
        if (status === "retrying" && button && button === document.activeElement) {
          const workspace = button.closest("main");
          restoreDialogFocus(() => document.activeElement === document.body || document.activeElement === button
            ? [
              workspace?.querySelector<HTMLElement>("[data-tour-target=create], [data-primary-command]"),
              workspace,
            ]
            : []);
        }
        setStatus(status === "retrying" ? "recovered" : "ready");
      },
      () => { if (active) setStatus("failed"); },
    );
    return () => { active = false; };
  }, [status]);

  if (!showFailure) return null;
  const retrying = status === "retrying";
  const showNotice = status === "failed" || retrying;
  const message = status === "failed" ? t("offline.failed")
    : retrying ? t("offline.retrying")
      : status === "recovered" ? t("offline.recovered") : "";

  return (
    <>
      <Announcement id={messageId} role="status">{message}</Announcement>
      {showNotice && (
        <OfflineNotice severity="warning" role="none" action={
          <RetryButton ref={retryButton} variant="outlined" color="inherit" disableRipple
            aria-disabled={retrying} aria-describedby={messageId}
            onClick={() => { if (!retrying) setStatus("retrying"); }}>
            {t("retry")}
          </RetryButton>
        }>
          <span aria-hidden>{message}</span>
        </OfflineNotice>
      )}
    </>
  );
}
