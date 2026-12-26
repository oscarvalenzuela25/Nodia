import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { Skeleton } from "boneyard-js/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import useAuthStore from "../../../../store/authStore";
import { useCvHttpNotice } from "../../infrastructure/generations";
import { cvPdfErrorMessage, isCvVersionNameConflict, notifyCvPdfError } from "../../infrastructure/pdfFeedback";
import { cvVersionsPageSize, deleteCvVersion, listCvVersions, readCvVersion, renameCvVersion, type CvVersionDetail, type CvVersionLanguage, type CvVersionSummary } from "../../infrastructure/pdfVersions";
import { profileAccessDenied, useProfileScope } from "../../infrastructure/profiles";
import { cvHttpStatus } from "../../infrastructure/useCvGenerationWorkflow";
import { cvPrimaryHover } from "../CvGeneration/styles";
import CvPageNavigation from "../CvPageNavigation";
import CvVersionNameDialog from "../CvVersionNameDialog";
import CvSavedVersionDetail from "./CvSavedVersionDetail";
import CvVersionRecordList from "./CvVersionRecordList";
import { cvVersionLabel, versionOpenId, type VersionReturnTarget } from "./versionPresentation";

const touch = { minWidth: 44, minHeight: 44 };
type Props = {
  onDenial: () => void;
  onGoToGeneration: () => void;
  onEdit: (version: CvVersionSummary, language: CvVersionLanguage, page: number) => void;
  returnTarget?: VersionReturnTarget;
};

export default function CvSavedVersions({ onDenial, onGoToGeneration, onEdit, returnTarget }: Props) {
  const { t } = useTranslation("nodiaCv");
  const { scope, active } = useProfileScope();
  const cache = useQueryClient();
  const [page, setPage] = useState(returnTarget?.page ?? 1);
  const [opened, setOpened] = useState<CvVersionSummary | null>(null);
  const [target, setTarget] = useState<CvVersionSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [renaming, setRenaming] = useState<CvVersionSummary | null>(null);
  const [renameBusy, setRenameBusy] = useState(false);
  const [renameError, setRenameError] = useState<unknown>(null);
  const lock = useRef(false);
  const renameLock = useRef(false);
  const section = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusPending = useRef<{ id: string | null; action: "open" | "rename"; preventScroll?: boolean } | undefined>(
    returnTarget && { id: returnTarget.id, action: "open" },
  );
  const versions = useQuery({
    queryKey: [...scope, "versions", page] as const,
    queryFn: ({ queryKey, signal }) => listCvVersions(queryKey[4], { version: queryKey[2], signal }),
    enabled: active,
    retry: false,
    gcTime: 0,
  });
  useCvHttpNotice(versions.error, onDenial);
  const denied = profileAccessDenied(versions.error);
  const data = denied ? undefined : versions.data;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / cvVersionsPageSize));
  if (data && page > pages) setPage(pages);
  const busy = versions.isFetching || deleting || renameBusy;
  const valid = () => {
    const state = useAuthStore.getState();
    return state.user?.id === scope[1] && state.sessionVersion === scope[2];
  };

  useEffect(() => {
    if (busy || opened || focusPending.current === undefined) return;
    const frame = requestAnimationFrame(() => {
      const pending = focusPending.current;
      if (!pending) return;
      const { id, action, preventScroll } = pending;
      const row = id ? section.current?.querySelector(`[data-cv-version='${id}']`) : null;
      const candidate = action === "open" && id
        ? document.getElementById(versionOpenId(id))
        : row?.querySelector<HTMLElement>("[data-cv-rename]");
      (candidate ?? heading.current)?.focus({ preventScroll });
      focusPending.current = undefined;
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, data, opened]);

  function closeDetail() {
    if (opened) focusPending.current = { id: opened.id, action: "open", preventScroll: true };
    setOpened(null);
  }

  const onDetailMissing = useCallback(() => {
    setOpened(null);
    focusPending.current = { id: null, action: "open" };
    void cache.invalidateQueries({ queryKey: scope.concat("versions") });
  }, [cache, scope]);
  const onDuplicate = () => {
    focusPending.current = { id: null, action: "open" };
    setPage(1);
    setOpened(null);
  };
  const requestRemoval = (version: CvVersionSummary) => {
    setDeleteError(null);
    setTarget(version);
  };
  const remove = async () => {
    if (lock.current || !target) return;
    lock.current = true;
    setDeleting(true);
    setDeleteError(null);
    const context = { version: scope[2] };
    let wasDeleted = true;
    try {
      try {
        await deleteCvVersion(target.id, context);
      } catch (error) {
        if (cvHttpStatus(error) !== 404) throw error;
        // Only an authorized GET can reconcile a missing result from an earlier deletion.
        try {
          await readCvVersion(target.id, context);
          throw error;
        } catch (lookup) {
          if (lookup === error || cvHttpStatus(lookup) !== 404) throw lookup;
          wasDeleted = false;
        }
      }
      if (!valid()) return;
      const index = data?.items.findIndex(({ id }) => id === target.id) ?? -1;
      const neighbor = index >= 0 ? data?.items[index + 1] ?? data?.items[index - 1] : undefined;
      focusPending.current = { id: neighbor?.id ?? null, action: "open" };
      setOpened((current) => current?.id === target.id ? null : current);
      setTarget(null);
      if (page > 1 && data?.items.length === 1) setPage(page - 1);
      void cache.removeQueries({ queryKey: [...scope, "version", target.id], type: "inactive" });
      void cache.removeQueries({ queryKey: [...scope, "version-pdf", target.id], type: "inactive" });
      await cache.invalidateQueries({ queryKey: [...scope, "versions"] });
      if (valid()) sileo.success({ title: t(wasDeleted ? "version_deleted" : "version_absent") });
    } catch (error) {
      if (!valid()) return;
      setDeleteError(error);
      notifyCvPdfError(error, onDenial);
    } finally {
      lock.current = false;
      if (valid()) setDeleting(false);
    }
  };

  function requestRename(version: CvVersionSummary) {
    setRenameError(null);
    setRenaming(version);
  }

  async function rename(name: string) {
    if (!renaming || !active || renameLock.current) return;
    renameLock.current = true;
    setRenameBusy(true);
    setRenameError(null);
    try {
      const updated = await renameCvVersion(renaming.id, name, { version: scope[2] });
      if (!valid()) return;
      cache.setQueriesData<CvVersionDetail>({ queryKey: [...scope, "version", updated.id] }, current =>
        current && { ...current, name: updated.name });
      await cache.invalidateQueries({ queryKey: [...scope, "versions"] });
      if (!valid()) return;
      if (!opened) focusPending.current = { id: updated.id, action: "rename", preventScroll: true };
      setOpened(current => current?.id === updated.id ? { ...current, name: updated.name } : current);
      setRenaming(null);
      sileo.success({ title: t("version_renamed") });
    } catch (error) {
      if (!valid()) return;
      setRenameError(error);
      notifyCvPdfError(error, onDenial);
    } finally {
      renameLock.current = false;
      if (valid()) setRenameBusy(false);
    }
  }

  const renameConflict = isCvVersionNameConflict(renameError);
  if (denied) return null;
  return (
    <Stack ref={section} spacing={2} sx={{ minWidth: 0 }}>
      <Stack spacing={0.5}>
        <Typography ref={heading} tabIndex={-1} component="h2" variant="h6" sx={{ fontWeight: 750 }}>{t("versions_title")}</Typography>
        <Typography color="text.secondary" variant="body2">{t("versions_subtitle")}</Typography>
      </Stack>
      <QueryErrorAlert isError={versions.isError} isFetching={versions.isFetching} onRetry={versions.refetch} retryVariant="outlined" />
      {versions.isLoading && !data && <Skeleton loading name="nodia-cv-versions"><Paper variant="outlined" sx={{ height: 168 }} /></Skeleton>}
      {data && versions.isFetching && <LinearProgress aria-label={t("versions_refreshing")} />}
      {data && !data.total && (
        <Stack component={Paper} variant="outlined" spacing={1} sx={{ p: { xs: 2, sm: 4 }, alignItems: { xs: "stretch", sm: "center" }, textAlign: "center" }}>
          <DescriptionOutlined color="primary" sx={{ alignSelf: "center" }} />
          <Typography component="h3" variant="h6">{t("versions_empty")}</Typography>
          <Typography color="text.secondary">{t("versions_empty_description")}</Typography>
          <Button variant="contained" disabled={busy} sx={[touch, cvPrimaryHover]} onClick={onGoToGeneration}>{t("versions_go_generate")}</Button>
        </Stack>
      )}
      <CvVersionRecordList versions={data?.items ?? []} busy={busy} showPublic={active && !versions.isError}
        onOpen={setOpened} onRename={requestRename} onDelete={requestRemoval}
        pagination={pages > 1 && (
          <CvPageNavigation label={t("versions_pagination")} page={page} pageCount={pages}
            disabled={busy} onPageChange={setPage} />
        )} />
      {opened && <CvSavedVersionDetail key={opened.id} target={opened} onClose={closeDetail}
        onMissing={onDetailMissing} onDuplicate={onDuplicate}
        onDelete={() => requestRemoval(opened)} onRename={requestRename} onDenial={onDenial}
        onEdit={(version, language) => onEdit(version, language, page)} />}
      {renaming && (
        <CvVersionNameDialog mode="rename" initialName={cvVersionLabel(renaming, t)} busy={renameBusy}
          context={t("version_action_target", { version: cvVersionLabel(renaming, t), profile: renaming.profile_name })}
          fieldError={renameConflict ? t("version_name_conflict") : null}
          error={renameError && !renameConflict ? cvPdfErrorMessage(renameError) : null}
          onSubmit={rename} onClose={() => setRenaming(null)} />
      )}
      {target && (
        <ConfirmDialog open title={t("version_delete")} confirmText={t("version_delete")}
          message={t("version_delete_message", { version: cvVersionLabel(target, t), profile: target.profile_name })}
          onClose={() => { setTarget(null); setDeleteError(null); }} onConfirm={remove} isLoading={deleting} autoFocusCancel>
          {deleteError !== null && <Alert severity="error" sx={{ mt: 1 }}>{cvPdfErrorMessage(deleteError)}</Alert>}
        </ConfirmDialog>
      )}
    </Stack>
  );
}
