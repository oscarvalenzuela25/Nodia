import { useId, useState, type SubmitEvent } from "react";
import { Alert, Button, LinearProgress, Typography } from "@mui/material";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import useDemoWorkspace from "../../../../../../demo/useDemoWorkspace";
import { DEMO_DESTINATIONS } from "../../../../../../routes/demoPolicy";
import { ShortcutForm, WorkspaceActions, WorkspaceHeader, WorkspacePanel } from "./styles";

type ShortcutDraft = { key: string; expectedRevision: string };
type ResetState = "closed" | "open" | "attempted";

export default function DemoWorkspacePanel() {
  const { t } = useTranslation();
  const titleId = useId();
  const { workspace, loading, refreshing, saving, resetting, readError, writeError, resetError,
    reload, saveShortcut, reset } = useDemoWorkspace();
  const [draft, setDraft] = useState<ShortcutDraft>();
  const [resetState, setResetState] = useState<ResetState>("closed");
  const saved = DEMO_DESTINATIONS.find(destination => destination.key === workspace?.shortcutKey);
  const options = DEMO_DESTINATIONS.map(destination => ({ value: destination.key, label: t(destination.labelKey) }));
  const busy = loading || refreshing || saving || resetting;
  const canEdit = !!workspace && !busy && !readError;
  const canReset = !busy && ((!!workspace && !readError) || readError === "invalid");
  const newerRevision = !!workspace && !!draft && draft.expectedRevision !== workspace.revision;
  const conflict = !!draft && (newerRevision || writeError === "conflict");
  const canSave = canEdit && !!draft && (!conflict || newerRevision);

  function chooseShortcut(key: string | null) {
    if (!canEdit || !workspace || key === null) return;
    setDraft(key === workspace.shortcutKey ? undefined : { key, expectedRevision: draft?.expectedRevision ?? workspace.revision });
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !workspace || !draft) return;
    const expectedRevision = conflict ? workspace.revision : draft.expectedRevision;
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
      <WorkspaceHeader>
        <div>
          <Typography id={titleId} component="h2" variant="h6">
            {t("home:demo_workspace.title")}
          </Typography>
          <Typography color="text.secondary" variant="body2">
            {t("home:demo_workspace.storage_scope")}
          </Typography>
        </div>
        <WorkspaceActions>
          {saved && (
            <Button component={Link} to={saved.path} variant="outlined" disabled={busy} endIcon={<ArrowForwardOutlined />}>
              {t("home:demo_workspace.open_shortcut", { destination: t(saved.labelKey) })}
            </Button>
          )}
          <Button variant="text" color="inherit" startIcon={<RestartAltOutlined />} disabled={!canReset}
            onClick={() => setResetState("open")}>
            {t("home:demo_workspace.reset")}
          </Button>
        </WorkspaceActions>
      </WorkspaceHeader>
      {(loading || refreshing) && <LinearProgress aria-label={t("home:demo_workspace.loading")} />}
      {readError && (
        <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={busy} onClick={reload}>
          {t("core:retry")}
        </Button>} sx={{ flexWrap: "wrap", "& .MuiAlert-action": { alignItems: "center", paddingBlock: 0 } }}>
          {t(`home:demo_workspace.errors.${readError}`)}
        </Alert>
      )}
      <ShortcutForm onSubmit={submit}>
        <SelectSingleInput label={t("home:demo_workspace.destination")} options={options}
          value={draft?.key ?? workspace?.shortcutKey ?? null} onChange={chooseShortcut}
          clearable={false} disabled={!canEdit} autoFocusSearch={false} />
        <Button type="submit" variant="contained" loading={saving} disabled={!canSave}>
          {t(conflict ? "home:demo_workspace.save_current_revision" : "core:save")}
        </Button>
      </ShortcutForm>
      {conflict && (
        <Alert severity="warning" action={<Button variant="outlined" color="inherit" disabled={busy}
          onClick={() => setDraft(undefined)}>{t("home:demo_workspace.discard_draft")}</Button>}
          sx={{ flexWrap: "wrap", "& .MuiAlert-action": { alignItems: "center", paddingBlock: 0 } }}>
          {t("home:demo_workspace.errors.conflict")}
        </Alert>
      )}
      {draft && writeError && writeError !== "conflict" && (
        <Alert severity="error">{t(`home:demo_workspace.errors.${writeError}`)}</Alert>
      )}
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
