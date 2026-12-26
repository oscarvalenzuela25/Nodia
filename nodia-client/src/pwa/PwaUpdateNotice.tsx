import { useEffect, useRef, type RefObject } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useTranslation } from "react-i18next";
import { usePwaUpdate } from "./usePwaUpdate";
import { clientEditorialTypography } from "../theme/editorialTypography";

export default function PwaUpdateNotice({ recoveryFocus }: { recoveryFocus?: RefObject<HTMLElement | null> }) {
  const { t } = useTranslation();
  const { available, state, postpone, apply } = usePwaUpdate();
  const primaryAction = useRef<HTMLElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!restoreFocus.current || state === "applying") return;
    restoreFocus.current = false;
    const target = available ? primaryAction.current : recoveryFocus?.current;
    const doc = target?.ownerDocument;
    if (doc?.activeElement === doc?.body) target?.focus();
  }, [available, recoveryFocus, state]);

  if (!available) return null;

  return (
    <Alert data-pwa-update-notice severity={state === "error" ? "warning" : "info"} role="none" sx={(theme) => ({
      ...(theme.editorial && {
        ...clientEditorialTypography,
        borderInlineStart: `2px solid ${state === "error" ? theme.palette.warning.main : theme.palette.info.main}`,
      }),
      mx: { xs: 2, sm: 3, md: 4 }, mt: 2, flexShrink: 0,
      "& .MuiAlert-icon": { alignItems: { sm: "center" } },
      "& .MuiAlert-message": { width: "100%", minWidth: 0 },
    })}>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, alignItems: { sm: "center" }, justifyContent: "space-between" }}>
        <span role="status">{t(state === "error" ? "core:pwa_update_error" : state === "keep-tab" ? "core:pwa_update_keep_tab" : "core:pwa_update_available")}</span>
        <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, flexShrink: 0 }}>
          {state === "keep-tab" ? (
            <Button ref={(element) => { primaryAction.current = element; }} component="a"
              href={window.location.href} target="_blank" rel="noopener" variant="contained" sx={{ minHeight: 44 }}>
              {t("core:pwa_update_new_tab")}
            </Button>
          ) : (
            <Button ref={(element) => { primaryAction.current = element; }} variant="contained" loading={state === "applying"}
              sx={{ minHeight: 44 }} onClick={(event) => {
                restoreFocus.current = event.currentTarget.ownerDocument.activeElement === event.currentTarget;
                void apply();
              }}>
              {t("core:pwa_update_apply")}
            </Button>
          )}
          <Button variant="outlined" disabled={state === "applying"} sx={{ minHeight: 44 }}
            onClick={(event) => {
              if (event.currentTarget.ownerDocument.activeElement === event.currentTarget) recoveryFocus?.current?.focus();
              postpone();
            }}>
            {t("core:pwa_update_later")}
          </Button>
        </Stack>
      </Stack>
    </Alert>
  );
}
