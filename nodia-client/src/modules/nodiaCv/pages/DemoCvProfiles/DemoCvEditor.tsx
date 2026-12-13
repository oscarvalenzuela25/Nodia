import type { Ref } from "react";
import { Alert, Button, Paper, Stack, Tooltip } from "@mui/material";
import LockOutlined from "@mui/icons-material/LockOutlined";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import CvMarkdownEditor from "../../components/CvGeneration/CvMarkdownEditor";
import type { CvGenerationHandle } from "../../components/CvGeneration/CvGeneration";
import { cvVersionLabel } from "../../components/CvSavedVersions/versionPresentation";
import { DemoCvVersionError, readDemoCvMarkdown, readDemoCvVersion, saveDemoCvMarkdown } from "../../infrastructure/demoCvVersions";
import { DemoCvPdfError } from "../../infrastructure/demoCvPdfDocument";
import { cvVersionLanguages, type CvVersionLanguage } from "../../infrastructure/pdfVersions";
import { profileAction } from "./styles";
import useDemoCvLifetime from "./useDemoCvLifetime";

type Props = {
  ref?: Ref<CvGenerationHandle>;
  id: string;
  language: CvVersionLanguage;
  onLanguage: (language: CvVersionLanguage) => void;
  onBack: () => void;
};

export default function DemoCvEditor({ ref, id, language: choice, onLanguage, onBack }: Props) {
  const { t } = useTranslation("nodiaCv");
  const client = useQueryClient();
  const lifetime = useDemoCvLifetime();
  const detail = useQuery({
    queryKey: ["demo", "cv-versions", id] as const,
    queryFn: ({ signal }) => readDemoCvVersion(id, signal),
    gcTime: 0, retry: false, networkMode: "always", meta: { errorNotification: "handled-locally" },
  });
  const saved = detail.data;
  const languages = saved ? cvVersionLanguages(saved) : [];
  const language = saved && !languages.includes(choice) ? saved.language : choice;
  const describeError = (error: unknown) => t(error instanceof DemoCvVersionError ? error.key
    : error instanceof DemoCvPdfError ? error.code : demoStorageErrorKey(error) ?? "core:server_error_toast");

  async function save(markdown: string, revision: number) {
    const signal = lifetime.current?.signal;
    if (!saved || !signal || signal.aborted || !canUseDemoData()) return false;
    try {
      await saveDemoCvMarkdown({ ...saved, content_revision: revision }, language, markdown, signal);
      await notifyDemoChange(client);
      if (signal.aborted || !canUseDemoData()) return false;
      sileo.success({ title: t("version_actions.saved") });
      return true;
    } catch (error) {
      if (!signal.aborted && canUseDemoData()) {
        sileo.error({ title: describeError(error) });
        if (error instanceof DemoCvVersionError && error.key === "nodiaCv:stale_version") void detail.refetch();
      }
      return false;
    }
  }

  return (
    <Stack spacing={2}>
      {detail.isLoading && <Skeleton loading name="demo-cv-edit"><Paper variant="outlined" sx={{ height: 224 }} /></Skeleton>}
      {detail.error && <Alert severity="error" action={<Button color="inherit" disabled={detail.isFetching}
        onClick={() => void detail.refetch()}>{t("core:retry")}</Button>}>{describeError(detail.error)}</Alert>}
      {!saved && <Button variant="outlined" sx={profileAction} onClick={onBack}>{t("versions_open_history")}</Button>}
      {saved && <CvMarkdownEditor key={language} ref={ref} title={cvVersionLabel(saved, t)} languages={languages}
        language={language} markdown={readDemoCvMarkdown(saved, language)} revision={saved.content_revision ?? 1} busy={detail.isFetching}
        onSave={save} onBack={onBack} onLanguage={onLanguage}
        aiAction={() => <Tooltip title={t("version_actions.demo_ai_locked")} describeChild>
          <span>
            <Button variant="outlined" disabled startIcon={<LockOutlined />} sx={profileAction}>{t("ai_edit.open")}</Button>
          </span>
        </Tooltip>} />}
    </Stack>
  );
}
