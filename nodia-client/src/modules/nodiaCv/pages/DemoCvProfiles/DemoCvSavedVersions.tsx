import { useCallback, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, LinearProgress, Pagination, Paper, Stack, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import SyncOutlined from "@mui/icons-material/SyncOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import BaseModal from "../../../../components/BaseModal";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import CvSavedTemplatePreview from "../../components/CvSavedVersions/CvSavedTemplatePreview";
import CvVersionLanguageSelect from "../../components/CvSavedVersions/CvVersionLanguageSelect";
import CvVersionRenameButton from "../../components/CvSavedVersions/CvVersionRenameButton";
import { versionActionPanel, versionPanelButton } from "../../components/CvSavedVersions/styles";
import { cvVersionLabel } from "../../components/CvSavedVersions/versionPresentation";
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
  onEdit: (id: string, language: CvVersionLanguage) => void;
};

export default function DemoCvSavedVersions({ onGoToGeneration, onEdit }: Props) {
  const { t, i18n } = useTranslation("nodiaCv");
  const client = useQueryClient();
  const [page, setPage] = useState(1);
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
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" });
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
        closeDelete();
        sileo.success({ title: t("version_deleted") });
        requestAnimationFrame(() => heading.current?.focus());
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
      requestAnimationFrame(() => section.current?.querySelector<HTMLElement>(
        `[data-cv-version='${updated.id}'] [data-cv-rename]`,
      )?.focus());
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
          requestAnimationFrame(() => heading.current?.focus());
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

  function describeVersion(version: DemoCvVersionSummary) {
    const versionLanguages = cvVersionLanguages(version).map(candidate => t(`document_language.${candidate}`));
    return t("version_detail_subtitle", {
      profile: version.profile_name,
      template: t(`pdf_templates.${version.template}`),
      language: new Intl.ListFormat(i18n.resolvedLanguage).format(versionLanguages),
    });
  }

  return (
    <Stack ref={section} spacing={2} sx={{ minWidth: 0 }}>
      <Stack spacing={0.5}>
        <Typography ref={heading} tabIndex={-1} component="h2" variant="h6" sx={{ fontWeight: 750 }}>{t("versions_title")}</Typography>
        <Typography color="text.secondary" variant="body2">{t("demo_versions_description")}</Typography>
      </Stack>
      {listError && <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={busy}
        onClick={() => { void versions.refetch(); }}>{t("core:retry")}</Button>}>{t(listError)}</Alert>}
      {versions.isLoading && <Skeleton loading name="demo-cv-versions"><Paper variant="outlined" sx={{ height: 168 }} /></Skeleton>}
      {versions.data && versions.isFetching && <LinearProgress aria-label={t("versions_refreshing")} />}
      {versions.data?.length === 0 && !versions.isError && (
        <ProfileNotice variant="outlined">
          <DescriptionOutlined color="primary" sx={{ alignSelf: "center" }} />
          <Typography component="h3" variant="h6">{t("versions_empty")}</Typography>
          <Typography color="text.secondary">{t("versions_empty_description")}</Typography>
          <Button variant="contained" sx={profileAction} onClick={onGoToGeneration}>{t("versions_go_generate")}</Button>
        </ProfileNotice>
      )}
      {rows.length > 0 && (
        <Stack spacing={1.5}>
          {rows.map(version => {
            const label = cvVersionLabel(version, t);
            return (
              <Box key={version.id} data-cv-version={version.id}>
                <MobileRecordCard title={label} accessibleTitle={label} disabled={busy}
                  leadingAction={<CvVersionRenameButton label={label} disabled={busy} onClick={() => requestRename(version)} />}
                  status={<Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{describeVersion(version)}</Typography>}
                  fields={[{ key: "created", label: t("version_created"), value: date.format(new Date(version.created_at)) }]}
                  primaryAction={{ key: "open", label: t("version_open"), icon: <VisibilityOutlined />, onClick: () => {
                    setLanguageChoice(undefined);
                    setContentAction(undefined);
                    setOpened(version);
                  } }}
                  actions={[{ key: "delete", label: t("version_delete"), icon: <DeleteOutlined />, color: "error", onClick: () => {
                    remove.reset();
                    setRemoving(version);
                  } }]} />
              </Box>
            );
          })}
          {pages > 1 && <Pagination aria-label={t("versions_pagination")} count={pages} page={currentPage} disabled={busy}
            onChange={(_event, value) => setPage(value)} />}
        </Stack>
      )}
      {openedVersion && active && language && (
        <BaseModal open size="lg" title={cvVersionLabel(openedVersion, t)}
          onClose={() => { if (!contentLock.current) setOpened(undefined); }}
          showCloseButton={!content.isPending} disableEscapeKeyDown={content.isPending}
          subtitle={t("version_preview_context", { profile: openedVersion.profile_name, language: t(`document_language.${language}`) })}
          actions={<Stack direction={{ xs: "column", sm: "row" }} sx={{ width: "100%", gap: 1, flexWrap: "wrap" }}>
            <Button variant="contained" startIcon={<EditOutlined />} sx={profileAction}
              disabled={detailBusy || !saved || Boolean(detailError)} onClick={() => onEdit(openedVersion.id, language)}>
              {t("version_actions.edit")}
            </Button>
            <Button variant="outlined" startIcon={<ContentCopyOutlined />} sx={profileAction}
              disabled={detailBusy || !saved || Boolean(detailError)} onClick={() => askContentAction("duplicate")}>
              {t("version_actions.duplicate")}
            </Button>
          </Stack>}>
          {detail.isLoading && <Skeleton loading name="demo-cv-version"><Paper variant="outlined" sx={{ height: 148 }} /></Skeleton>}
          {detailError && <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={detailBusy}
            onClick={() => { void detail.refetch(); }}>{t("core:retry")}</Button>}>{t(detailError)}</Alert>}
          {saved && !detailError && (
            <Stack spacing={2} sx={{ minWidth: 0 }}>
              <Stack direction={{ xs: "column", sm: "row" }} useFlexGap
                sx={[versionActionPanel, { alignItems: { sm: "center" } }]}>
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
        </BaseModal>
      )}
      {contentAction && active && (
        <ConfirmDialog open autoFocusCancel title={t(`version_actions.${contentAction.kind}`)}
          message={t(`version_actions.${contentAction.kind}_confirm`)}
          confirmText={t(`version_actions.${contentAction.kind}`)}
          onClose={() => { if (!contentLock.current) setContentAction(undefined); }}
          onConfirm={confirmContentAction} isLoading={content.isPending}>
          {contentError && <Alert severity="error" sx={{ mt: 1.5 }}>{t(contentError)}</Alert>}
        </ConfirmDialog>
      )}
      {renaming && (
        <CvVersionNameDialog mode="rename" initialName={cvVersionLabel(renaming, t)} busy={renameBusy}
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
