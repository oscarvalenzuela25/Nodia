
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, LinearProgress, Stack, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import PublicOffOutlined from "@mui/icons-material/PublicOffOutlined";
import PublicOutlined from "@mui/icons-material/PublicOutlined";
import SyncOutlined from "@mui/icons-material/SyncOutlined";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import CvDocumentLoading from "../CvDocumentLoading";
import { Link } from "react-router";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import useAuthStore from "../../../../store/authStore";
import { cvPdfErrorMessage, notifyCvPdfError } from "../../infrastructure/pdfFeedback";
import {
  cvVersionLanguages, duplicateCvVersion, fetchCvVersionPdf, readCvVersion, readCvVersionPreview,
  setCvVersionPublication, syncCvVersion, type CvPdfTemplate, type CvVersionLanguage, type CvVersionSummary,
} from "../../infrastructure/pdfVersions";
import { useProfileScope } from "../../infrastructure/profiles";
import { cvHttpStatus } from "../../infrastructure/useCvGenerationWorkflow";
import CvRequirements from "../CvRequirements/CvRequirements";
import CvSavedTemplatePreview from "./CvSavedTemplatePreview";
import CvVersionLanguageSelect from "./CvVersionLanguageSelect";
import CvVersionRenameButton from "./CvVersionRenameButton";
import { CvVersionDetailModal, versionActionPanel, versionFooter, versionPanelButton } from "./styles";
import { cvPublishedVersionPath, cvVersionLabel } from "./versionPresentation";

type Props = {
  target: CvVersionSummary;
  onClose: () => void;
  onMissing: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRename?: (version: CvVersionSummary) => void;
  onDenial: () => void;
  onEdit: (version: CvVersionSummary, language: CvVersionLanguage) => void;
};
type Action = "duplicate" | "publish" | "unpublish" | "sync";
export default function CvSavedVersionDetail({ target, onClose, onMissing, onDuplicate, onDelete, onRename, onDenial, onEdit }: Props) {
  const { t, i18n } = useTranslation("nodiaCv");
  const { scope, active } = useProfileScope();
  const cache = useQueryClient();
  const [languageChoice, setLanguageChoice] = useState<CvVersionLanguage>();
  const [confirmation, setConfirmation] = useState<Action>();
  const [error, setError] = useState<unknown>(null);
  const [working, setWorking] = useState(false);
  const management = useRef<HTMLDivElement>(null);
  const focusAfterAction = useRef<"publication" | "sync" | null>(null);
  const lock = useRef(false);
  const duplicateKey = useRef<string | null>(null);
  const key = [...scope, "version", target.id] as const;
  const detail = useQuery({
    queryKey: key,
    queryFn: ({ queryKey, signal }) => readCvVersion(queryKey[4], { version: queryKey[2], signal }),
    enabled: active, meta: { errorNotification: "handled-locally" }, retry: false, gcTime: 0,
  });
  const data = detail.data;
  const languages = cvVersionLanguages(data ?? target);
  const defaultLanguage = data?.language ?? target.language;
  const language = languageChoice && languages.includes(languageChoice) ? languageChoice : defaultLanguage;
  const localized = useQuery({
    queryKey: [...key, data?.content_revision, language] as const,
    queryFn: ({ queryKey, signal }) => readCvVersion(queryKey[4], { version: queryKey[2], signal }, queryKey[6]),
    enabled: active && Boolean(data) && language !== defaultLanguage,
    meta: { errorNotification: "handled-locally" }, retry: false, gcTime: 0,
  });
  const selected = language === defaultLanguage ? data : localized.data;
  const unavailable = [401, 403, 404, 410].includes(cvHttpStatus(detail.error) ?? 0);
  const pending = detail.isFetching || localized.isFetching || working;
  const canAct = active && data && !unavailable && !pending && !detail.isError;
  const reportError = useCallback((failure: unknown) => {
    notifyCvPdfError(failure, onDenial);
  }, [onDenial]);

  useEffect(() => {
    if (!detail.error) return;
    reportError(detail.error);
    if (cvHttpStatus(detail.error) === 404) onMissing();
  }, [detail.error, onMissing, reportError]);

  useEffect(() => {
    if (localized.error) reportError(localized.error);
  }, [localized.error, reportError]);

  useEffect(() => {
    if (confirmation || pending || !focusAfterAction.current) return;
    const frame = requestAnimationFrame(() => {
      management.current?.querySelector<HTMLElement>(`[data-cv-management="${focusAfterAction.current}"]`)?.focus();
      focusAfterAction.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [confirmation, pending]);

  async function loadPreview(template: CvPdfTemplate, signal: AbortSignal) {
    if (!selected || !active) throw new Error("Missing Nodia CV version");
    const context = { version: scope[2], signal };
    if (template !== selected.template) return readCvVersionPreview(selected, template, context);
    return { description: selected, bytes: await fetchCvVersionPdf(selected, context) };
  }

  function ask(action: Action) {
    setError(null);
    setConfirmation(action);
  }

  async function confirm() {
    if (!data || !canAct || !confirmation || lock.current) return;
    lock.current = true;
    setWorking(true);
    setError(null);
    const authorized = () => {
      const auth = useAuthStore.getState();
      return auth.user?.id === scope[1] && auth.sessionVersion === scope[2];
    };
    const context = { version: scope[2] };
    try {
      if (confirmation === "duplicate") {
        duplicateKey.current ??= crypto.randomUUID();
        await duplicateCvVersion(data.id, duplicateKey.current, context);
        duplicateKey.current = null;
      } else {
        const updated = confirmation === "sync"
          ? await syncCvVersion(data, context)
          : await setCvVersionPublication(data, confirmation === "publish", context);
        if (authorized()) cache.setQueryData(key, updated);
      }
      if (!authorized()) return;
      void cache.invalidateQueries({ queryKey: [...scope, "versions"] });
      sileo.success({ title: t(`version_actions.${confirmation}_done`) });
      if (confirmation !== "duplicate") focusAfterAction.current = confirmation === "sync" ? "sync" : "publication";
      setConfirmation(undefined);
      if (confirmation === "duplicate") onDuplicate();
    } catch (failure) {
      if (authorized()) {
        setError(failure);
        reportError(failure);
        if (cvHttpStatus(failure) === 409) void detail.refetch();
      }
    } finally {
      lock.current = false;
      if (authorized()) setWorking(false);
    }
  }

  const publicPath = data && cvPublishedVersionPath(data, language);
  const title = cvVersionLabel(data ?? target, t);
  const syncTime = data?.synced_at
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.synced_at))
    : null;
  return (
    <>
      <CvVersionDetailModal open size="lg" title={title}
        titleAction={onRename && data && !unavailable && <CvVersionRenameButton
          label={title} disabled={!canAct} onClick={() => onRename(data)} />}
        onClose={() => { if (!working) onClose(); }} showCloseButton={!working} disableEscapeKeyDown={working}
        subtitle={t("version_preview_context", {
          profile: (data ?? target).profile_name, language: t(`document_language.${language}`),
        })}
        actions={
          <Stack direction="row" useFlexGap sx={versionFooter}>
            {active && !unavailable && data && <>
              <Button variant="outlined" startIcon={<ContentCopyOutlined />} disabled={!canAct}
                onClick={() => ask("duplicate")} sx={versionPanelButton}>{t("version_actions.duplicate")}</Button>
              <Button variant="outlined" color="error" startIcon={<DeleteOutlined />} disabled={!canAct}
                onClick={onDelete} sx={versionPanelButton}>{t("version_delete")}</Button>
            </>}
            <Button variant="contained" startIcon={<EditOutlined />}
              disabled={!canAct} onClick={() => { if (data) onEdit(data, language); }} sx={versionPanelButton}>
              {t("version_actions.edit")}
            </Button>
          </Stack>
        }>
        {detail.isLoading && <CvDocumentLoading minHeight={144} />}
        {detail.error && <Alert severity="error" action={!unavailable && (
          <Button color="inherit" disabled={pending} onClick={() => void detail.refetch()}>{t("core:retry")}</Button>
        )}>{cvPdfErrorMessage(detail.error)}</Alert>}
        {active && !unavailable && data && (
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Stack ref={management} direction="row" useFlexGap sx={versionActionPanel}>
              {publicPath ? (
                <Button component={Link} to={publicPath} data-cv-management="publication"
                  variant="outlined" endIcon={<OpenInNewOutlined />} disabled={!canAct}
                  target="_blank" rel="noopener noreferrer" sx={versionPanelButton}>
                  {t("version_actions.open_public")}
                </Button>
              ) : (
                <Button variant="outlined" startIcon={<PublicOutlined />} disabled={!canAct} data-cv-management="publication"
                  onClick={() => ask("publish")} sx={versionPanelButton}>
                  {t("version_actions.publish")}
                </Button>
              )}
              {data.kind === "profile" && (
                <Button variant="outlined" startIcon={<SyncOutlined />} disabled={!canAct} data-cv-management="sync"
                  onClick={() => ask("sync")} sx={versionPanelButton}>{t("version_actions.sync")}</Button>
              )}
              {publicPath && (
                <Button variant="outlined" color="error" startIcon={<PublicOffOutlined />} disabled={!canAct}
                  onClick={() => ask("unpublish")} sx={versionPanelButton}>
                  {t("version_actions.unpublish")}
                </Button>
              )}
            </Stack>
            {data.kind === "profile" && <Typography variant="body2" color="text.secondary">
              {syncTime ? t("version_actions.synced_at", { date: syncTime }) : t("version_actions.never_synced")}
            </Typography>}
            <CvVersionLanguageSelect languages={languages} value={language} disabled={pending} onChange={setLanguageChoice} />
            {localized.isLoading && <LinearProgress aria-label={t("versions_refreshing")} />}
            {localized.error && <Alert severity="error" action={
              <Button color="inherit" disabled={pending} onClick={() => void localized.refetch()}>{t("core:retry")}</Button>
            }>{cvPdfErrorMessage(localized.error)}</Alert>}
            {selected && (
              <CvSavedTemplatePreview originalTemplate={selected.template} versionNumber={selected.version_number}
                queryKey={[...scope, "version-pdf", selected.id, selected.language, selected.sha256]}
                load={loadPreview} describeError={cvPdfErrorMessage} onError={reportError} disabled={pending} />
            )}
            {selected && selected.kind !== "profile" && <CvRequirements analysis={selected.analysis} />}
          </Stack>
        )}
      </CvVersionDetailModal>
      {confirmation && (
        <ConfirmDialog open autoFocusCancel title={t(`version_actions.${confirmation}`)}
          message={<>
            {t(`version_actions.${confirmation}_confirm`)}
            <Typography component="span" sx={{ display: "block", mt: 1, fontWeight: 700 }}>
              {t("version_action_target", { version: cvVersionLabel(data ?? target, t), profile: (data ?? target).profile_name })}
            </Typography>
          </>} confirmText={t(`version_actions.${confirmation}`)}
          onClose={() => { if (!working) setConfirmation(undefined); }} onConfirm={confirm} isLoading={working}>
          {error !== null && <Alert severity="error" sx={{ mt: 1 }}>{cvPdfErrorMessage(error)}</Alert>}
        </ConfirmDialog>
      )}
    </>
  );
}
