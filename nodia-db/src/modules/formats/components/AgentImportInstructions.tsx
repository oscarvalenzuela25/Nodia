import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import { Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import EditorialTextField from "../../../components/EditorialTextField";
import { useOutputCopy } from "./useOutputCopy";

const example = `Table proyectos {
  id integer [pk]
  nombre varchar(120) [not null]
}

Table tareas {
  id integer [pk]
  proyecto_id integer [not null]
  titulo varchar(160) [not null]
}

Ref: tareas.proyecto_id > proyectos.id`;

interface AgentImportInstructionsProps {
  id: string;
  draft?: string;
  onChange(value: string): void;
}

export default function AgentImportInstructions({ id, draft, onChange }: AgentImportInstructionsProps) {
  const { t } = useTranslation("formats");
  const [feedback, setFeedback] = useState<"copied" | "copy_error">();
  const clipboard = useOutputCopy();
  const value = draft ?? t("agent.prompt", { example });

  function copy() {
    setFeedback(undefined);
    void clipboard.copy(
      () => navigator.clipboard.writeText(value),
      () => setFeedback("copied"),
      () => setFeedback("copy_error"),
    );
  }

  return (
    <Stack id={id} spacing={1}>
      <Button type="button" variant="outlined" onClick={copy} loading={clipboard.pending}
        disabled={!value.trim()} startIcon={<ContentCopyOutlined aria-hidden />} sx={{ alignSelf: "flex-start", minHeight: 44 }}>
        {t("agent.copy")}
      </Button>
      <EditorialTextField id={`${id}-prompt`} label={t("agent.instructions")} value={value} fullWidth multiline minRows={3} maxRows={5}
        onChange={(event) => { setFeedback(undefined); onChange(event.target.value); }}
        slotProps={{ htmlInput: { readOnly: clipboard.pending } }} />
      <Typography role="status" variant="body2" color={feedback === "copy_error" ? "error.main" : "text.secondary"}>
        {feedback ? t(`agent.${feedback}`) : ""}
      </Typography>
    </Stack>
  );
}
