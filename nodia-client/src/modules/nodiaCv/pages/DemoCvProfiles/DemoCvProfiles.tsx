import { useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, LinearProgress, Paper, Stack, Tab, Typography, useMediaQuery, useTheme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import PersonOutline from "@mui/icons-material/PersonOutlineOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import { ProductHeading } from "../../../../theme/productBrand";
import ProfileEditor from "../../components/ProfileEditor/ProfileEditor";
import ProfilesList from "../../components/ProfilesList/ProfilesList";
import { demoCvProfilesKey, DemoProfileError, readDemoProfile, readDemoProfiles, writeDemoProfile } from "../../infrastructure/demoProfiles";
import { emptyProfile, profileEditorValues, profilesPageSize, type ProfileInput, type ProfileRecord, type ProfileSummary } from "../../infrastructure/profileSchema";
import { ProfileNotice, ProfilesHeader, profileAction } from "./styles";
import { CvWorkspace, CvWorkspaceHeader, CvWorkspacePanel, CvWorkspaceTabs } from "../NodiaCv/styles";
import { useProfileFocusRestore } from "../NodiaCv/useProfileFocusRestore";
import DemoCvGeneration from "./DemoCvGeneration";
import DemoCvEditor from "./DemoCvEditor";
import DemoCvSavedVersions from "./DemoCvSavedVersions";
import type { CvGenerationHandle } from "../../components/CvGeneration/CvGeneration";
import type { CvVersionLanguage } from "../../infrastructure/pdfVersions";

const tabs = [
  { value: "profiles", icon: PersonOutline },
  { value: "generate", icon: AutoAwesomeOutlined },
  { value: "saved", icon: ArticleOutlined },
] as const;
type Panel = (typeof tabs)[number]["value"];
type EditorTarget = { kind: "create" } | { kind: "edit" | "copy"; profile: ProfileRecord };
type LoginState = { demoReturnPath: string };

function failureKey(error: unknown) {
  return error instanceof DemoProfileError ? error.key : demoStorageErrorKey(error);
}

function DemoProfileList() {
  const { t } = useTranslation("nodiaCv");
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<EditorTarget>();
  const [removing, setRemoving] = useState<ProfileSummary>();
  const [removeOpen, setRemoveOpen] = useState(false);
  const deleting = useRef(false);
  const removed = useRef(false);
  const profiles = useQuery({
    queryKey: demoCvProfilesKey, queryFn: ({ signal }) => readDemoProfiles(signal),
    gcTime: 0, networkMode: "always", retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const write = useMutation({
    // React Query passes its own context as a second argument to mutationFn.
    mutationFn: (command: Parameters<typeof writeDemoProfile>[0]) => writeDemoProfile(command),
    gcTime: 0, networkMode: "always", retry: false,
    onSuccess: async (_result, command) => {
      await notifyDemoChange(client);
      if (canUseDemoData()) sileo.success({ title: t(command.kind === "delete" ? "profile_deleted" : "profile_saved") });
    },
    onError: async error => {
      const key = failureKey(error);
      if (!canUseDemoData() || !key) return;
      sileo.error({ title: t(key) });
      if (error instanceof DemoProfileError && error.code === "conflict") {
        await client.invalidateQueries({ queryKey: demoCvProfilesKey });
      }
    },
  });

  const count = profiles.data?.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(count / profilesPageSize));
  if (profiles.data && page > pageCount) setPage(pageCount);
  const currentPage = Math.min(page, pageCount);
  const busy = profiles.isPending || profiles.isFetching || profiles.isError || write.isPending;
  const { listRef, titleRef, createRef, returnTo } = useProfileFocusRestore(
    profiles.isLoading || profiles.isFetching || write.isPending || Boolean(editor || removing),
  );
  const pageItems = (profiles.data ?? []).slice((currentPage - 1) * profilesPageSize, currentPage * profilesPageSize);
  const cancel = () => {
    if (editor) returnTo(editor.kind === "create" ? "create" : { id: editor.profile.id, action: editor.kind });
    setEditor(undefined);
    write.reset();
  };
  const create = () => setEditor({ kind: "create" });
  const open = (kind: "edit" | "copy", summary: ProfileSummary) => {
    const profile = profiles.data?.find(record => record.id === summary.id);
    if (profile) setEditor({ kind, profile });
  };
  const describeFailure = (error: unknown) => ({
    message: t(failureKey(error) ?? "core:demo_storage_errors.failed"),
    conflict: error instanceof DemoProfileError && error.key === "nodiaCv:stale_profile",
  });
  const save = async (input: ProfileInput, intent: { requestKey: string } | Pick<ProfileRecord, "id" | "revision">) => {
    if ("requestKey" in intent) {
      await write.mutateAsync({ kind: "create", requestKey: intent.requestKey, input });
      setPage(1);
    } else {
      await write.mutateAsync({ kind: "update", ...intent, input });
    }
    cancel();
  };
  const remove = async () => {
    if (!removing || deleting.current) return;
    deleting.current = true;
    try {
      await write.mutateAsync({ kind: "delete", id: removing.id, revision: removing.revision });
      removed.current = true;
      setRemoveOpen(false);
    } catch {
      // Keep the confirmation and describe the mutation error in its content.
    } finally {
      deleting.current = false;
    }
  };
  const finishRemoval = () => {
    if (removing) returnTo(removed.current ? "title" : { id: removing.id, action: "delete" });
    removed.current = false;
    setRemoving(undefined);
    write.reset();
  };
  const editorTitle = editor?.kind === "edit" ? t("edit_profile") : editor?.kind === "copy" ? t("duplicate_profile") : t("new_profile");
  const copying = editor?.kind === "copy" ? t("copy_name", { name: Array.from(editor.profile.profile_name).slice(0, 95).join("") }) : undefined;
  const editing = editor?.kind === "edit" ? editor.profile : undefined;
  const deleteError = removing && failureKey(write.error);
  const deleteConflict = write.error instanceof DemoProfileError && write.error.code === "conflict";
  const readError = profiles.isError && failureKey(profiles.error);

  return (
    <>
      <ProfilesHeader>
        <Box>
          <Typography ref={titleRef} tabIndex={-1} component="h2" variant="h6" sx={{ fontWeight: 700 }}>{t("profiles_title")}</Typography>
          <Typography color="text.secondary" variant="body2">{t("demo_profiles_description")}</Typography>
        </Box>
        <Button ref={createRef} variant="contained" startIcon={<AddOutlined />} disabled={busy} sx={profileAction} onClick={create}>
          {t("new_profile")}
        </Button>
      </ProfilesHeader>
      {readError && (
        <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={profiles.isFetching} onClick={() => { void profiles.refetch(); }}>
          {t("core:retry")}
        </Button>}>{t(readError)}</Alert>
      )}
      {profiles.isLoading && <Skeleton loading name="demo-cv-profiles"><Paper variant="outlined" sx={{ height: 168 }} /></Skeleton>}
      {profiles.data && profiles.isFetching && <LinearProgress aria-label={t("updating_profiles")} />}
      {profiles.data && count === 0 && !profiles.isError &&
        <ProfileNotice variant="outlined">
          <PersonOutline color="primary" sx={{ alignSelf: "center" }} />
          <Typography component="h3" variant="h6">{t("empty_profiles")}</Typography>
          <Typography color="text.secondary">{t("demo_empty_profiles")}</Typography>
        </ProfileNotice>}
      {count > 0 && <ProfilesList ref={listRef} demo data={pageItems} page={currentPage} pages={pageCount} disabled={busy}
        onChangePage={setPage} onEdit={profile => open("edit", profile)} onCopy={profile => open("copy", profile)}
        onDelete={profile => { setRemoving(profile); setRemoveOpen(true); }} />}
      {editor && <ProfileEditor title={editorTitle} values={editor.kind === "create" ? emptyProfile : profileEditorValues(editor.profile, copying)}
        editing={editing} onClose={cancel} onSave={save} onReload={editing ? () => readDemoProfile(editing.id) : undefined}
        describeFailure={describeFailure} />}
      {removing && <ConfirmDialog open={removeOpen} title={t("delete_profile")} message={t("demo_delete_profile_message", { name: removing.profile_name })}
        confirmText={t("delete_profile")} onClose={() => setRemoveOpen(false)} onConfirm={remove}
        onExited={finishRemoval} autoFocusCancel closeOnEscape
        isLoading={write.isPending} confirmDisabled={deleteConflict}>
        {deleteError && <Alert severity="error" sx={{ mt: 1.5 }}>
          {t(deleteError)}
          {deleteConflict && <Typography variant="body2">{t("review_delete_again")}</Typography>}
        </Alert>}
      </ConfirmDialog>}
    </>
  );
}

export default function DemoCvProfiles({ loginState }: { loginState: LoginState }) {
  const { t } = useTranslation("nodiaCv");
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const id = useId();
  const [tab, setTab] = useState<Panel>("profiles");
  const [editing, setEditing] = useState<{ id: string; language: CvVersionLanguage }>();
  const [returnTarget, setReturnTarget] = useState<{ id: string; page: number }>();
  const generation = useRef<CvGenerationHandle>(null);
  const openPanel = (next: Panel, focusPanel = true) => {
    if (tab === "saved" || next === "profiles") setReturnTarget(undefined);
    if (next !== "generate") setEditing(undefined);
    setTab(next);
    if (focusPanel && !(next === "saved" && returnTarget)) {
      requestAnimationFrame(() => document.getElementById(`${id}-panel-${next}`)?.focus());
    }
  };
  const changeTab = (next: string | null) => {
    if (next !== "profiles" && next !== "generate" && next !== "saved") return;
    if (next === tab) return;
    if (editing && generation.current) generation.current.leave(() => openPanel(next, false));
    else openPanel(next, false);
  };
  return (
    <CvWorkspace aria-labelledby={`${id}-title`}>
      <CvWorkspaceHeader>
        <ProductHeading id={`${id}-title`}>{t("title")}</ProductHeading>
        <Typography color="text.secondary">{t("intro")}</Typography>
      </CvWorkspaceHeader>
      {narrow ? <SelectSingleInput label={t("navigation")} value={tab} onChange={changeTab} clearable={false}
        options={tabs.map(({ value }) => ({ value, label: t(`tabs.${value}`) }))} /> :
        <CvWorkspaceTabs value={tab} onChange={(_event, value: string) => changeTab(value)} aria-label={t("navigation")}>
          {tabs.map(({ value, icon: Icon }) => (
            <Tab key={value} value={value} type="button" label={t(`tabs.${value}`)} icon={<Icon fontSize="small" />} iconPosition="start"
              id={`${id}-tab-${value}`} aria-controls={`${id}-panel-${value}`} />
          ))}
        </CvWorkspaceTabs>}
      {tabs.map(({ value }) => (
        <CvWorkspacePanel key={value} hidden={value !== tab} id={`${id}-panel-${value}`} tabIndex={0} role={narrow ? "region" : "tabpanel"}
          aria-label={narrow ? t(`tabs.${value}`) : undefined} aria-labelledby={narrow ? undefined : `${id}-tab-${value}`}>
          {value === tab && value === "profiles" && <Stack spacing={2.5}><DemoProfileList /></Stack>}
          {value === tab && value === "generate" && (editing ? (
            <DemoCvEditor key={editing.id} ref={generation} id={editing.id} language={editing.language}
              onLanguage={language => setEditing({ id: editing.id, language })} onBack={() => openPanel("saved")} />
          ) : (
            <DemoCvGeneration loginState={loginState} onOpenProfiles={() => openPanel("profiles")} onOpenVersions={() => openPanel("saved")} />
          ))}
          {value === tab && value === "saved" && <DemoCvSavedVersions onGoToGeneration={() => openPanel("generate")}
            returnTarget={returnTarget} onEdit={(versionId, language, page) => {
              setEditing({ id: versionId, language });
              openPanel("generate");
              setReturnTarget({ id: versionId, page });
            }} />}
        </CvWorkspacePanel>
      ))}
    </CvWorkspace>
  );
}
