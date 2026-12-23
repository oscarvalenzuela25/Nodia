import { Button, LinearProgress, Stack, Typography } from "@mui/material";
import { useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import EditorialAlert from "../../../../components/EditorialAlert";
import type { DbmlPanelProps } from "../DbmlPanel";

type LoadResult = { generation: number; Panel: ComponentType<DbmlPanelProps> | null; moveFocus: boolean };

export default function DeferredDbml(props: DbmlPanelProps) {
  const { t } = useTranslation("editor");
  const frame = useRef<HTMLElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const [generation, setGeneration] = useState(0);
  const [result, setResult] = useState<LoadResult>();
  useEffect(() => {
    const origin = document.activeElement;
    let active = true;
    function publish(Panel: LoadResult["Panel"]) {
      if (!active) return;
      const focused = document.activeElement;
      const moveFocus = focused === origin || focused === document.body || Boolean(frame.current?.contains(focused));
      setResult({ generation, Panel, moveFocus });
    }
    void import("../DbmlPanel").then(
      ({ default: Panel }) => publish(Panel),
      () => publish(null),
    );
    return () => { active = false; };
  }, [generation]);

  useEffect(() => {
    if (result?.generation === generation && !result.Panel && result.moveFocus) {
      retry.current?.focus({ preventScroll: true });
    }
  }, [generation, result]);

  const current = result?.generation === generation ? result : undefined;
  if (current?.Panel) return <current.Panel {...props} focusOnOpen={current.moveFocus} />;

  function closeOnKey(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key !== "Escape" && !(event.altKey && event.key.toLowerCase() === "e")) return;
    event.preventDefault();
    event.stopPropagation();
    props.onClose();
  }

  return (
    <Stack component="section" ref={frame} tabIndex={-1} spacing={1.25}
      onKeyDown={closeOnKey} sx={{ p: 1.5, minInlineSize: 0, minBlockSize: "8rem" }}>
      {current ? (
        <>
          <EditorialAlert severity="error">{t("dbml_load_error")}</EditorialAlert>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
            <Button ref={retry} variant="outlined" sx={{ minHeight: 44 }} onClick={() => {
              frame.current?.focus({ preventScroll: true });
              setGeneration((previous) => previous + 1);
            }}>{t("retry")}</Button>
            <Button sx={{ minHeight: 44 }} onClick={props.onClose}>{t("close")}</Button>
          </Stack>
        </>
      ) : (
        <>
          <Typography variant="caption" color="text.secondary" role="status">{t("dbml_loading")}</Typography>
          <LinearProgress aria-label={t("dbml_loading")} />
        </>
      )}
    </Stack>
  );
}
