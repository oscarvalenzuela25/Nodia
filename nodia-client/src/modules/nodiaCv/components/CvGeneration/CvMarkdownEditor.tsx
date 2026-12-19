import { useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import EditNoteOutlined from "@mui/icons-material/EditNoteOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import BaseModal from "../../../../components/BaseModal";
import TextInput from "../../../../components/inputs/TextInput";
import type { CvVersionLanguage } from "../../infrastructure/pdfVersions";
import { useCvDraftExit } from "../../infrastructure/useCvDraftExit";
import CvVersionLanguageSelect from "../CvSavedVersions/CvVersionLanguageSelect";
import type { CvGenerationHandle } from "./CvGeneration";

const action = { minHeight: 44, width: { xs: "100%", sm: "auto" } };

type Props = {
  ref?: Ref<CvGenerationHandle>;
  title: string;
  language: CvVersionLanguage;
  languages: CvVersionLanguage[];
  markdown: string | undefined;
  pendingContent?: ReactNode;
  revision: number;
  busy?: boolean;
  onSave: (markdown: string, revision: number) => Promise<boolean>;
  onLanguage: (language: CvVersionLanguage) => void;
  onBack: () => void;
  aiAction?: (disabled: boolean) => ReactNode;
};

export default function CvMarkdownEditor({
  ref, title, language, languages, markdown, pendingContent, revision, busy, onSave, onLanguage, onBack, aiAction,
}: Props) {
  const { t } = useTranslation("nodiaCv");
  const staleNotice = useId();
  const [draft, setDraft] = useState<{ text: string; revision: number; language: CvVersionLanguage } | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const editing = draft?.language === language && draft.text === markdown ? null : draft;
  const content = editing?.text ?? markdown;
  const value = content ?? "";
  const dirty = editing !== null;
  const outdated = editing !== null && (editing.revision !== revision || editing.language !== language);
  const removedLanguage = editing && !languages.includes(editing.language) ? editing.language : null;
  const invalid = !value.trim() || value.length > 36_000 || new TextEncoder().encode(value).length > 96_000;

  function leave(action: () => void) {
    if (!busy && !lock.current) exit.request(action);
  }

  async function save() {
    if (busy || lock.current || invalid || outdated) return false;
    if (!dirty) return true;
    lock.current = true;
    setSaving(true);
    setFailed(false);
    try {
      const saved = await onSave(value, editing?.revision ?? revision);
      if (saved) setDraft(null);
      else setFailed(true);
      return saved;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  const exit = useCvDraftExit({ unsaved: dirty, save, retire: () => { setDraft(null); setFailed(false); } });
  useImperativeHandle(ref, () => ({ leave }));
  const disabled = Boolean(busy || saving || exit.saving);
  if (content === undefined) return pendingContent ?? null;

  return (
    <Stack spacing={3} sx={{ minWidth: 0 }}>
      <Paper component="header" variant="outlined" sx={{
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2,
        p: { xs: 2, sm: 2.5 }, borderRadius: 2,
      }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flex: "1 1 16rem", minWidth: 0 }}>
          <Box sx={{
            display: "grid", placeItems: "center", flexShrink: 0, width: 44, height: 44,
            bgcolor: "action.selected", color: "primary.main", borderRadius: 1.5,
          }}>
            <EditNoteOutlined />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h2" variant="h5" sx={{ fontWeight: 650 }}>{t("version_actions.edit")}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{title}</Typography>
          </Box>
        </Stack>
        <Box sx={{
          display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 1.5,
          width: { xs: "100%", sm: "auto" }, maxWidth: "100%",
        }}>
          {languages.length > 1 && (
            <Box sx={{ width: { xs: "100%", sm: "11rem" }, maxWidth: "100%" }}>
              <CvVersionLanguageSelect languages={languages} value={language} disabled={disabled}
                onChange={next => { if (next !== language) leave(() => onLanguage(next)); }} />
            </Box>
          )}
          {aiAction && (
            <Box sx={{ flexShrink: 0, width: { xs: "100%", sm: "auto" }, "& .MuiButton-root": { whiteSpace: "nowrap" } }}>
              {aiAction(disabled || dirty)}
            </Box>
          )}
          <Button variant="text" startIcon={<ArrowBackOutlined />}
            sx={{ ...action, flexShrink: 0, whiteSpace: "nowrap" }}
            disabled={disabled} onClick={() => leave(onBack)}>{t("versions_open_history")}</Button>
        </Box>
      </Paper>
      <Box sx={{
        display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" },
        columnGap: 2, rowGap: 3, alignItems: "start",
      }}>
        <Stack component={Paper} variant="outlined" spacing={2}
          sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
          <TextInput label={t("version_actions.markdown")} multiline minRows={12}
            value={value} onChange={event => {
              const text = event.target.value;
              const draftLanguage = editing?.language ?? language;
              setDraft(text === markdown && draftLanguage === language ? null : {
                text, revision: editing?.revision ?? revision, language: draftLanguage,
              });
            }} disabled={disabled}
            aria-describedby={outdated && !invalid ? staleNotice : undefined}
            error={dirty && invalid} helperText={dirty && invalid ? t("version_actions.markdown_invalid") : undefined} />
          {failed && <Alert severity="error">{t("draft_exit_save_error")}</Alert>}
          {outdated && <Alert id={staleNotice} severity="warning" action={
            <Button disabled={disabled || markdown === undefined} color="inherit"
              onClick={() => { setDraft(null); setFailed(false); }}>
              {t("version_actions.load_current")}
            </Button>
          }>{removedLanguage ? t("version_actions.draft_language_removed", {
              language: t("document_language." + removedLanguage),
            }) : t("stale_version")}</Alert>}
          <Button variant="contained" startIcon={<SaveOutlined />} sx={{ ...action, alignSelf: { sm: "flex-start" } }}
            disabled={disabled || !dirty || invalid || outdated} loading={saving} onClick={() => void save()}>
            {t("version_actions.save")}
          </Button>
        </Stack>
        <Stack component={Paper} variant="outlined" spacing={1.5}
          sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0, overflowWrap: "anywhere" }}>
          <Typography variant="h6" component="h3">{t("generation_preview")}</Typography>
          <Box component="article" lang={editing?.language ?? language} sx={{ "& :first-of-type": { mt: 0 }, "& > h1": { typography: "h5" } }}>
            <ReactMarkdown skipHtml disallowedElements={["img"]}>{value}</ReactMarkdown>
          </Box>
        </Stack>
      </Box>
      {exit.open && (
        <BaseModal open size="sm" title={t("draft_exit_title")} onClose={exit.keepEditing}
          showCloseButton={false} disableEscapeKeyDown={exit.saving}
          actions={
            <Stack direction={{ xs: "column", sm: "row" }} sx={{ width: "100%", gap: 1, flexWrap: "wrap" }}>
              <Button autoFocus disabled={exit.saving} sx={action} onClick={exit.keepEditing}>{t("draft_exit_keep")}</Button>
              <Button variant="outlined" color="error" disabled={exit.saving} sx={action} onClick={exit.discard}>{t("draft_exit_discard")}</Button>
              <Button variant="contained" loading={exit.saving} disabled={invalid || outdated || saving} sx={action}
                onClick={() => void exit.saveAndLeave()}>{t("draft_exit_save")}</Button>
            </Stack>
          }>
          <Typography>{t("draft_exit_description")}</Typography>
          {exit.saveFailed && <Alert severity="error">{t("draft_exit_save_error")}</Alert>}
        </BaseModal>
      )}
    </Stack>
  );
}
