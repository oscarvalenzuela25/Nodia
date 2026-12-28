import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, LinearProgress, Stack, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import SyncOutlined from "@mui/icons-material/SyncOutlined";
import CvDocumentLoading from "../../components/CvDocumentLoading";
import CvCatalogLoading from "../../components/CvCatalogLoading";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import CvSavedTemplatePreview from "../../components/CvSavedVersions/CvSavedTemplatePreview";
import CvVersionLanguageSelect from "../../components/CvSavedVersions/CvVersionLanguageSelect";
import CvVersionRenameButton from "../../components/CvSavedVersions/CvVersionRenameButton";
import CvPageNavigation from "../../components/CvPageNavigation";
import CvVersionRecordList from "../../components/CvSavedVersions/CvVersionRecordList";
import { CvVersionDetailModal, versionActionPanel, versionFooter, versionPanelButton } from "../../components/CvSavedVersions/styles";
import { cvVersionLabel, versionOpenId, type VersionReturnTarget } from "../../components/CvSavedVersions/versionPresentation";
import CvVersionNameDialog from "../../components/CvVersionNameDialog";
import { DemoCvPdfError } from "../../infrastructure/demoCvPdfDocument";
import {
  DemoCvVersionError, deleteDemoCvVersion, duplicateDemoCvVersion, listDemoCvVersions,
  readDemoCvPreview, readDemoCvVersion, renameDemoCvVersion, syncDemoCvVersion,
  type DemoCvVersion, type DemoCvVersionSummary,
} from "../../infrastructure/demoCvVersions";
import { cvVersionLanguages, cvVersionsPageSize, type CvVersionLanguage } from "../../infrastructure/pdfVersions";
import { ProfileNotice, profileAction } from "./styles";
import useDemoCvLifetime from "./useDemoCvLifetime";

const versionsKey = ["demo", "cv-versions"] as const;
const queryOptions = { gcTime: 0, networkMode: "always", retry: false, meta: { errorNotification: "handled-locally" } } as const;

function errorKey(error: unknown) {
  if (error instanceof DemoCvVersionError) return error.key;
  if (error instanceof DemoCvPdfError) return `nodiaCv:${error.code}`;
  return demoStorageErrorKey(error);
}

type ContentAction =
  | { kind: "duplicate"; requestKey: string }
  | { kind: "sync" };

type Props = {
  onGoToGeneration: () => void;
  onEdit: (id: string, language: CvVersionLanguage, page: number) => void;
  returnTarget?: VersionReturnTarget;
};

export default function DemoCvSavedVersions({ onGoToGeneration, onEdit, returnTarget }: Props) {
  const { t, i18n } = useTranslation("nodiaCv");
  const client = useQueryClient();
  const [page, setPage] = useState(returnTarget?.page ?? 1);
  const [opened, setOpened] = useState<DemoCvVersionSummary>();
  const [languageChoice, setLanguageChoice] = useState<CvVersionLanguage>();
  const [contentAction, setContentAction] = useState<ContentAction>();
  const [removing, setRemoving] = useState<DemoCvVersionSummary>();
  const [renaming, setRenaming] = useState<DemoCvVersionSummary>();
  const [renameBusy, setRenameBusy] = useState(false);
  const [renameError, setRenameError] = useState<unknown>(null);
  const lifetime = useDemoCvLifetime();
  const deleteLock = useRef(false);
  const renameLock = useRef(false);
  const contentLock = useRef(false);
  const section = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusPending = useRef<{ id: string | null; rename?: boolean; preventScroll?: boolean } | undefined>(
    returnTarget && { id: returnTarget.id },
  );
  const versions = useQuery({
    ...queryOptions,
    queryKey: versionsKey,
    queryFn: ({ signal }) => listDemoCvVersions(signal),
  });
  const openedId = opened?.id;
  const active = Boolean(openedId && versions.data?.some(version => version.id === openedId));
  const detail = useQuery({
    ...queryOptions,
    queryKey: [...versionsKey, openedId] as const,
    queryFn: ({ queryKey, signal }) => readDemoCvVersion(queryKey[2]!, signal),
    enabled: active,
  });
  const remove = useMutation({
    gcTime: 0,
    networkMode: "always",
    retry: false,
    mutationFn: ({ id, signal }: { id: string; signal: AbortSignal }) => deleteDemoCvVersion(id, signal),
  });
  const content = useMutation({
    gcTime: 0,
    networkMode: "always",
    retry: false,
    mutationFn: ({ action, version, signal }: { action: ContentAction; version: DemoCvVersion; signal: AbortSignal }) =>
      action.kind === "duplicate" ? duplicateDemoCvVersion(version.id, action.requestKey, signal) : syncDemoCvVersion(version, signal),
  });
  const pages = Math.max(1, Math.ceil((versions.data?.length ?? 0) / cvVersionsPageSize));
  const currentPage = Math.min(pages, page);
  const first = (currentPage - 1) * cvVersionsPageSize;
  const rows = versions.data?.slice(first, first + cvVersionsPageSize) ?? [];
  const busy = versions.isFetching || remove.isPending || renameBusy || content.isPending;
  const listError = versions.isError && errorKey(versions.error);
  const detailError = detail.isError && errorKey(detail.error);
  const deleteError = remove.isError && errorKey(remove.error);
  const saved = detail.data;
  const openedVersion = saved ?? opened;
  const languages = openedVersion ? cvVersionLanguages(openedVersion) : [];
  const language = languageChoice && languages.includes(languageChoice) ? languageChoice : openedVersion?.language;
  const detailBusy = detail.isFetching || content.isPending;
  const contentError = content.isError && errorKey(content.error);
  const syncTime = saved?.synced_at
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" }).format(new Date(saved.synced_at))
    : null;
  const renameErrorKey = renameError ? errorKey(renameError) : undefined;
  const renameConflict = renameErrorKey === "nodiaCv:version_name_conflict";
  const reportPreviewError = useCallback((error: unknown) => {
    const key = errorKey(error);
    if (key && canUseDemoData()) sileo.error({ title: t(key) });
  }, [t]);

  useEffect(() => {
    if (busy || opened || !focusPending.current) return;
    const frame = requestAnimationFrame(() => {
      const pending = focusPending.current;
      if (!pending) return;
      const { id, rename, preventScroll } = pending;
      const target = id && (rename
        ? section.current?.querySelector<HTMLElement>(`[data-cv-version='${id}'] [data-cv-rename]`)
        : document.getElementById(versionOpenId(id)));
      (target || heading.current)?.focus({ preventScroll });
      focusPending.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, opened, versions.data]);

  function closeDetail() {
    if (contentLock.current) return;
    if (opened) focusPending.current = { id: opened.id, preventScroll: true };
    setOpened(undefined);
  }

  function closeDelete() {
    setRemoving(undefined);
    remove.reset();
  }

  async function deleteVersion() {
    const signal = lifetime.current?.signal;
    if (!removing || !signal || signal.aborted || deleteLock.current || !canUseDemoData()) return;
    deleteLock.current = true;
    try {
      await remove.mutateAsync({ id: removing.id, signal });
      await notifyDemoChange(client);
      if (!signal.aborted && canUseDemoData()) {
        setOpened(current => current?.id === removing.id ? undefined : current);
        focusPending.current = { id: null };
        closeDelete();
        sileo.success({ title: t("version_deleted") });
      }
    } catch (error) {
      const key = errorKey(error);
      if (!signal.aborted && canUseDemoData() && key) sileo.error({ title: t(key) });
    } finally {
      deleteLock.current = false;
    }
  }

  function requestRename(version: DemoCvVersionSummary) {
    setRenameError(null);
    setRenaming(version);
  }

  function requestDelete(version: DemoCvVersionSummary) {
    remove.reset();
    setRemoving(version);
  }

  async function rename(name: string) {
    const signal = lifetime.current?.signal;
    if (!renaming || !signal || signal.aborted || renameLock.current || !canUseDemoData()) return;
    const current = () => !signal.aborted && canUseDemoData();
    renameLock.current = true;
    setRenameBusy(true);
    setRenameError(null);
    try {
      const updated = await renameDemoCvVersion(renaming.id, name, signal);
      await notifyDemoChange(client);
      if (!current()) return;
      setRenaming(undefined);
      sileo.success({ title: t("version_renamed") });
      if (!opened) focusPending.current = { id: updated.id, rename: true, preventScroll: true };
    } catch (error) {
      if (!current()) return;
      setRenameError(error);
      reportPreviewError(error);
    } finally {
      renameLock.current = false;
      if (current()) setRenameBusy(false);
    }
  }

  function askContentAction(kind: ContentAction["kind"]) {
    content.reset();
    setContentAction(kind === "duplicate" ? { kind, requestKey: crypto.randomUUID() } : { kind });
  }

  async function confirmContentAction() {
    const signal = lifetime.current?.signal;
    if (!active || !saved || !contentAction || !signal || signal.aborted || contentLock.current || !canUseDemoData()) return;
    contentLock.current = true;
    try {
      await content.mutateAsync({ action: contentAction, version: saved, signal });
      await notifyDemoChange(client);
      if (!signal.aborted && canUseDemoData()) {
        setContentAction(undefined);
        sileo.success({ title: t(`version_actions.${contentAction.kind}_done`) });
        if (contentAction.kind === "duplicate") {
          setPage(1);
          setOpened(undefined);
          focusPending.current = { id: null };
        }
      }
    } catch (error) {
      if (!signal.aborted && canUseDemoData()) {
        reportPreviewError(error);
        if (error instanceof DemoCvVersionError && error.key === "nodiaCv:stale_version") void detail.refetch();
      }
    } finally {
      contentLock.current = false;
    }
  }

  return (
    <Stack ref={section} spacing={2} sx={{ minWidth: 0 }}>
      <Stack spacing={0.5}>
        <Typography ref={heading} tabIndex={-1} component="h2" variant="h6" sx={{ fontWeight: 750 }}>{t("versions_title")}</Typography>
        <Typography color="text.secondary" variant="body2">{t("demo_versions_description")}</Typography>
      </Stack>
      {listError && <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={busy}
        onClick={() => { void versions.refetch(); }}>{t("core:retry")}</Button>}>{t(listError)}</Alert>}
      {versions.isLoading && <CvCatalogLoading list="versions" />}
      {versions.data && versions.isFetching && <LinearProgress aria-label={t("versions_refreshing")} />}
      {versions.data?.length === 0 && !versions.isError && (
        <ProfileNotice variant="outlined">
          <DescriptionOutlined color="primary" sx={{ alignSelf: "center" }} />
          <Typography component="h3" variant="h6">{t("versions_empty")}</Typography>
          <Typography color="text.secondary">{t("versions_empty_description")}</Typography>
          <Button variant="contained" sx={profileAction} onClick={onGoToGeneration}>{t("versions_go_generate")}</Button>
        </ProfileNotice>
      )}
      <CvVersionRecordList versions={rows} busy={busy} onOpen={version => {
        setLanguageChoice(undefined);
        setContentAction(undefined);
        setOpened(version);
      }} onRename={requestRename} onDelete={requestDelete} pagination={pages > 1 && (
        <CvPageNavigation label={t("versions_pagination")} page={currentPage} pageCount={pages}
          disabled={busy} onPageChange={setPage} />
      )} />
      {openedVersion && active && language && (
        <CvVersionDetailModal open size="lg" title={cvVersionLabel(openedVersion, t)}
          titleAction={saved && !detailError && <CvVersionRenameButton label={cvVersionLabel(saved, t)}
            disabled={detailBusy} onClick={() => requestRename(saved)} />}
          onClose={closeDetail}
          showCloseButton={!content.isPending} disableEscapeKeyDown={content.isPending}
          subtitle={t("version_preview_context", { profile: openedVersion.profile_name, language: t(`document_language.${language}`) })}
          actions={<Stack direction="row" useFlexGap sx={versionFooter}>
            {saved && !detailError && <>
              <Button variant="outlined" startIcon={<ContentCopyOutlined />} sx={versionPanelButton}
                disabled={detailBusy} onClick={() => askContentAction("duplicate")}>{t("version_actions.duplicate")}</Button>
              <Button variant="outlined" color="error" startIcon={<DeleteOutlined />} sx={versionPanelButton}
                disabled={detailBusy || remove.isPending} onClick={() => requestDelete(saved)}>{t("version_delete")}</Button>
            </>}
            <Button variant="contained" startIcon={<EditOutlined />} sx={profileAction}
              disabled={detailBusy || !saved || Boolean(detailError)} onClick={() => onEdit(openedVersion.id, language, currentPage)}>
              {t("version_actions.edit")}
            </Button>
          </Stack>}>
          {detail.isLoading && <CvDocumentLoading minHeight={148} />}
          {detailError && <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={detailBusy}
            onClick={() => { void detail.refetch(); }}>{t("core:retry")}</Button>}>{t(detailError)}</Alert>}
          {saved && !detailError && (
            <Stack spacing={2} sx={{ minWidth: 0 }}>
              <Stack direction="row" useFlexGap sx={versionActionPanel}>
                <Button variant="outlined" startIcon={<SyncOutlined />} sx={versionPanelButton}
                  disabled={detailBusy} onClick={() => askContentAction("sync")}>{t("version_actions.sync")}</Button>
                <Typography variant="body2" color="text.secondary">
                  {syncTime ? t("version_actions.synced_at", { date: syncTime }) : t("version_actions.never_synced")}
                </Typography>
              </Stack>
              <CvVersionLanguageSelect languages={languages} value={language} disabled={detailBusy} onChange={setLanguageChoice} />
              <CvSavedTemplatePreview key={saved.id} local originalTemplate={saved.template} versionNumber={saved.version_number}
                queryKey={[...versionsKey, "preview", saved.id, saved.content_revision, language, saved.sha256, saved.alternate_sha256]}
                load={(template, signal) => readDemoCvPreview(saved, language, template, signal)}
                describeError={error => t(errorKey(error) ?? "core:server_error_toast")} onError={reportPreviewError}
                disabled={detailBusy} />
            </Stack>
          )}
        </CvVersionDetailModal>
      )}
      {contentAction && active && (
        <ConfirmDialog open autoFocusCancel title={t(`version_actions.${contentAction.kind}`)}
          message={<>
            {t(`version_actions.${contentAction.kind}_confirm`)}
            {openedVersion && <Typography component="span" sx={{ display: "block", mt: 1, fontWeight: 700 }}>
              {t("version_action_target", { version: cvVersionLabel(openedVersion, t), profile: openedVersion.profile_name })}
            </Typography>}
          </>}
          confirmText={t(`version_actions.${contentAction.kind}`)}
          onClose={() => { if (!contentLock.current) setContentAction(undefined); }}
          onConfirm={confirmContentAction} isLoading={content.isPending}>
          {contentError && <Alert severity="error" sx={{ mt: 1.5 }}>{t(contentError)}</Alert>}
        </ConfirmDialog>
      )}
      {renaming && (
        <CvVersionNameDialog mode="rename" initialName={cvVersionLabel(renaming, t)} busy={renameBusy}
          context={t("version_action_target", { version: cvVersionLabel(renaming, t), profile: renaming.profile_name })}
          fieldError={renameConflict ? t("version_name_conflict") : null}
          error={renameErrorKey && !renameConflict ? t(renameErrorKey) : null}
          onSubmit={rename} onClose={() => setRenaming(undefined)} />
      )}
      {removing && (
        <ConfirmDialog open title={t("version_delete")}
          message={t("version_delete_message", { version: cvVersionLabel(removing, t), profile: removing.profile_name })}
          confirmText={t("version_delete")} onClose={closeDelete} onConfirm={deleteVersion}
          isLoading={remove.isPending} autoFocusCancel>
          {deleteError && <Alert severity="error" sx={{ mt: 1.5 }}>{t(deleteError)}</Alert>}
        </ConfirmDialog>
      )}
    </Stack>
  );
}
