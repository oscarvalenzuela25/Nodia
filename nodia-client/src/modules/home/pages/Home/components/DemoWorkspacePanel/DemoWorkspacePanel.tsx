import { useId, useState, type SubmitEvent } from "react";
import { Alert, Button, LinearProgress, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import useDemoWorkspace from "../../../../../../demo/useDemoWorkspace";
import { DEMO_DESTINATIONS } from "../../../../../../routes/demoPolicy";
import { SavedShortcut, ShortcutForm, WorkspaceFooter, WorkspacePanel, WorkspaceTitle } from "./styles";

type ShortcutDraft = { key: string; expectedRevision: string };
type ResetState = "closed" | "open" | "attempted";

const noticeActions: SxProps<Theme> = {
  flexWrap: "wrap",
  "& .MuiAlert-action": { alignItems: "center", paddingBlock: 0 },
};

export default function DemoWorkspacePanel() {
  const { t } = useTranslation();
  const titleId = useId();
  const destinationId = useId();
  const { workspace, loading, refreshing, saving, resetting, readError, writeError, resetError,
    reload, saveShortcut, reset } = useDemoWorkspace();
  const [draft, setDraft] = useState<ShortcutDraft>();
  const [submittedDraft, setSubmittedDraft] = useState<ShortcutDraft>();
  const [resetState, setResetState] = useState<ResetState>("closed");
  const saved = DEMO_DESTINATIONS.find(destination => destination.key === workspace?.shortcutKey);
  const options = DEMO_DESTINATIONS.map(destination => ({ value: destination.key, label: t(destination.labelKey) }));
  const busy = loading || refreshing || saving || resetting;
  const canEdit = !!workspace && !busy && !readError;
  const canReset = !busy && ((!!workspace && !readError) || readError === "invalid");
  const newerRevision = !!workspace && !!draft && draft.expectedRevision !== workspace.revision;
  const draftError = submittedDraft === draft ? writeError : undefined;
  const conflict = !!draft && (newerRevision || draftError === "conflict");
  const canSave = canEdit && !!draft && (!conflict || newerRevision);

  function focusDestination(ownerDocument: Document) {
    ownerDocument.getElementById(destinationId)?.focus();
  }

  function chooseShortcut(key: string | null) {
    if (!canEdit || !workspace || key === null) return;
    setDraft(key === workspace.shortcutKey ? undefined : { key, expectedRevision: draft?.expectedRevision ?? workspace.revision });
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !workspace || !draft) return;
    const owner = event.currentTarget.ownerDocument;
    if (event.currentTarget.contains(owner.activeElement)) focusDestination(owner);
    const expectedRevision = conflict ? workspace.revision : draft.expectedRevision;
    setSubmittedDraft(draft);
    if (await saveShortcut(draft.key, expectedRevision)) setDraft(undefined);
  }

  async function confirmReset() {
    if (!canReset) return;
    setResetState("attempted");
    if (await reset()) {
      setDraft(undefined);
      setResetState("closed");
    }
  }

  return (
    <WorkspacePanel aria-labelledby={titleId}>
      <header>
        <WorkspaceTitle id={titleId}>{t("home:demo_workspace.title")}</WorkspaceTitle>
        <Typography color="text.secondary" variant="body2">
          {t("home:demo_workspace.storage_scope")}
        </Typography>
      </header>
      {(loading || refreshing) && <LinearProgress aria-label={t("home:demo_workspace.loading")} />}
      {(saved || loading) && (
        <SavedShortcut>
          {saved && (
            <>
              <Typography color="text.secondary" variant="body2">
                {t("home:demo_workspace.saved_destination")}
              </Typography>
              <Button component={Link} to={saved.path} variant="text" disabled={busy} endIcon={<ArrowForwardOutlined />}>
                {t("home:demo_workspace.open_shortcut", { destination: t(saved.labelKey) })}
              </Button>
            </>
          )}
        </SavedShortcut>
      )}
      {readError && (
        <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={busy}
          onClick={({ currentTarget }) => {
            focusDestination(currentTarget.ownerDocument);
            reload();
          }}>
          {t("core:retry")}
        </Button>} sx={noticeActions}>
          {t(`home:demo_workspace.errors.${readError}`)}
        </Alert>
      )}
      <ShortcutForm onSubmit={submit} data-pwa-update-draft={draft ? "" : undefined}>
        <SelectSingleInput id={destinationId} label={t("home:demo_workspace.destination")} options={options}
          value={draft?.key ?? workspace?.shortcutKey ?? null} onChange={chooseShortcut}
          clearable={false} disabled={!canEdit} autoFocusSearch={false} />
        <Button type="submit" variant="contained" loading={saving} disabled={!canSave}>
          {t(conflict ? "home:demo_workspace.save_current_revision" : "core:save")}
        </Button>
      </ShortcutForm>
      {conflict && (
        <Alert severity="warning" action={<Button variant="outlined" color="inherit" disabled={busy}
          onClick={({ currentTarget }) => {
            focusDestination(currentTarget.ownerDocument);
            setDraft(undefined);
          }}>{t("home:demo_workspace.discard_draft")}</Button>}
          sx={noticeActions}>
          {t("home:demo_workspace.errors.conflict")}
        </Alert>
      )}
      {draft && draftError && draftError !== "conflict" && (
        <Alert severity="error">{t(`home:demo_workspace.errors.${draftError}`)}</Alert>
      )}
      <WorkspaceFooter>
        <Button variant="text" color="inherit" startIcon={<RestartAltOutlined />} disabled={!canReset}
          onClick={() => setResetState("open")}>
          {t("home:demo_workspace.reset")}
        </Button>
      </WorkspaceFooter>
      <ConfirmDialog open={resetState !== "closed"} title={t("home:demo_workspace.reset_title")}
        message={t("home:demo_workspace.reset_description")} confirmText={t("home:demo_workspace.reset")}
        onConfirm={confirmReset} onClose={() => setResetState("closed")} isLoading={resetting}
        confirmDisabled={!canReset} autoFocusCancel>
        {resetState === "attempted" && resetError && (
          <Alert severity="error" sx={{ mt: 1.5 }}>{t(`home:demo_workspace.errors.${resetError}`)}</Alert>
        )}
      </ConfirmDialog>
    </WorkspacePanel>
  );
}
