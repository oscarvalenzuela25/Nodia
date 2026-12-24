import DatasetOutlined from "@mui/icons-material/DatasetOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Button, LinearProgress, Typography } from "@mui/material";
import { useEffect, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import EditorialAlert from "../../../components/EditorialAlert";
import { WorkspaceDialog } from "../../../components/WorkspaceDialog";
import type { ViewOptions } from "../../editor/application/viewOptions";
import type { DiagramDocument } from "../../library/domain/document";

type Shared = { onClose(): void };
export type FormatDialogProps = Shared & (
  | { kind: "import"; document?: DiagramDocument; onApply(next: DiagramDocument): boolean }
  | { kind: "export" | "seeds"; document: DiagramDocument; view?: ViewOptions }
);

const frames = {
  import: { title: "import_command", Icon: UploadFileOutlined, width: "medium" },
  export: { title: "export_command", Icon: DownloadOutlined, width: "large" },
  seeds: { title: "seed_command", Icon: DatasetOutlined, width: "large" },
} as const;

function focusRetry(button: HTMLButtonElement | null) {
  const active = button?.ownerDocument.activeElement;
  if (button && active?.contains(button)) button.focus({ preventScroll: true });
}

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

  const Dialog = loaded?.attempt === attempt ? loaded.Dialog : null;
  if (Dialog) return <Dialog {...props} />;
  const failed = loaded?.attempt === attempt;
  const { title, Icon, width } = frames[props.kind];
  return (
    <WorkspaceDialog open title={t(title)} onClose={props.onClose} icon={<Icon />}
      width={width} placement="start" actions={attempt > 0 || failed ? (
        <Button ref={focusRetry} aria-disabled={!failed} variant="outlined"
          sx={{ "&[aria-disabled=true]": { color: "text.secondary", cursor: "wait" } }}
          onClick={() => { if (failed) setAttempt(attempt + 1); }}>{t("retry")}</Button>
      ) : undefined}>
      {failed ? <EditorialAlert severity="error">{t("format_load_error")}</EditorialAlert> : (
        <>
          <Typography color="text.secondary" variant="body2" role="status">{t("formats_loading")}</Typography>
          <LinearProgress aria-hidden />
        </>
      )}
    </WorkspaceDialog>
  );
}
