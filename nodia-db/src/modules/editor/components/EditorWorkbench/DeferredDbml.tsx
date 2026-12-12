import { Alert, Button, LinearProgress, Stack } from "@mui/material";
import { useEffect, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramDocument } from "../../../library/domain/document";

type PanelProps = {
  document: DiagramDocument;
  draftKey?: string;
  onApply: (expected: DiagramDocument, next: DiagramDocument) => boolean;
  onClose: () => void;
  onSave: () => void;
};

export default function DeferredDbml(props: PanelProps) {
  const { t } = useTranslation("editor");
  const [generation, setGeneration] = useState(0);
  const [result, setResult] = useState<{ generation: number; Panel: ComponentType<PanelProps> | null }>();
  useEffect(() => {
    let active = true;
    void import("../DbmlPanel").then(
      ({ default: Panel }) => { if (active) setResult({ generation, Panel }); },
      () => { if (active) setResult({ generation, Panel: null }); },
    );
    return () => { active = false; };
  }, [generation]);
  if (result?.generation !== generation) return <LinearProgress aria-label={t("dbml_loading")} />;
  const Panel = result.Panel;
  if (Panel) return <Panel {...props} />;
  return (
    <Stack spacing={1}>
      <Alert severity="error">{t("dbml_load_error")}</Alert>
      <Stack direction="row" spacing={1}>
        <Button sx={{ minHeight: 44 }} onClick={() => setGeneration(generation + 1)}>{t("retry")}</Button>
        <Button sx={{ minHeight: 44 }} onClick={props.onClose}>{t("close")}</Button>
      </Stack>
    </Stack>
  );
}
