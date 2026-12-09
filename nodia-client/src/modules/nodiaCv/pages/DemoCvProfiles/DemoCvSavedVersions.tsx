import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, LinearProgress, Pagination, Paper, Stack, Typography } from "@mui/material";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import BaseModal from "../../../../components/BaseModal";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import CvPdfReview from "../../components/CvPdfReview";
import { cvVersionLabel } from "../../components/CvSavedVersions/versionPresentation";
import { DemoCvVersionError, deleteDemoCvVersion, listDemoCvVersions, readDemoCvVersion,
  type DemoCvVersionSummary } from "../../infrastructure/demoCvVersions";
import { cvVersionsPageSize } from "../../infrastructure/pdfVersions";
import { ProfileNotice, profileAction } from "./styles";
import useDemoCvLifetime from "./useDemoCvLifetime";

const versionsKey = ["demo", "cv-versions"] as const;
const queryOptions = { gcTime: 0, networkMode: "always", retry: false, meta: { errorNotification: "handled-locally" } } as const;

function errorKey(error: unknown) {
  return error instanceof DemoCvVersionError ? error.key : demoStorageErrorKey(error);
}

export default function DemoCvSavedVersions({ onGoToGeneration }: { onGoToGeneration: () => void }) {
  const { t, i18n } = useTranslation("nodiaCv");
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<DemoCvVersionSummary>();
  const [removing, setRemoving] = useState<DemoCvVersionSummary>();
  const lifetime = useDemoCvLifetime();
  const deleteLock = useRef(false);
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
  const pages = Math.max(1, Math.ceil((versions.data?.length ?? 0) / cvVersionsPageSize));
  const currentPage = Math.min(pages, page);
  const first = (currentPage - 1) * cvVersionsPageSize;
  const rows = versions.data?.slice(first, first + cvVersionsPageSize) ?? [];
  const busy = versions.isFetching || remove.isPending;
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" });
  const listError = versions.isError && errorKey(versions.error);
  const detailError = detail.isError && errorKey(detail.error);
  const deleteError = remove.isError && errorKey(remove.error);
  const saved = detail.data;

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

  function describeVersion(version: DemoCvVersionSummary) {
    return t("version_detail_subtitle", {
      profile: version.profile_name,
      template: t(`pdf_templates.${version.template}`),
      language: t(version.language === "es" ? "generation_spanish" : "generation_english"),
    });
  }

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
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
              <MobileRecordCard key={version.id} title={label} accessibleTitle={label} disabled={busy}
                status={<Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{describeVersion(version)}</Typography>}
                fields={[{ key: "created", label: t("version_created"), value: date.format(new Date(version.created_at)) }]}
                primaryAction={{ key: "open", label: t("version_open"), icon: <VisibilityOutlined />, onClick: () => setOpened(version) }}
                actions={[{ key: "delete", label: t("version_delete"), icon: <DeleteOutlined />, color: "error", onClick: () => {
                  remove.reset();
                  setRemoving(version);
                } }]} />
            );
          })}
          {pages > 1 && <Pagination aria-label={t("versions_pagination")} count={pages} page={currentPage} disabled={busy}
            onChange={(_event, value) => setPage(value)} />}
        </Stack>
      )}
      {opened && active && (
        <BaseModal open size="md" title={cvVersionLabel(opened, t)} subtitle={describeVersion(opened)} onClose={() => setOpened(undefined)}>
          {detail.isLoading && <Skeleton loading name="demo-cv-version"><Paper variant="outlined" sx={{ height: 148 }} /></Skeleton>}
          {detailError && <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={detail.isFetching}
            onClick={() => { void detail.refetch(); }}>{t("core:retry")}</Button>}>{t(detailError)}</Alert>}
          {saved && <CvPdfReview description={saved} bytes={saved.bytes} filename={`cv-general-${saved.version_number}.pdf`} showTextOnOpen />}
        </BaseModal>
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
