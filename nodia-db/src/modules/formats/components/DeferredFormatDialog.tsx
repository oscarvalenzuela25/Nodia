import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { Alert, Button, LinearProgress, Stack } from "@mui/material";
import { useEffect, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { WorkspaceDialog } from "../../../components/WorkspaceDialog";
import type { ViewOptions } from "../../editor/application/viewOptions";
import type { DiagramDocument } from "../../library/domain/document";

type Shared = { onClose(): void };
export type FormatDialogProps = Shared & (
  | { kind: "import"; document?: DiagramDocument; onApply(next: DiagramDocument): boolean }
  | { kind: "export" | "seeds"; document: DiagramDocument; view?: ViewOptions }
);

export default function DeferredFormatDialog(props: FormatDialogProps) {
  const { t } = useTranslation("editor");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; Dialog: ComponentType<FormatDialogProps> | null }>();

  useEffect(() => {
    let active = true;
    void import("./FormatDialogs").then(
      ({ default: Dialog }) => { if (active) setLoaded({ attempt, Dialog }); },
      () => { if (active) setLoaded({ attempt, Dialog: null }); },
    );
    return () => { active = false; };
  }, [attempt]);

  const Dialog = loaded?.Dialog;
  if (Dialog) return <Dialog {...props} />;
  return (
    <WorkspaceDialog open title={t(props.kind === "import" ? "import_command" : props.kind === "export" ? "export_command" : "seed_command")}
      onClose={props.onClose} icon={<DescriptionOutlined />} width="small">
      {loaded?.attempt === attempt ? (
        <Stack spacing={1.5}>
          <Alert severity="error">{t("format_load_error")}</Alert>
          <Button autoFocus variant="outlined" sx={{ minHeight: 44, alignSelf: "flex-start" }}
            onClick={() => setAttempt(attempt + 1)}>{t("retry")}</Button>
        </Stack>
      ) : <LinearProgress aria-label={t("formats_loading")} />}
    </WorkspaceDialog>
  );
}
